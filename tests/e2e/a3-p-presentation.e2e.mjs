import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { preview } from "vite";
import { inspectSmilesStructure, moleculeFromSmiles } from "../../app/openchemlib-adapter.ts";
import { acceptanceCases } from "../fixtures/a3-p-cases.mjs";
import { HETEROCYCLE_DEFINITIONS } from "../../app/heterocycle-registry.ts";
import { interactionRegions } from "../fixtures/cross-family-interactions.mjs";

const evidence = process.env.A3_P_EVIDENCE;
const baseline = process.env.A3_P_BASELINE === "1";
// The reasoning card capture excludes the dock that overlaps its lower edge.
const cardCapture = { style: ".iupac-dock { visibility: hidden !important; }" };
let server, browser, origin;

before(async () => {
  server = await preview({ configFile: "vite.pages.config.ts", preview: { host: "127.0.0.1", port: 0 },
    ...(process.env.A3_P_PAGES ? { build: { outDir: resolve(process.env.A3_P_PAGES) } } : {}) });
  origin = "http://127.0.0.1:" + server.httpServer.address().port;
  browser = await chromium.launch({ executablePath: process.env.ORGORUSH_CHROMIUM_EXECUTABLE });
  if (evidence) await mkdir(evidence, { recursive: true });
}, { timeout: 60_000 });

after(async () => {
  await browser?.close();
  if (server) await new Promise(resolve => server.httpServer.close(resolve));
});

async function load(page, smiles, fixtureName, language, cid = 900341) {
  const molecularFormula = inspectSmilesStructure(smiles).formula.replace(/[₀-₉]/g,
    digit => String("₀₁₂₃₄₅₆₇₈₉".indexOf(digit)));
  await page.addInitScript(() => localStorage.setItem("hydrocarbonLab.guidedTour.v1", "skipped"));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin === origin && !url.pathname.startsWith("/api/")) return route.continue();
    let data = {};
    if (fixtureName) {
      if (url.hostname === "www.ebi.ac.uk") data = { status: "SUCCESS", smiles };
      if (url.pathname === "/api/name-to-structure") data = { source: "PubChem", originalName: fixtureName,
        interpretedName: fixtureName, iupacName: fixtureName, smiles, cid, molecularFormula, warnings: [] };
      if (url.hostname === "pubchem.ncbi.nlm.nih.gov") {
        if (url.pathname.includes("/cids/")) data = { IdentifierList: { CID: [cid] } };
        if (url.pathname.includes("/property/")) data = { PropertyTable: { Properties: [
          { CID: cid, IUPACName: fixtureName, IsomericSMILES: smiles, CanonicalSMILES: smiles, MolecularFormula: molecularFormula },
        ] } };
      }
    }
    return route.fulfill({ json: data, headers: { "access-control-allow-origin": "*" } });
  });
  await page.goto(`${origin}/OrgoRush/${language}/`);
  if (fixtureName) {
    await page.locator('[aria-controls="iupac-name-builder"]').click();
    await page.locator("#iupac-name-input").fill(fixtureName);
    await page.locator('#iupac-name-builder button[type="submit"]').click();
    await page.locator("#iupac-name-input").waitFor({ state: "hidden" });
  } else {
    await page.locator('[aria-controls="smiles-interop-panel"]').click();
    await page.locator("#smiles-text-input").fill(smiles);
    await page.locator('#smiles-interop-panel button[type="submit"]').click();
  }
  const toggle = page.locator(".reasoning-visibility-button");
  if (await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
  const panel = page.locator("#iupac-reasoning-content");
  await panel.locator('li[id^="iupac-reasoning-step-"]').first().waitFor();
  await page.waitForFunction(() => {
    const dock = document.querySelector(".iupac-dock-systematic-name");
    const text = dock?.textContent?.trim();
    return text && !/^(—|Calculando|Calculating)/.test(text);
  });
  if (fixtureName === "ethyl acetate") {
    await page.waitForFunction(lang => document.querySelector(".iupac-dock-systematic-name")?.textContent
      ?.trim() === (lang === "es" ? "acetato de etilo" : "ethyl acetate"), language);
  }
  return panel;
}

function selectedRegion(page) {
  return page.locator(".molecule-stage .reasoning-visual-overlay").evaluate(node => ({
    atoms: [...node.querySelectorAll("[data-reasoning-atom]")].map(atom => Number(atom.dataset.reasoningAtom)).sort(),
    bonds: [...node.querySelectorAll("[data-reasoning-bond]")].map(bond => bond.dataset.reasoningBond
      .split(":").map(Number).sort().join(":")).sort(),
  }));
}

test("aromatic ester links select the corresponding rings across language changes",{timeout:120000},async()=>{
  const smiles="O=C(Oc1ccccc1)c1ccccc1";
  const {molecule}=moleculeFromSmiles(smiles);
  const carbonyl=molecule.bonds.find(([, ,order])=>order===2);
  const oxygen=molecule.atoms.find(a=>a.element==="O"&&!carbonyl.slice(0,2).includes(a.id)).id;
  const carbon=carbonyl.slice(0,2).find(id=>id!==oxygen && molecule.atoms.find(a=>a.id===id).element!=="O");
  const neighbors=id=>molecule.bonds.flatMap(([a,b])=>a===id?[b]:b===id?[a]:[]);
  const oxygenRing=neighbors(oxygen).find(id=>id!==carbon);
  const acidRing=neighbors(carbon).find(id=>id!==oxygen&&!carbonyl.includes(id));
  const ringAt=id=>molecule.rings.find(r=>r.kind==="aromatic"&&r.atomIds.includes(id)).atomIds;
  const region=ids=>({atoms:[...ids].sort(),
    bonds:molecule.bonds.filter(([a,b])=>ids.includes(a)&&ids.includes(b)).map(([a,b])=>[a,b].sort().join(":")).sort()});
  for(const mobile of [false,true]){
    const page=await browser.newPage(mobile?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}
      :{viewport:{width:1440,height:1000}});
    try{
      const panel=await load(page,smiles,undefined,"es");
      await page.locator('[aria-controls="smiles-interop-panel"]').click();
      await page.waitForFunction(()=>document.querySelector(".iupac-dock-systematic-name")?.textContent?.trim()==="benzoato de fenilo");
      const dock=page.locator(".iupac-dock-systematic-name");
      await dock.getByRole("link",{name:/^benzoato:/}).click();
      await page.locator('.molecule-stage [data-reasoning-step="ester-acid"]').waitFor();
      assert.deepEqual(await selectedRegion(page),region([carbon,...ringAt(acidRing),
        ...carbonyl.slice(0,2).filter(id=>id!==carbon)]));
      await dock.getByRole("link",{name:/^de fenilo:/}).click();
      assert.deepEqual(await selectedRegion(page),region(ringAt(oxygenRing)));
      await page.getByRole("button",{name:"English",exact:true}).click();
      await page.waitForFunction(()=>document.querySelector(".iupac-dock-systematic-name")?.textContent?.trim()==="phenyl benzoate");
      await dock.getByRole("link",{name:/^phenyl:/}).click();
      assert.deepEqual(await selectedRegion(page),region(ringAt(oxygenRing)));
      await panel.locator("[data-chemical-justification] summary").first().click();
      if(evidence){
        await page.locator(".molecule-stage").screenshot({path:join(evidence,`aromatic-ester-canvas-${mobile?"mobile":"desktop"}.png`)});
        await page.screenshot({path:join(evidence,`aromatic-ester-${mobile?"mobile":"desktop"}.png`)});
      }
    }finally{await page.close();}
  }
});

if (!baseline) test("ester name parts and chemical controls select exact atoms and bonds", { timeout: 90_000 }, async () => {
  const smiles = "CC(=O)OCC";
  const { molecule } = moleculeFromSmiles(smiles);
  const neighbors = id => molecule.bonds.flatMap(([a, b]) => a === id ? [b] : b === id ? [a] : []);
  const [carbonyl] = molecule.bonds.filter(([, , order]) => order === 2);
  const [oxo, linking] = molecule.atoms.filter(atom => atom.element === "O")
    .sort((a, b) => Number(carbonyl.includes(b.id)) - Number(carbonyl.includes(a.id))).map(atom => atom.id);
  const carbon = carbonyl.slice(0, 2).find(id => id !== oxo);
  const acylCarbon = neighbors(carbon).find(id => id !== oxo && id !== linking);
  const alkylCarbon = neighbors(linking).find(id => id !== carbon);
  const terminal = neighbors(alkylCarbon).find(id => id !== linking);
  const target = (atoms, bonds) => ({ atoms: [...atoms].sort(), bonds: bonds.map(bond => [...bond].sort().join(":")).sort() });
  for (const mobile of [false, true]) {
    const page = await browser.newPage(mobile
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
      : { viewport: { width: 1440, height: 1000 } });
    try {
      const panel = await load(page, smiles, "ethyl acetate", "es", 8857);
      await page.locator(".view-mode-switch button").nth(mobile ? 2 : 0).click();
      const primary = panel.locator("[data-name-construction]");
      assert.match(await primary.innerText(), /nombre retenido|componente retenido/);
      assert.doesNotMatch(await primary.innerText(), /numeración|Oxígeno carbonílico/);
      const group = primary.getByRole("button", { name: /Identificar la función principal/ });
      await group.click();
      assert.deepEqual(await selectedRegion(page), target([carbon, oxo, linking, alkylCarbon],
        [[carbon, oxo], [carbon, linking], [linking, alkylCarbon]]));
      const dock = page.locator(".iupac-dock-systematic-name");
      const acid = dock.getByRole("link", { name: /^acetato:/ });
      if (mobile) await acid.tap();
      else await acid.hover();
      await page.locator('.molecule-stage [data-reasoning-step="ester-acid"]').waitFor();
      assert.deepEqual(await selectedRegion(page), target([carbon, oxo, acylCarbon], [[carbon, oxo], [carbon, acylCarbon]]));
      const organic = dock.getByRole("link", { name: /^de etilo:/ });
      await organic.click();
      assert.deepEqual(await selectedRegion(page), target([alkylCarbon, terminal], [[alkylCarbon, terminal]]));
      const details = primary.locator("[data-chemical-justification]");
      assert.equal(await details.evaluate(node => node.open), false);
      await details.locator("summary").click();
      for (const [label, atom] of [[/^Oxígeno carbonílico/, oxo], [/^Oxígeno de enlace del éster/, linking]]) {
        await details.getByRole("button", { name: label }).click();
        assert.deepEqual(await selectedRegion(page), target([atom], [[carbon, atom]]));
      }
      if (evidence) {
        await panel.screenshot({ ...cardCapture, path: join(evidence, `ester-details-${mobile ? "mobile" : "desktop"}.png`) });
        await page.screenshot({ path: join(evidence, `ester-viewport-${mobile ? "mobile" : "desktop"}.png`) });
      }
    } finally {
      await page.close();
    }
  }
});

async function snapshot(panel) {
  return panel.evaluate(element => {
    const controls = [...element.querySelectorAll("li[id^='iupac-reasoning-step-'] button")];
    const name = document.querySelector(".iupac-dock-systematic-name");
    const steps = [...element.querySelectorAll("li[id^='iupac-reasoning-step-']")];
    const visible = node => Boolean(node.getClientRects().length) && !node.closest("details:not([open])");
    const words = element.innerText.match(/[\p{L}\p{N}]+(?:[-–][\p{L}\p{N}]+)*/gu)?.length ?? 0;
    return {
      name: name.innerText,
      profile: document.querySelector(".iupac-dock-systematic-label")?.innerText,
      route: element.dataset.derivationRoute,
      support: element.dataset.pedagogicalSupport ?? element.dataset.derivationSupport ?? "LOCAL",
      words,
      primarySteps: steps.filter(visible).length,
      primaryControls: controls.filter(visible).length,
      secondaryControls: controls.filter(node => !visible(node)).length,
      defaultText: element.innerText,
      chemicalEvidence: controls.map(node => node.getAttribute("aria-label") ?? node.textContent.trim()),
      normativeEvidence: [...element.querySelectorAll("[data-reasoning-rationale]")].map(node => node.textContent),
      links: [...name.querySelectorAll("a.iupac-name-reference")].map(node => ({
        text: node.textContent, owner: node.hash.slice(1), semanticId: node.dataset.reasoningSemanticId,
      })),
      anchors: steps.map(step => step.id),
    };
  });
}

test("equivalent numbering stays with the parent in bilingual primary lessons",{timeout:240_000},async()=>{
  for(const [smiles,expected,patterns] of [
    ["CC(O)C","propan-2-ol",[/prop-/,/2/,/ol/]],
    ["C/C=C/C",null,[/but-/,/C2=C3/,/E/]],
  ]) for(const language of ["es","en"]) for(const mobile of [false,true]){
    const page=await browser.newPage(mobile
      ?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}
      :{viewport:{width:1440,height:1000}});
    try {
      const panel=await load(page,smiles,undefined,language);
      await page.locator('[aria-controls="smiles-interop-panel"]').click();
      const result=await snapshot(panel);
      if(expected)assert.equal(result.name,expected);
      else assert.match(result.name,language==="es"?/\(2E\)-but-2-eno/:/\(2E\)-but-2-ene/);
      for(const pattern of patterns)assert.match(result.defaultText,pattern);
      if(expected)assert.match(result.defaultText,/enlaces carbono–carbono.*simples|carbon–carbon bonds.*single/i);
      assert.doesNotMatch(result.defaultText,/Numeración razonada|\nNumbering\n/);
      assert.doesNotMatch(result.defaultText,/Numbering is chosen from the end|se elige el extremo/i);
      assert.match(result.defaultText,/cualquiera de los extremos|orientaciones son equivalentes|ambos sentidos|either end|orientations are equivalent|both directions/i);
      assert.ok(result.links.length>=2);
      const parentLink=page.locator(".iupac-dock-systematic-name a.iupac-name-reference").filter({hasText:/propan|but/}).first();
      await parentLink.click();
      const region=await selectedRegion(page);
      assert.equal(region.atoms.length,expected?3:4);
      if(evidence) {
        const key=`${language}-${smiles.length}-${mobile?"mobile":"desktop"}`;
        await writeFile(join(evidence,`equivalent-${key}.json`),JSON.stringify(result,null,2));
        await page.locator(".molecule-stage").screenshot({path:join(evidence,`equivalent-${key}.png`)});
      }
    } finally {await page.close();}
  }
});

test("decisive numbering remains visible for asymmetric chains",{timeout:120_000},async()=>{
  for(const smiles of ["CC=CCCC","CC(O)CCC"]) for(const language of ["es","en"]){
    const page=await browser.newPage({viewport:{width:1440,height:1000}});
    try{
      const panel=await load(page,smiles,undefined,language), result=await snapshot(panel);
      assert.match(result.defaultText,language==="en"?/\nNumbering\n/:/Numeración razonada/);
      assert.ok(result.links.length>0);
    }finally{await page.close();}
  }
});

test("retained heterocycle lessons distinguish ring positions from written locants",{timeout:120_000},async()=>{
  for(const [smiles,counts,positions] of [
    ["O1CCNCC1",[/6/,/4/,/1/],["O1","N4"]],
    ["N1CCCCC1",[/6/,/5/,/1/],["N1"]],
  ]) for(const language of ["es","en"]){
    const page=await browser.newPage({viewport:{width:1440,height:1000}});
    try{
      const panel=await load(page,smiles,undefined,language),result=await snapshot(panel);
      for(const pattern of counts)assert.match(result.defaultText,pattern);
      for(const position of positions)assert.ok(result.defaultText.includes(position),position);
      assert.match(result.defaultText,/convencional|conventional/i);
      assert.match(result.defaultText,/no tienen que escribirse|need not be written/i);
      assert.ok(result.normativeEvidence.length);
    }finally{await page.close();}
  }
});

if (!baseline) test("complex lessons keep nested decisions in their own scopes", {timeout: 120_000}, async () => {
  const cases=[
    ["CC(C)Cc1ccc(C(C)C(=O)O)cc1","2-[4-(2-methylpropyl)phenyl]propanoic acid",
      ["Propane identifies the three-carbon parent chain;","Propan- identifica la cadena principal de tres carbonos;"]],
    ["COCCc1ccc(OCC(O)CNC(C)C)cc1","1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol",
      ["The 2-methoxyethyl group attaches at C4 of the phenoxy ring.","El grupo 2-metoxietil se une en C4 del anillo fenoxi."]],
  ];
  for(const [smiles,name,expected] of cases) for(const [i,language] of ["en","es"].entries()){
    const page=await browser.newPage({viewport:{width:1440,height:1000}});
    try{
      const panel=await load(page,smiles,name,language);
      const primary=await panel.locator("[data-name-construction]").innerText();
      const sentence=expected[i];
      assert.equal(primary.split(sentence).length-1,1,language+" "+primary);
      if(name.includes("methoxyethyl")){
        assert.match(primary,/C2/);
        assert.match(primary,language==="en"?/configuration is unspecified/:/configuración está sin especificar/);
        const stereo=panel.locator("li[id^='iupac-reasoning-step-']").filter({hasText:language==="en"?"Stereochemistry":"Estereoquímica"});
        await stereo.locator("summary").first().click();
        assert.match(await stereo.innerText(),/CIP/);
      }else{
        const ringStage=panel.locator("#iupac-reasoning-step-04");
        const attachmentStage=panel.locator("#iupac-reasoning-step-05");
        assert.doesNotMatch(await ringStage.innerText(),language==="en"?/attached to C2 of the parent/:/se une a C2 de la estructura principal/);
        assert.match(await attachmentStage.innerText(),language==="en"?/parent C2/:/C2 de la estructura principal/);
      }
    }finally{await page.close();}
  }
});

if (!baseline) test("registered heterocycles: rendered bilingual primary lessons", {timeout: 600_000}, async () => {
  const observations=[];
  for(const entry of HETEROCYCLE_DEFINITIONS){
    const page=await browser.newPage({viewport:{width:1440,height:1000}});
    try{
      const panel=await load(page,entry.smiles,undefined,"es");
      await page.locator('[aria-controls="smiles-interop-panel"]').click();
      const graph=moleculeFromSmiles(entry.smiles).molecule;
      const ring=graph.rings.find(r=>r.atomIds.length===entry.size);
      assert.ok(ring,entry.id);
      const retained=new Set(["pyrrole","furan","thiophene","pyridine","pyrrolidine",
        "piperidine","tetrahydrofuran","tetrahydropyran","morpholine"]).has(entry.id);
      const elementNames={en:{C:["carbon","carbons"],N:["nitrogen","nitrogens"],O:["oxygen","oxygens"],S:["sulfur","sulfurs"]},
        es:{C:["carbono","carbonos"],N:["nitrógeno","nitrógenos"],O:["oxígeno","oxígenos"],S:["azufre","azufres"]}};
      for(const language of ["es","en"]){
        if(language==="en")await page.getByRole("button",{name:"English",exact:true}).click();
        const expected=entry.name[language].toLowerCase();
        await page.waitForFunction(name=>document.querySelector(".iupac-dock-systematic-name")?.textContent?.trim().toLowerCase()===name,expected);
        const primary=await panel.locator("[data-name-construction]").innerText();
        const sizeText=language==="en"? `contains ${entry.size} atoms` : `contiene ${entry.size} átomos`;
        assert.ok(primary.includes(sizeText),entry.id+" "+language);
        for(const element of ["C","N","O","S"]){
          const count=ring.atomIds.filter(id=>(graph.atoms.find(a=>a.id===id)?.element??"C")===element).length;
          if(count)assert.ok(primary.includes(`${count} ${elementNames[language][element][count===1?0:1]}`),entry.id+" "+element);
        }
        assert.ok(primary.includes(language==="en"?(retained?"retained parent name":"systematic Hantzsch–Widman parent name")
          :(retained?"nombre retenido":"nombre sistemático de Hantzsch–Widman")),entry.id+" "+language);
        assert.ok(primary.toLowerCase().includes(expected),entry.id+" "+language);
        observations.push({id:entry.id,language,name:expected,primary});
      }
    }finally{await page.close();}
  }
  if(process.env.ORGORUSH_REGISTRY_OBSERVATIONS)
    await writeFile(process.env.ORGORUSH_REGISTRY_OBSERVATIONS,JSON.stringify(observations,null,2));
  assert.equal(observations.length,HETEROCYCLE_DEFINITIONS.length*2);
});

const mobileCorpus=[
  ["branched alkane","CCC(C)CCC",null,"3-methylhexane","3-metilhexano"],
  ["alkene","CC=CCCC",null,"hex-2-ene","hex-2-eno"],
  ["alcohol","CC(O)C",null,"propan-2-ol","propan-2-ol"],
  ["diacid","O=C(O)CCC(=O)O",null,"butanedioic acid","ácido butanodioico"],
  ["aromatic ester","O=C(Oc1ccccc1)c1ccccc1",null,"phenyl benzoate","benzoato de fenilo"],
  ["tertiary amine","CCCN(C)CC",null,"N-ethyl-N-methylpropan-1-amine","N-etil-N-metilpropan-1-amina"],
  ["heterocycle","O1CCNCC1",null,"morpholine","morfolina"],
  ["specified alkene","C/C=C/C",null,"(2E)-but-2-ene","(2E)-but-2-eno"],
  ["aryl acid","CC(C)Cc1ccc(C(C)C(=O)O)cc1","2-[4-(2-methylpropyl)phenyl]propanoic acid",
    "2-[4-(2-methylpropyl)phenyl]propanoic acid","ácido 2-[4-(2-metilpropil)fenil]propanoico"],
  ["complex alcohol","COCCc1ccc(OCC(O)CNC(C)C)cc1","1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol",
    "1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol","1-[4-(2-metoxietil)fenoxi]-3-(propan-2-ilamino)propan-2-ol"],
];
for(const [id,smiles,fixtureName,en,es] of mobileCorpus) test(`mobile corpus: ${id}`,{timeout:120_000},async()=>{
  const graph=moleculeFromSmiles(smiles).molecule;
  for(const language of ["es","en"]){
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    try{
      const panel=await load(page,smiles,fixtureName,language);
      if(!fixtureName)await page.locator('[aria-controls="smiles-interop-panel"]').click();
      const result=await snapshot(panel);
      assert.equal(result.name.trim(),language==="en"?en:es);
      assert.ok(result.primarySteps>0);
      assert.ok(result.links.length>0,`${id} ${language}: missing linked name components`);
      assert.ok(result.links.every(link=>result.anchors.includes(link.owner)));
      const link=page.locator(".iupac-dock-systematic-name a.iupac-name-reference").first();
      await link.click();
      const region=await selectedRegion(page);
      assert.ok(region.atoms.length>0,`${id} ${language}: empty highlight`);
      assert.ok(region.atoms.every(atom=>graph.atoms.some(a=>a.id===atom)));
      if(evidence)await page.locator(".molecule-stage").screenshot({path:join(evidence,`corpus-${id.replaceAll(" ","-")}-${language}.png`)});
    }finally{await page.close();}
  }
});

for(const [id,smiles,fixtureName] of mobileCorpus) test(`exact name regions: ${id}`,{timeout:180_000},async()=>{
  const graph=moleculeFromSmiles(smiles).molecule;
  assert.ok(interactionRegions[id],`Missing interaction fixture: ${id}`);
  for(const mobile of [false,true]){
    const page=await browser.newPage(mobile
      ?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}
      :{viewport:{width:1440,height:1000}});
    try{
      await load(page,smiles,fixtureName,"es");
      if(!fixtureName)await page.locator('[aria-controls="smiles-interop-panel"]').click();
      for(const language of ["es","en","es"]){
        const languageButton=page.getByRole("button",{name:language==="en"?"English":"Español",exact:true});
        if(await languageButton.count())await languageButton.click();
        await page.waitForFunction(lang=>document.documentElement.lang===lang,language);
        const expected=interactionRegions[id].filter(row=>row[language]!==null);
        const links=page.locator(".iupac-dock-systematic-name a.iupac-name-reference");
        assert.deepEqual(await links.allTextContents(),expected.map(row=>row[language]),id+" "+language);
        for(const [index,row] of expected.entries()){
          const atoms=new Set(row.atoms);
          assert.ok(row.atoms.every(id=>graph.atoms.some(a=>a.id===id)));
          const bonds=graph.bonds.filter(([a,b])=>atoms.has(a)&&atoms.has(b)).map(([a,b])=>[a,b]);
          bonds.push(...row.extra,...(language==="en"?row.extraEn??[]:row.extraEs??[]));
          const expectedRegion={atoms:[...atoms].sort(),bonds:bonds.map(pair=>[...pair].sort().join(":")).sort()};
          const link=links.nth(index);
          const owner="iupac-reasoning-step-"+row.step;
          assert.equal(await link.getAttribute("href"),"#"+owner,id+" "+row[language]);
          await link.click();
          await page.locator("#"+owner+".reasoning-step-target").waitFor();
          assert.deepEqual(await selectedRegion(page),expectedRegion,id+" "+language+" "+row[language]);
        }
        if(id==="aryl acid"){
          for(const [semanticId,atoms,bonds] of [
            ["name:parent-locant-2",[8,9],[[8,9]]],
            ["name:phenyl-locant-4",[5],[[4,5]]],
            ["name:alkyl-locant-2",[2],[]],
          ]){
            const control=page.locator('[data-name-fragment="'+semanticId+'"]');
            await control.click();
            assert.deepEqual(await selectedRegion(page),{
              atoms:[...atoms].sort(),bonds:bonds.map(pair=>[...pair].sort().join(":")).sort()
            },language+" "+semanticId);
          }
        }
      }
    }finally{await page.close();}
  }
});

test("complex alcohol canvas and explanation remain reachable on mobile",{timeout:120_000},async()=>{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try{
    const panel=await load(page,"COCCc1ccc(OCC(O)CNC(C)C)cc1",
      "1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol","en");
    await page.locator(".iupac-dock-systematic-name a.iupac-name-reference").first().click();
    const stage=page.locator(".molecule-stage");
    await stage.scrollIntoViewIfNeeded();
    assert.ok(await stage.evaluate(node=>{
      const r=node.getBoundingClientRect();
      return node.contains(document.elementFromPoint(r.left+r.width/2,
        Math.max(1,Math.min(innerHeight-1,r.top+r.height/2))));
    }),"Complex alcohol canvas is obstructed");
    const heading=panel.locator("li[id^='iupac-reasoning-step-']").first();
    await heading.scrollIntoViewIfNeeded();
    assert.ok(await heading.evaluate(node=>{
      const r=node.getBoundingClientRect();
      return node.contains(document.elementFromPoint(r.left+r.width/2,
        Math.max(1,Math.min(innerHeight-1,r.top+Math.min(r.height/2,30)))));
    }),"Explanation is obstructed");
  }finally{await page.close();}
});

test("profile round trip clears selections and mobile canvas remains reachable",{timeout:120_000},async()=>{
  for(const mobile of [false,true]){
    const page=await browser.newPage(mobile
      ?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}
      :{viewport:{width:1440,height:1000}});
    try{
      await load(page,"CC(O)C",undefined,"es");
      await page.locator('[aria-controls="smiles-interop-panel"]').click();
      const dock=page.locator(".iupac-dock-systematic-name");
      await dock.locator("a.iupac-name-reference").first().click();
      const before=await selectedRegion(page);
      const profile=page.locator(".iupac-dock-profile");
      await profile.selectOption("iupac-1979-es");
      await page.waitForFunction(()=>document.querySelector(".iupac-dock-profile")?.value==="iupac-1979-es");
      assert.equal(await page.locator(".reasoning-step-target").count(),0);
      await page.getByRole("button",{name:"English",exact:true}).click();
      await profile.selectOption("iupac-1979-legacy-en");
      assert.match(await page.locator(".iupac-dock-systematic-label").innerText(),/1979/);
      await profile.selectOption("current");
      await dock.locator("a.iupac-name-reference").first().click();
      assert.deepEqual(await selectedRegion(page),before);
      const stage=page.locator(".molecule-stage");
      await stage.scrollIntoViewIfNeeded();
      const reachable=await stage.evaluate(node=>{
        const r=node.getBoundingClientRect();
        const x=Math.max(1,Math.min(innerWidth-1,r.left+r.width/2));
        const y=Math.max(1,Math.min(innerHeight-1,r.top+r.height/2));
        return node.contains(document.elementFromPoint(x,y));
      });
      assert.ok(reachable,"Molecule canvas center is obstructed");
    }finally{await page.close();}
  }
});

for (const [index, [id, smiles, fixtureName, cid]] of acceptanceCases.entries()) {
  test(id, { timeout: 90_000 }, async () => {
    const observations = [];
    for (const language of ["es", "en"]) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
      try {
        const panel = await load(page, smiles, fixtureName, language, cid);
        const result = await snapshot(panel);
        observations.push({ id, smiles, language, evidence: fixtureName ? "mocked" : "empty", ...result });
        const expectedNames={
          "propan-2-ol":{en:"propan-2-ol",es:"propan-2-ol"},
          "tertiary amine":{en:"N-ethyl-N-methylpropan-1-amine",es:"N-etil-N-metilpropan-1-amina"},
          "morpholine":{en:"morpholine",es:"morfolina"},
          "alkene stereochemistry":{en:"(2E)-but-2-ene",es:"(2E)-but-2-eno"},
          "ibuprofen (unspecified)":{en:"2-[4-(2-methylpropyl)phenyl]propanoic acid",
            es:"ácido 2-[4-(2-metilpropil)fenil]propanoico"},
          "3-methylhexane":{en:"3-methylhexane",es:"3-metilhexano"},
          "hex-2-ene":{en:"hex-2-ene",es:"hex-2-eno"},
          "butanedioic acid":{en:"butanedioic acid",es:"ácido butanodioico"},
          "metoprolol":{en:"1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol",
            es:"1-[4-(2-metoxietil)fenoxi]-3-(propan-2-ilamino)propan-2-ol"},
        };
        if(expectedNames[id])assert.equal(result.name.trim(),expectedNames[id][language]);
        assert.equal(new Set(result.anchors).size, result.anchors.length);
        assert.ok(result.links.every(link => result.anchors.includes(link.owner)));
        if (evidence && ([4, 11, 15].includes(index) || ["ibuprofen (unspecified)","metoprolol"].includes(id))) {
          await panel.screenshot({ ...cardCapture, path: join(evidence, `${index}-${language}-default.png`) });
        }
        if (!baseline) assert.ok(result.primarySteps > 0);
      } finally {
        await page.close();
      }
    }
    if (evidence) await writeFile(join(evidence, `${index}.json`), JSON.stringify(observations, null, 2));
  });
}


test("nested alkanyl and parent locants select independent graph scopes in both layouts", {timeout:240000}, async()=>{
  const smiles="COCCc1ccc(OCC(O)CNC(C)C)cc1";
  const name="1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol";
  for(const mobile of [false,true]){
    const page=await browser.newPage(mobile?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}
      :{viewport:{width:1440,height:1000}});
    try{
      await load(page,smiles,name,"es");
      await page.locator('[aria-controls="iupac-name-builder"]').click();
      const dock=page.locator(".iupac-dock-systematic-name");
      for(const language of ["es","en","es"]){
        if(language==="en")await page.getByRole("button",{name:"English",exact:true}).click();
        else if(await page.getByRole("button",{name:"Español",exact:true}).count())
          await page.getByRole("button",{name:"Español",exact:true}).click();
        await page.waitForFunction(()=>document.querySelector('[data-reasoning-semantic-id^="scoped-locant:"]'));
        const internal=dock.locator('a[data-reasoning-semantic-id^="scoped-locant:"]');
        assert.equal(await internal.innerText(),"2");
        await internal.click();
        assert.deepEqual(await selectedRegion(page),{atoms:[15],bonds:[]},language+" internal C2");
        const parent=dock.locator("a.iupac-name-reference").filter({hasText:/^2$/}).last();
        await parent.click();
        assert.deepEqual(await selectedRegion(page),{atoms:[11],bonds:[]},language+" parent C2");
        const group=dock.locator("a.iupac-name-reference").filter({hasText:/ylamino|ilamino/});
        await group.click();
        assert.deepEqual(await selectedRegion(page),{atoms:[14,15,16,17],bonds:["13:14","14:15","15:16","15:17"]},language+" amino group");
      }
    }finally{await page.close();}
  }
});
