import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { preview } from "vite";
import { chromium } from "playwright";
import { inspectSmilesStructure, moleculeFromSmiles } from "../../app/openchemlib-adapter.ts";
import { inspectDoubleBondCipPriorities } from "../../app/double-bond-stereochemistry.ts";
import { getTetrahedralStereoCenters } from "../../app/tetrahedral-stereochemistry.ts";
import { reconcileSystematicName } from "../../app/validated-name-derivation.ts";

let server, browser, origin;
before(async () => {
  server = await preview({configFile:"vite.pages.config.ts",preview:{host:"127.0.0.1",port:0}});
  origin=`http://127.0.0.1:${server.httpServer.address().port}`;
  browser=await chromium.launch({headless:true,...process.env.ORGORUSH_CHROMIUM_EXECUTABLE
    ? {executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE} : {}});
});
after(async()=>{await browser?.close(); if(server)await new Promise(resolve=>server.httpServer.close(resolve));});

async function newPage(fixture) {
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  await page.addInitScript(()=>localStorage.setItem("hydrocarbonLab.guidedTour.v1","skipped"));
  await page.route("**/*",route=>{
    const url=new URL(route.request().url());
    if(url.origin===origin && !url.pathname.startsWith("/api/"))return route.continue();
    let data={};
    if(fixture){
      const {smiles,name}=fixture;
      const formula=inspectSmilesStructure(smiles).formula.replace(/[₀-₉]/g,d=>String("₀₁₂₃₄₅₆₇₈₉".indexOf(d)));
      if(url.hostname==="www.ebi.ac.uk")data={status:"SUCCESS",smiles};
      if(url.pathname==="/api/name-to-structure")data={source:"PubChem",originalName:name,interpretedName:name,
        iupacName:name,smiles,cid:900341,molecularFormula:formula,warnings:[]};
      if(url.hostname==="pubchem.ncbi.nlm.nih.gov"){
        if(url.pathname.includes("/cids/"))data={IdentifierList:{CID:[900341]}};
        if(url.pathname.includes("/property/"))data={PropertyTable:{Properties:[{CID:900341,IUPACName:name,
          IsomericSMILES:smiles,CanonicalSMILES:smiles,MolecularFormula:formula}]}};
      }
    }
    return route.fulfill({json:data,headers:{"access-control-allow-origin":"*"}});
  });
  await page.goto(`${origin}/OrgoRush/es/`,{waitUntil:"domcontentloaded",timeout:90000});
  return page;
}
async function importFixture(page,fixture){
  const toggle=page.locator('[aria-controls="iupac-name-builder"]');
  if(await toggle.getAttribute("aria-expanded")!=="true")await toggle.click();
  await page.locator("#iupac-name-input").fill(fixture.name);
  await page.locator('#iupac-name-builder button[type="submit"]').click();
  await page.locator("#iupac-name-input").waitFor({state:"hidden",timeout:90000});
  const reasoning=page.locator(".reasoning-visibility-button");
  if(await reasoning.getAttribute("aria-expanded")!=="true")await reasoning.click();
  const panel=page.locator("#iupac-reasoning-content");
  await panel.locator('li[id^="iupac-reasoning-step-"]').first().waitFor();
  if(fixture.name==='ethyl acetate')await page.waitForFunction(()=>
    document.querySelector('.iupac-dock-systematic-name')?.textContent?.trim()==='acetato de etilo',null,{timeout:30000});
  if(['1,3,7-trimethylpurine-2,6-dione','1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol'].includes(fixture.name))
    await page.waitForFunction(()=>document.querySelector('#iupac-reasoning-content')?.getAttribute('data-derivation-support')==='FULL',null,{timeout:30000});
  return panel;
}
async function importSmiles(page,smiles) {
  const toggle=page.locator('[aria-controls="smiles-interop-panel"]');
  if(await toggle.getAttribute("aria-expanded")!=="true")await toggle.click();
  await page.locator("#smiles-text-input").fill(smiles);
  await page.locator('#smiles-interop-panel button[type="submit"]').click();
  if(await toggle.getAttribute("aria-expanded")==="true")await toggle.click();
  const reasoning=page.locator(".reasoning-visibility-button");
  if(await reasoning.getAttribute("aria-expanded")!=="true")await reasoning.click();
  const panel=page.locator("#iupac-reasoning-content");
  await panel.locator('li[id^="iupac-reasoning-step-"]').first().waitFor();
  return panel;
}
const bondKey=([a,b])=>[Math.min(a,b),Math.max(a,b)].join(":");
const normalized=({atoms,bonds})=>({atoms:[...atoms].sort((a,b)=>a-b),bonds:[...bonds].sort()});
async function select(page,locator,expected) {
  await locator.evaluate(node=>{for(let p=node.parentElement;p;p=p.parentElement)if(p instanceof HTMLDetailsElement)p.open=true;});
  const want=normalized(expected);
  // Observe from the click onward: the two-second highlight may have expired
  // before Playwright resumes on a busy runner, but its exact region must exist.
  await locator.evaluate((node,expected)=>{
    window.__r2SelectionProbe?.observer.disconnect();
    const probe={matched:false,last:null,armed:false,observer:null};
    const read=()=>{
      if(!probe.armed)return;
      const overlay=document.querySelector('.molecule-stage .reasoning-visual-overlay');
      if(!overlay)return;
      const atoms=[...overlay.querySelectorAll('[data-reasoning-atom]')].map(item=>+item.dataset.reasoningAtom).sort((a,b)=>a-b);
      const bonds=[...new Set([...overlay.querySelectorAll('[data-reasoning-bond]')].map(item=>
        item.dataset.reasoningBond.split(':').map(Number).sort((a,b)=>a-b).join(':')))].sort();
      probe.last={atoms,bonds};
      if(JSON.stringify(probe.last)===JSON.stringify(expected)){probe.matched=true;probe.observer.disconnect();}
    };
    probe.observer=new MutationObserver(read);
    probe.observer.observe(document.body,{subtree:true,childList:true,attributes:true});
    node.addEventListener('click',()=>{probe.armed=true;queueMicrotask(read);},{capture:true,once:true});
    window.__r2SelectionProbe=probe;
  },want);
  await locator.click();
  try { await page.waitForFunction(()=>window.__r2SelectionProbe?.matched===true,null,{timeout:15000}); }
  catch(error) {
    const last=await page.evaluate(()=>window.__r2SelectionProbe?.last);
    throw new Error(`Expected selection ${JSON.stringify(want)}; last observed ${JSON.stringify(last)}`,{cause:error});
  } finally {await page.evaluate(()=>window.__r2SelectionProbe?.observer.disconnect());}
}
function carboxylCenters(graph) {
  const oxygen=new Set(graph.atoms.filter(a=>a.element==="O").map(a=>a.id));
  return graph.atoms.filter(a=>(a.element??"C")==="C" &&
    graph.bonds.some(([x,y,o])=>o===2 && (x===a.id&&oxygen.has(y)||y===a.id&&oxygen.has(x))) &&
    graph.bonds.some(([x,y,o])=>(o??1)===1 && (x===a.id&&oxygen.has(y)||y===a.id&&oxygen.has(x)))).map(a=>a.id);
}
function alcoholCenters(graph) {
  const carbon=new Set(graph.atoms.filter(a=>(a.element??"C")==="C").map(a=>a.id));
  return graph.atoms.filter(a=>a.element==="O").map(a=>graph.bonds.flatMap(([x,y])=>
    x===a.id&&carbon.has(y)?[y]:y===a.id&&carbon.has(x)?[x]:[])[0]);
}

test("diacid parent locants survive lesson navigation and locale changes", {timeout:180000}, async()=>{
  const page=await newPage();
  try {
    const panel=await importSmiles(page,"O=C(O)CCC(=O)O");
    for(const language of ["Español","English"]){
      await page.getByRole("button",{name:language,exact:true}).click();
      const labels=()=>page.locator(".molecule-stage .number-label").allTextContents();
      assert.deepEqual((await labels()).map(s=>s.trim()).sort(),["1","2","3","4"]);
      const steps=panel.locator(".reasoning-step-number");
      if(await steps.count()) await steps.first().click();
      const details=panel.locator("details").first();
      if(await details.count()) {await details.locator("summary").click();await details.locator("summary").click();}
      assert.deepEqual((await labels()).map(s=>s.trim()).sort(),["1","2","3","4"]);
    }
  } finally {await page.close();}
});

test("disclosure preserves exact locant and ring targets across reversed traversals",{timeout:180000},async()=>{
 const page=await newPage();
 try {
  for(const smiles of ["CCCC","CCCCC","CC(=O)O","O=C(O)C","CCC(=O)O","O=C(O)CC"]){
   const graph=moleculeFromSmiles(smiles).molecule;
   const carbons=graph.atoms.filter(a=>(a.element??"C")==="C").map(a=>a.id);
   const panel=await importSmiles(page,smiles);
   await page.waitForFunction(()=>document.querySelector("#iupac-reasoning-content")?.dataset.reasoningContextReady==="true");
   const dock=page.locator(".iupac-dock-systematic-name");
   const name=(await dock.innerText()).trim();
   assert.equal(name,smiles.includes("O")?(carbons.length===2?"ácido etanoico":"ácido propanoico")
     :carbons.length===4?"butano":"pentano");
   if (!smiles.includes("O")) {
    assert.equal(await panel.locator("[data-name-construction] li[id]").count(),1);
    assert.equal(await panel.locator('[data-name-construction] [data-reasoning-role="numbering"]').count(),0);
    continue;
   }
   const details=panel.locator("details:has(> [data-structural-evidence])");
   const summary=details.locator(":scope > summary");
   assert.equal(await details.evaluate(node=>node.open),false);
   const primary=panel.locator('[data-name-construction] li[id]');
   const anchors=await primary.evaluateAll(nodes=>nodes.map(n=>n.id));
   await summary.press("Enter");
   assert.equal(await details.evaluate(node=>node.open),true);
   const evidence=details.locator('[data-reasoning-role="numbering"]');
   const control=evidence.locator("button[data-name-fragment]");
   assert.equal(await evidence.locator(":scope > span").innerText(),"•");
   assert.match(await control.innerText(),/C1\b/);
   await select(page,control,{atoms:carboxylCenters(graph),bonds:[]});
   await summary.click();
   assert.equal(await details.evaluate(node=>node.open),false);
   assert.deepEqual(await primary.evaluateAll(nodes=>nodes.map(n=>n.id)),anchors);
   assert.equal((await dock.innerText()).trim(),name);
  }
  for(const smiles of ["O=C(Oc1ccccc1)c1ccccc1","C1=CC=CC=C1OC(=O)c1ccccc1"]){
   const graph=moleculeFromSmiles(smiles).molecule;
   const [center]=carboxylCenters(graph);
   const ring=graph.rings.find(r=>r.atomIds.some(id=>graph.bonds.some(([a,b])=>
     a===id&&b===center||b===id&&a===center)));
   const panel=await importSmiles(page,smiles);
   assert.equal((await page.locator(".iupac-dock-systematic-name").innerText()).trim(),"benzoato de fenilo");
   await select(page,panel.locator('[data-reasoning-role="parent"] .reasoning-step-number'),
     {atoms:ring.atomIds,bonds:graph.bonds.filter(([a,b])=>ring.atomIds.includes(a)&&ring.atomIds.includes(b)).map(bondKey)});
  }
 } finally {await page.close();}
});

test("ester steps describe operations and preserve exact name targets",{timeout:180000},async()=>{
 for(const [smiles,es,en] of [["CC(=O)OCC","etanoato de etilo","ethyl ethanoate"],
   ["CCC(=O)OC","propanoato de metilo","methyl propanoate"],["CCCC(=O)OCCC","butanoato de propilo","propyl butanoate"]]) {
  const graph=moleculeFromSmiles(smiles).molecule;
  const center=carboxylCenters(graph)[0];
  const oxo=graph.bonds.find(([a,b,o])=>o===2&&(a===center||b===center));
  const link=graph.bonds.flatMap(([a,b,o])=>(o??1)===1&&(a===center||b===center)
    ? [a===center?b:a]:[]).find(id=>graph.atoms.find(a=>a.id===id)?.element==="O");
  const without=(start,blocked)=>{const ids=new Set([start]),queue=[start];while(queue.length){const v=queue.shift();for(const [a,b] of graph.bonds){const n=a===v?b:b===v?a:null;if(n!==null&&n!==blocked&&!ids.has(n)){ids.add(n);queue.push(n);}}}return [...ids]};
  const acid=without(center,link), organicRoot=graph.bonds.flatMap(([a,b])=>a===link&&b!==center?[b]:b===link&&a!==center?[a]:[])[0];
  const organic=without(organicRoot,link);
  const region=ids=>({atoms:ids,bonds:graph.bonds.filter(([a,b])=>ids.includes(a)&&ids.includes(b)).map(bondKey)});
  const page=await newPage(); try {
   const panel=await importSmiles(page,smiles);
   for(const [language,name] of [["es",es],["en",en]]){
    await page.getByRole("button",{name:language==="es"?"Español":"English",exact:true}).click();
    await page.waitForFunction(name=>document.querySelector('.iupac-dock-systematic-name')?.textContent?.trim()===name,name);
    const titles=await panel.locator('[data-name-construction] li > div > strong').allTextContents();
    assert.deepEqual(titles.slice(0,4),language==="es"
      ? ["Identificar la función principal","Identificar la porción derivada del ácido","Identificar el grupo unido al oxígeno","Construir el nombre"]
      : ["Identify the principal group","Identify the acid-derived portion","Identify the group attached to oxygen","Assemble the name"]);
    const dock=page.locator('.iupac-dock-systematic-name');
    await select(page,dock.locator('a[href="#iupac-reasoning-step-ester-acid"]'),region(acid));
    await select(page,dock.locator('a[href="#iupac-reasoning-step-ester-organyl"]'),region(organic));
    assert.ok(oxo);
   }
  }finally{await page.close()}
 }
});

test("multiple principal positions share a complete label and exact atom target",{timeout:180000},async()=>{
 for(const [smiles,positions,kind] of [["NC(CCC(=O)O)C(=O)O","C1, C5","acid"],
   ["O=C(O)CCC(=O)O","C1, C4","acid"],["OCCO","C1, C2","alcohol"],["OCC(O)CO","C1, C2, C3","alcohol"]]) {
  const graph=moleculeFromSmiles(smiles).molecule;
  const expected=kind==="acid"?carboxylCenters(graph):alcoholCenters(graph);
  const page=await newPage();try{
   const panel=await importSmiles(page,smiles);
   for(const lang of ["es","en"]){
    await page.getByRole("button",{name:lang==="es"?"Español":"English",exact:true}).click();
    const control=panel.locator('[data-name-fragment="numbering:decision:principal-function"]');
    assert.equal(await control.count(),1,`${smiles}/${lang}`);
    assert.ok((await control.textContent()).includes(positions),`${smiles}/${lang}: ${await control.textContent()}`);
    await select(page,control,{atoms:expected,bonds:[]});
   }
  }finally{await page.close()}
 }
});

test("nitrogen citation order and retained heterocycle links use independent graph targets",{timeout:180000},async()=>{
 const page=await newPage();try{
  let panel=await importSmiles(page,"CCCN(C)CC");
  const text=await panel.innerText();
  assert.match(text,/N-etil y N-metil nombran los grupos/);
  assert.match(text,/Etil precede a metil por orden alfabético/);
  assert.doesNotMatch(text,/N-metil y N-etil nombran/);
  const amine=moleculeFromSmiles('CCCN(C)CC').molecule;
  const nitrogen=amine.atoms.find(atom=>atom.element==='N').id;
  const branches=amine.bonds.flatMap(([a,b])=>a===nitrogen?[b]:b===nitrogen?[a]:[]).map(root=>{
    const atoms=new Set([root]),queue=[root];while(queue.length){const id=queue.shift();for(const [a,b] of amine.bonds){
      const next=a===id?b:b===id?a:null;if(next!==null&&next!==nitrogen&&!atoms.has(next)){atoms.add(next);queue.push(next);}
    }}return [...atoms];
  });
  for(const [lang,ethyl,methyl] of [['es','N-etil','N-metil'],['en','N-ethyl','N-methyl']]){
    await page.getByRole('button',{name:lang==='es'?'Español':'English',exact:true}).click();
    for(const [label,size] of [[ethyl,2],[methyl,1]]){
      const atoms=[nitrogen,...branches.find(branch=>branch.length===size)];
      const bonds=amine.bonds.filter(([a,b])=>atoms.includes(a)&&atoms.includes(b)).map(bondKey);
      await select(page,panel.locator('[data-name-fragment^="nitrogen-substituent:"]').filter({hasText:label}),{atoms,bonds});
    }
    await select(page,panel.locator(`[data-name-fragment="nitrogen-atom:${nitrogen}"]`),{atoms:[nitrogen],bonds:[]});
  }
  for(const [smiles,es,en] of [["O1CCNCC1","morfolina","morpholine"],["N1CCCCC1","piperidina","piperidine"],
    ["N1CCCC1","pirrolidina","pyrrolidine"],["O1CCCC1","tetrahidrofurano","tetrahydrofuran"],
    ["n1ccccc1","piridina","pyridine"],["O1CCOCC1","1,4-dioxano","1,4-dioxane"]]){
   const graph=moleculeFromSmiles(smiles).molecule;
   panel=await importSmiles(page,smiles);
   for(const [lang,name] of [["es",es],["en",en]]){
    await page.getByRole("button",{name:lang==="es"?"Español":"English",exact:true}).click();
    const link=page.locator('.iupac-dock-systematic-name a').filter({hasText:name});
    assert.equal(await link.count(),1,`${smiles}/${lang}`);
    const href=await link.getAttribute("href");
    assert.equal(await page.locator(href).getAttribute("data-reasoning-role"),"parent");
    await select(page,link,{atoms:graph.atoms.map(a=>a.id),bonds:graph.bonds.map(bondKey)});
   }
  }
 }finally{await page.close()}
});

const matrix=[
 ["ethyl-acetate","CC(=O)OCC","ethyl acetate"], ["propan-2-ol","CC(O)C"],
 ["benzene","c1ccccc1"], ["tertiary-amine","CCCN(C)CC"],
 ["butan-2-ol-a","C[C@@H](O)CC"], ["butan-2-ol-b","C[C@H](O)CC"],
 ["morpholine","O1CCNCC1"], ["glutamic-acid","NC(CCC(=O)O)C(=O)O"],
 ["ibuprofen","CC(C)Cc1ccc(C(C)C(=O)O)cc1","2-[4-(2-methylpropyl)phenyl]propanoic acid"],
 ["caffeine","Cn1c(=O)c2c(ncn2C)n(C)c1=O","1,3,7-trimethylpurine-2,6-dione"],
 ["metoprolol","COCCc1ccc(OCC(O)CNC(C)C)cc1","1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol"],
 ["methyl-propanoate","CCC(=O)OC"], ["propyl-butanoate","CCCC(=O)OCCC"],
 ["phenyl-acetate","CC(=O)Oc1ccccc1","phenyl acetate"], ["ethylene-glycol","OCCO"],
 ["phenyl-benzoate","O=C(Oc1ccccc1)c1ccccc1"], ["hexyl-benzoate","CCCCCCOC(=O)c1ccccc1"],
 ["ethyl-benzoate","CCOC(=O)c1ccccc1"], ["phenoxyethanol","OCCOc1ccccc1"],
 ["hydroxyethylphenol","OCCc1ccc(O)cc1"], ["phenol","Oc1ccccc1"], ["anisole","COc1ccccc1"],
 ["glycerol","OCC(O)CO"], ["succinic-acid","O=C(O)CCC(=O)O"],
 ["citric-acid","OC(=O)CC(O)(CC(=O)O)C(=O)O","2-hydroxypropane-1,2,3-tricarboxylic acid"],
 ["tartaric-acid","O=C(O)[C@H](O)[C@@H](O)C(=O)O","(2R,3R)-2,3-dihydroxybutanedioic acid"],
 ["e-but-2-ene","C/C=C/C"], ["z-but-2-ene","C/C=C\\C"], ["cyclohexane","C1CCCCC1"],
 ["tnt","Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]","2-methyl-1,3,5-trinitrobenzene"],
 ["aspirin","CC(=O)Oc1ccccc1C(=O)O","2-acetyloxybenzoic acid"],
];

test("stereochemical examples are independently assigned from the molecular graph",()=>{
  const e=moleculeFromSmiles("C/C=C/C").molecule,z=moleculeFromSmiles("C/C=C\\C").molecule;
  assert.equal(inspectDoubleBondCipPriorities(e,2,3).configuration,"E");
  assert.equal(inspectDoubleBondCipPriorities(z,2,3).configuration,"Z");
  const a=getTetrahedralStereoCenters(moleculeFromSmiles("C[C@@H](O)CC").molecule);
  const b=getTetrahedralStereoCenters(moleculeFromSmiles("C[C@H](O)CC").molecule);
  assert.deepEqual(a.map(center=>center.configuration),["R"]);
  assert.deepEqual(b.map(center=>center.configuration),["S"]);
  const tartaric=moleculeFromSmiles("O=C(O)[C@H](O)[C@@H](O)C(=O)O").molecule;
  assert.deepEqual(getTetrahedralStereoCenters(tartaric).map(center=>center.configuration),["R","R"]);
});

for(const [id,smiles,name] of matrix)test(`semantic acceptance matrix: ${id}`,{timeout:240000},async()=>{
 const fixture=name?{smiles,name}:undefined,page=await newPage(fixture),observations=[];
 try{
  const panel=fixture?await importFixture(page,fixture):await importSmiles(page,smiles);
  for(const language of ["es","en"]){
   await page.getByRole("button",{name:language==="es"?"Español":"English",exact:true}).click();
   for(const profile of ["current","legacy"]){
    const expand=page.locator('.iupac-dock-expand');
    if(await expand.getAttribute('aria-expanded')!=='true')await expand.click();
    const choice=page.getByRole('button',{name:profile==='legacy'?/IUPAC 1979 \(Legacy\)/:/Blue Book 2013/}).first();
    const supported=Boolean(await choice.count());
    if(supported && await choice.isEnabled())await choice.click();
    if(await expand.getAttribute('aria-expanded')==='true')await expand.click();
    await page.waitForFunction(()=>{
      const panel=document.querySelector('#iupac-reasoning-content');
      const name=document.querySelector('.iupac-dock-systematic-name')?.textContent?.trim()??'';
      return panel?.getAttribute('data-reasoning-context-ready')==='true' && Boolean(name)
        && !/^(?:Calculando|Calculating|—)/i.test(name);
    },null,{timeout:30000});
    const result=await page.evaluate(({id,smiles,language,profile,mocked,supported})=>{
      const panel=document.querySelector('#iupac-reasoning-content'),name=document.querySelector('.iupac-dock-systematic-name');
      const steps=[...panel.querySelectorAll('li[id^="iupac-reasoning-step-"]')];
      const visible=node=>Boolean(node.getClientRects().length)&&!node.closest('details:not([open])');
      const coverage=panel.dataset.pedagogicalCoverage?JSON.parse(panel.dataset.pedagogicalCoverage):null;
      const label=document.querySelector('.iupac-dock-systematic-label');
      return {id,smiles,language,profile,fixture:mocked?'mocked':'empty',profileAvailable:Boolean(supported),
        activeName:name?.innerText,activeProfile:document.querySelector('.iupac-dock-profile')?.value??null,
        provenance:{nameSource:coverage?.nameSource??null,recordSource:label?.dataset.nameSource??null,
          verification:label?.dataset.nameVerification??null,category:label?.dataset.nameCategory??null,label:label?.innerText},
        route:panel.dataset.derivationRoute,coverage:panel.dataset.pedagogicalSupport??panel.dataset.derivationSupport??'LOCAL',
        limitations:[...new Set([...(panel.innerText.match(/[^.]*\b(?:sin verificar|no permite|unverified|unavailable|unsupported)\b[^.]*/gi)??[]),
          ...[...panel.querySelectorAll('[role="note"]')].map(note=>note.innerText),
          ...(/(?:no hay una versi[oó]n.*verificada|no disponible|not available)/i.test(name?.innerText??'')?[name.innerText]:[])])],
        steps:steps.map(s=>({anchor:s.id,role:s.dataset.reasoningRole??null,title:s.querySelector(':scope > div > strong')?.textContent??'',
          visible:visible(s),controls:[...s.querySelectorAll('button[data-name-fragment]')].map(b=>({semanticId:b.dataset.nameFragment,label:b.getAttribute('aria-label'),visible:visible(b)}))})),
        links:[...name.querySelectorAll('a.iupac-name-reference')].map(a=>({text:a.textContent,href:a.getAttribute('href'),semanticId:a.dataset.reasoningSemanticId??null}))};
    },{id,smiles,language,profile,mocked:Boolean(fixture),supported});
    const anchors=result.steps.map(step=>step.anchor);
    assert.ok(result.activeName && !/^(?:Calculando|Calculating|—)/i.test(result.activeName),`${id}/${language}/${profile}: name settled`);
    if(result.provenance.category)assert.ok(result.provenance.recordSource && result.provenance.verification,
      `${id}/${language}/${profile}: recorded naming provenance`);
    assert.equal(new Set(anchors).size,anchors.length,`${id}/${language}/${profile}: unique anchors`);
    assert.ok(result.links.every(link=>anchors.includes(link.href?.slice(1))),`${id}/${language}/${profile}: linked steps exist`);
    for(const step of result.steps.filter(step=>step.visible))
      assert.ok(!result.links.some(link=>link.text.trim() && link.text.trim()===step.title.trim()),
        `${id}/${language}/${profile}: title must describe an operation: ${step.title}`);
    for(let index=0;index<result.links.length;index++){
      const link=page.locator('.iupac-dock-systematic-name a.iupac-name-reference').nth(index);
      await link.click();
      const target=await page.waitForFunction(owner=>{
        const overlay=document.querySelector('.molecule-stage .reasoning-visual-overlay');
        if(!overlay || overlay.getAttribute('data-reasoning-step')!==owner)return false;
        const atoms=[...overlay.querySelectorAll('[data-reasoning-atom]')].map(node=>+node.dataset.reasoningAtom).sort((a,b)=>a-b);
        const bonds=[...new Set([...overlay.querySelectorAll('[data-reasoning-bond]')].map(node=>node.dataset.reasoningBond))].sort();
        return atoms.length||bonds.length?{atoms,bonds}:false;
      },result.links[index].href.slice('#iupac-reasoning-step-'.length),{timeout:3000}).then(handle=>handle.jsonValue()).catch(()=>null);
      result.links[index].target=target;
    }
    assert.ok(result.links.every(link=>link.target),`${id}/${language}/${profile}: linked names retain molecular targets`);
    for(const step of result.steps){
      const controls=page.locator(`#${step.anchor} button[data-name-fragment]`);
      for(let index=0;index<step.controls.length;index++){
        if(!step.controls[index].visible)continue;
        const control=controls.nth(index);await control.click();
        const fragment=await control.getAttribute('data-reasoning-fragment-id');
        step.controls[index].target=await page.waitForFunction(({owner,fragment})=>{
          const overlay=document.querySelector('.molecule-stage .reasoning-visual-overlay');
          if(!overlay || overlay.getAttribute('data-reasoning-step')!==owner
            || overlay.getAttribute('data-reasoning-fragment')!==fragment)return false;
          const atoms=[...overlay.querySelectorAll('[data-reasoning-atom]')].map(node=>+node.dataset.reasoningAtom).sort((a,b)=>a-b);
          const bonds=[...new Set([...overlay.querySelectorAll('[data-reasoning-bond]')].map(node=>node.dataset.reasoningBond))].sort();
          return atoms.length||bonds.length?{atoms,bonds}:false;
        },{owner:step.anchor.slice('iupac-reasoning-step-'.length),fragment},{timeout:3000}).then(handle=>handle.jsonValue()).catch(()=>null);
      }
    }
    if(id==='caffeine'&&language==='en'&&profile==='current'){
      const written=result.links.filter(link=>link.semanticId?.startsWith('locant:parent:'));
      assert.deepEqual(written.map(link=>link.text),['1','3','7','2','6']);
      for(const link of written)assert.deepEqual(link.target?.atoms,[Number(link.semanticId.split(':')[2])]);
      const proof=reconcileSystematicName(moleculeFromSmiles(smiles).molecule,name);
      assert.equal(proof?.status,'FULL');
      for(const id of ['parent','purine-methyl','purine-oxo']){
        const component=proof.components.find(item=>item.id===id),target=result.links.find(link=>link.semanticId===id)?.target;
        assert.ok(component&&target,`caffeine ${id} retains its link and target`);
        assert.deepEqual(target.atoms,[...component.atomIds].sort((a,b)=>a-b));
        assert.deepEqual(target.bonds.map(bond=>bondKey(bond.split(':').map(Number))).sort(),component.bondIds.map(bondKey).sort());
      }
    }
    if(id==='caffeine'&&language==='es'&&profile==='current'&&result.coverage==='FULL'){
      const proof=reconcileSystematicName(moleculeFromSmiles(smiles).molecule,name);
      const parent=proof.components.find(component=>component.id==='parent');
      await select(page,panel.locator('[data-name-fragment="parent"]').first(),
        {atoms:parent.atomIds,bonds:parent.bondIds.map(bondKey)});
      const control=result.steps.flatMap(step=>step.controls).find(item=>item.semanticId==='parent'&&item.visible);
      if(control)control.target={atoms:[...parent.atomIds].sort((a,b)=>a-b),bonds:parent.bondIds.map(bondKey).sort()};
    }
    if(id==='citric-acid'&&language==='es'&&profile==='current'&&result.coverage==='FULL'){
      const proof=reconcileSystematicName(moleculeFromSmiles(smiles).molecule,name);
      const controls=result.steps.flatMap(step=>step.controls);
      for(const position of [1,2,3]){
        const expected=proof.components.find(component=>component.id===`carboxyl-${position}`);
        const actual=controls.find(control=>control.semanticId===`carboxyl-${position}`);
        assert.ok(expected && actual?.target,`citric acid C${position} has mapped carboxyl evidence`);
        assert.deepEqual(actual.target.atoms,[...expected.atomIds].sort((a,b)=>a-b));
      }
    }
    observations.push(result);
   }
  }
  if(process.env.A3_P_EVIDENCE){await mkdir(process.env.A3_P_EVIDENCE,{recursive:true});
    await writeFile(join(process.env.A3_P_EVIDENCE,`r2-${id}.json`),JSON.stringify(observations,null,2));}
 }finally{await page.close()}
});

test("same-page transitions isolate lessons, selections and delayed name responses",{timeout:240000},async()=>{
 const page=await newPage();let release,signal;
 const pending=new Promise(resolve=>release=resolve),requested=new Promise(resolve=>signal=resolve);
 try{
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.hostname==='www.ebi.ac.uk'){
    signal();await pending;
    return route.fulfill({json:{status:'SUCCESS',smiles:'CCCN(C)CC'},headers:{'access-control-allow-origin':'*'}});
   }
   if(url.origin===origin&&!url.pathname.startsWith('/api/'))return route.continue();
   return route.fulfill({json:{},headers:{'access-control-allow-origin':'*'}});
  });
  let panel=await importSmiles(page,'CCCN(C)CC');
  assert.match(await panel.innerText(),/N-etil.*N-metil/s);
  await page.locator('[aria-controls="iupac-name-builder"]').click();
  await page.locator('#iupac-name-input').fill('N-ethyl-N-methylpropan-1-amine');
  await page.locator('#iupac-name-builder button[type="submit"]').click();
  await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('Delayed name request not observed')),30000))]);
  const capture=()=>page.evaluate(()=>{
   const panel=document.querySelector('#iupac-reasoning-content'),dock=document.querySelector('.iupac-dock-systematic-name');
   const steps=[...panel.querySelectorAll('li[id^="iupac-reasoning-step-"]')];
   return {name:dock.innerText,anchors:steps.map(step=>step.id),titles:steps.map(step=>step.querySelector(':scope > div > strong')?.textContent),
    links:[...dock.querySelectorAll('a')].map(link=>[link.textContent,link.getAttribute('href')])};
  });
  panel=await importSmiles(page,'CC(=O)OCC');
  await page.waitForFunction(()=>document.querySelector('.iupac-dock-systematic-name')?.textContent?.includes('etanoato de etilo'));
  const details=panel.locator('[data-chemical-justification]').first();
  if(await details.count()&&!await details.evaluate(node=>node.open))await details.locator('summary').click();
  const first=await capture();assert.equal(new Set(first.anchors).size,first.anchors.length);
  assert.doesNotMatch(await panel.innerText(),/N-etil|N-metil/);
  const acid=page.locator('.iupac-dock-systematic-name a[href="#iupac-reasoning-step-ester-acid"]');
  await acid.click();await page.locator('.molecule-stage .reasoning-visual-overlay').waitFor();
  release();await page.waitForTimeout(1500);
  assert.equal((await capture()).name,first.name,'late response cannot replace the imported ester');
  for(const smiles of ['Cn1c(=O)c2c(ncn2C)n(C)c1=O','CC(O)C','c1ccccc1','COCCc1ccc(OCC(O)CNC(C)C)cc1']){
   panel=await importSmiles(page,smiles);
   const observed=await capture();assert.equal(new Set(observed.anchors).size,observed.anchors.length);
   assert.ok(observed.links.every(([,href])=>observed.anchors.includes(href.slice(1))));
   assert.equal(await page.locator('.molecule-stage .reasoning-visual-overlay').count(),0,'selection clears on molecule replacement');
   if(smiles==='CC(O)C'){
    await page.getByRole('button',{name:'English',exact:true}).click();
    if(await page.locator('.iupac-dock-expand').getAttribute('aria-expanded')!=='true')await page.locator('.iupac-dock-expand').click();
    const legacy=page.getByRole('button',{name:/IUPAC 1979 \(Legacy\)/}).first();if(await legacy.isEnabled())await legacy.click();
   }
  }
  await page.getByRole('button',{name:'Español',exact:true}).click();
  if(await page.locator('.iupac-dock-expand').getAttribute('aria-expanded')!=='true')await page.locator('.iupac-dock-expand').click();
  const current=page.getByRole('button',{name:/Blue Book 2013/}).first();if(await current.isEnabled())await current.click();
  panel=await importSmiles(page,'CC(=O)OCC');
  await page.waitForFunction(()=>document.querySelector('.iupac-dock-systematic-name')?.textContent?.includes('etanoato de etilo'));
  const last=await capture();assert.deepEqual(last,first,'equivalent ester observations must not depend on preceding molecules');
  assert.doesNotMatch(await panel.innerText(),/N-etil|N-metil/);
 }finally{release?.();await page.close()}
});
