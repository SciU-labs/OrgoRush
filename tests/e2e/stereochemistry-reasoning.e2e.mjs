import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";
import { chromium } from "playwright";
import { moleculeFromSmiles } from "../../app/openchemlib-adapter.ts";
import { getTetrahedralStereoCenters } from "../../app/tetrahedral-stereochemistry.ts";
import { reconcileSystematicName, presentValidatedSystematicName } from "../../app/validated-name-derivation.ts";
import { buildValidatedPriorityReasoning } from "../../app/reasoning-derivation-adapter.ts";

const baseName = "N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine";
const constitution = "CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F";
const fixtures = [
  ...[
    ["butan-2-ol", "CCC(C)O", "butan-2-ol", "butan-2-ol", [5,2,4]],
    ["butan-2-ol-S", "CC[C@H](C)O", "(2S)-butan-2-ol", "(2S)-butan-2-ol", [5,2,4]],
    ["butan-2-ol-R", "CC[C@@H](C)O", "(2R)-butan-2-ol", "(2R)-butan-2-ol", [5,2,4]],
    ["butanediol", "CC[C@H](CO)O", "(2R)-butane-1,2-diol", "(2R)-butano-1,2-diol", [6,4,2]],
    ["hexan-3-ol-R","CC[C@H](CCC)O","(3R)-hexan-3-ol","(3R)-hexan-3-ol",[7,4,2],[[7],[4,5,6],[1,2]]],
  ].map(([id,smiles,name,nameEs,roots,branches]) => ({id,smiles,name,nameEs,roots,branches,local:true})),
  { id:"fluoxetine-unspecified", smiles:constitution, name:baseName },
  { id:"tartaric-acid-two-centers", smiles:"O=C(O)[C@H](O)[C@@H](O)C(=O)O", name:"(2R,3R)-2,3-dihydroxybutanedioic acid" },
  ...["@", "@@"].map(marker => {
    const smiles = `CNCC[C${marker}H](c1ccccc1)Oc1ccc(cc1)C(F)(F)F`;
    const graph = moleculeFromSmiles(smiles).molecule;
    const configuration = getTetrahedralStereoCenters(graph)[0].configuration;
    return { id:`fluoxetine-${configuration}`, smiles, name:`(3${configuration})-${baseName}` };
  }),
];
let server, browser, origin;
before(async () => {
  server = await createServer({ configFile:"vite.pages.config.ts", server:{host:"127.0.0.1",port:0} });
  await server.listen(); origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({headless:true,executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE});
});
after(async () => { await browser?.close(); await server?.close(); });

for (const fixture of fixtures) test(`${fixture.id}: stereochemical evidence remains selectable in both languages and canvas views`, async () => {
  const graph = moleculeFromSmiles(fixture.smiles).molecule;
  const derivation = fixture.local ? null : reconcileSystematicName(graph, fixture.name);
  if(!fixture.local)assert.equal(derivation?.status,"FULL");
  const proof = derivation && buildValidatedPriorityReasoning({derivation,graph,language:"en",
    profile:"blue-book-2013",activeName:fixture.name}).steps.find(step=>step.semanticRole==="stereo");
  const configuration = getTetrahedralStereoCenters(graph)[0]?.configuration;
  // For the local controls the atom IDs follow the imported SMILES order.
  // The branch regions below are independent of the pedagogical renderer.
  const localAtoms = fixture.branches ?? (fixture.id==="butanediol" ? [[6],[4,5],[1,2]] : [[5],[1,2],[4]]);
  const localFragments = [
    {semanticId:"stereo-center:3", atomIds:[3],bondIds:[]},
    ...localAtoms.map((atomIds,i) => ({semanticId:`stereo-ligand:3:${i+1}`,atomIds,
      bondIds:graph.bonds.filter(([a,b])=>atomIds.includes(a)&&atomIds.includes(b)
        || a===3&&b===fixture.roots?.[i]||b===3&&a===fixture.roots?.[i])})),
  ];
  const fragments = proof ? [proof.fragments,...proof.fragments.additionalFragments] : localFragments;
  const expected = fragments.filter(fragment=>fragment.semanticId?.startsWith("stereo-"))
    .map(fragment=>({semanticId:fragment.semanticId,atoms:[...fragment.atomIds].sort((a,b)=>a-b),
      bonds:[...new Set((fragment.bondIds??[]).map(([a,b])=>[a,b].sort((x,y)=>x-y).join(":")))].sort()}));
  assert.ok(expected.some(item=>item.semanticId.startsWith("stereo-center:")));
  assert.ok(expected.some(item=>item.semanticId.startsWith("stereo-ligand:")));

  const page = await browser.newPage({viewport:{width:1440,height:1000}});
  try {
    await page.addInitScript(()=>localStorage.setItem("hydrocarbonLab.guidedTour.v1","skipped"));
    await page.route("**/*", async route => {
      const url=new URL(route.request().url());
      if(url.origin===origin && !url.pathname.startsWith("/api/"))return route.continue();
      if(!fixture.local && url.hostname==="pubchem.ncbi.nlm.nih.gov") {
        const data=url.pathname.includes("/property/")
          ? {PropertyTable:{Properties:[{CID:990001,IUPACName:fixture.name,IsomericSMILES:fixture.smiles,CanonicalSMILES:fixture.smiles}]}}
          : url.pathname.includes("/description/") ? {InformationList:{Information:[{Title:fixture.id}]}}
            : {IdentifierList:{CID:[990001]}};
        return route.fulfill({json:data,headers:{"access-control-allow-origin":"*"}});
      }
      return route.fulfill({status:200,contentType:"application/json",body:"{}",headers:{"access-control-allow-origin":"*"}});
    });
    await page.goto(`${origin}/OrgoRush/es/`,{waitUntil:"domcontentloaded",timeout:90000});
    await page.locator('[aria-controls="smiles-interop-panel"]').click();
    await page.locator("#smiles-text-input").fill(fixture.smiles);
    await page.locator("#smiles-interop-panel button[type=submit]").click();
    await page.locator('[aria-controls="smiles-interop-panel"]').click();
    const panel=page.locator("#iupac-reasoning-content");
    if(!fixture.local)await page.waitForFunction(()=>document.querySelector("#iupac-reasoning-content")?.getAttribute("data-derivation-support")==="FULL",null,{timeout:30000});
    const toggle=page.locator(".reasoning-visibility-button");
    if(await toggle.getAttribute("aria-expanded")!=="true")await toggle.click();
    for(const language of ["es","en"]) {
      await page.getByRole("button",{name:language==="es"?"Español":"English",exact:true}).click();
      const expectedName=language==="es"?(fixture.nameEs??presentValidatedSystematicName(derivation,"es").name):fixture.name;
      await page.waitForFunction(name=>document.querySelector(".iupac-dock-name")?.textContent?.trim()===name,expectedName,{timeout:20000});
      const stage=panel.locator('li[data-reasoning-role="stereo"]');
      assert.equal(await stage.count(),1);
      assert.equal(await panel.getAttribute("data-derivation-support"),fixture.local?null:"FULL");
      const main=await stage.locator("p").first().innerText();
      assert.match(main,configuration
        ? new RegExp(language==="en"?`specified configuration ${configuration}`:`configuración ${configuration} especificada`)
        : language==="en"?/no R\/S descriptor is assigned/:/no se asigna un descriptor R\/S/);
      const why=stage.locator("details[data-reasoning-rationale]");
      assert.equal(await why.count(),1);
      if(!await why.evaluate(element=>element.open))await why.locator("summary").click();
      const details=await why.innerText();
      assert.equal((details.match(/P-92\.2\.1\b/g)??[]).length,1);
      assert.match(details,configuration?/P-92\.1\.2\.1\.1/:/P-91\.2\.1\.2\.1/);
      if (fixture.id==="tartaric-acid-two-centers"){
        assert.match(main,/C2.*R.*C3.*R/is);
        const chemical=stage.locator('details[data-chemical-justification]').first();
        if(!await chemical.evaluate(element=>element.open))await chemical.locator('summary').click();
        assert.match(await chemical.innerText(),language==="en"?/C2.*carboxyl group.*R.*C3.*carboxyl group.*R/is:/C2.*grupo carboxilo.*R.*C3.*grupo carboxilo.*R/is);
        assert.match(details,language==="en"?/C2.*oxygen outranks carbon.*C3.*oxygen outranks carbon/is:/C2.*oxígeno tiene prioridad sobre carbono.*C3.*oxígeno tiene prioridad sobre carbono/is);
      }else if (fixture.id==="butanediol")assert.match(details,/\[O, H, H\].*\[C, H, H\]/);
      else if(fixture.branches)assert.match(details,language==="en"?/sphere 3.*C outranks H/i:/esfera 3.*C tiene prioridad sobre H/i);
      else if(fixture.local)assert.match(details,/\[C, H, H\].*\[H, H, H\]/);
      else assert.match(details,/\[C, C, C\].*\[C, H, H\]/);
      for(const [mode,index] of [["semi",0],["skeletal",2]]) {
        await page.locator(".view-mode-switch button").nth(index).click();
        await page.locator(mode==="semi"?".semi-developed-view .semi-developed-node":".skeletal-view .skeletal-node").first().waitFor({state:"attached"});
        const chemical=stage.locator('details[data-chemical-justification]').first();
        if(await chemical.count() && !await chemical.evaluate(element=>element.open))await chemical.locator('summary').click();
        for(const target of expected) {
          const control=stage.locator(`[data-name-fragment="${target.semanticId}"]`);
          assert.equal(await control.count(),1,`${language}/${mode}: ${target.semanticId}`);
          const actual=await control.evaluate(button=>new Promise((resolve,reject)=>{
            const root=document.querySelector(".molecule-stage");
            const read=()=>{
              const overlay=root?.querySelector(".reasoning-visual-overlay");
              if(!overlay||button.getAttribute("aria-pressed")!=="true")return;
              observer.disconnect();clearTimeout(timer);
              resolve({atoms:[...overlay.querySelectorAll("[data-reasoning-atom]")].map(node=>+node.dataset.reasoningAtom).sort((a,b)=>a-b),
                bonds:[...new Set([...overlay.querySelectorAll("[data-reasoning-bond]")].map(node=>node.dataset.reasoningBond.split(":").map(Number).sort((a,b)=>a-b).join(":")))].sort()});
            };
            const observer=new MutationObserver(read);observer.observe(root,{childList:true,subtree:true,attributes:true});observer.observe(button,{attributes:true});
            const timer=setTimeout(()=>{observer.disconnect();reject(Error("No stereo overlay"));},4000);button.click();read();
          }));
          assert.deepEqual(actual,{atoms:target.atoms,bonds:target.bonds},`${language}/${mode}: ${target.semanticId}`);
        }
      }
    }
  } finally { await page.close(); }
});
