import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";
import { chromium } from "playwright";
import { moleculeFromSmiles, inspectSmilesStructure } from "../../app/openchemlib-adapter.ts";
import { reconcileSystematicName } from "../../app/validated-name-derivation.ts";

const fixture = { id:"phenoxy-transfer", smiles:"NCCCOc1ccc(C(F)(F)F)cc1",
  name:"3-[4-(trifluoromethyl)phenoxy]propan-1-amine", nameEs:"3-[4-(trifluorometil)fenoxi]propan-1-amina", cid:900341 };
const graph = moleculeFromSmiles(fixture.smiles).molecule;
const proof = reconcileSystematicName(graph, fixture.name);
assert.ok(proof);
const component = proof.components.find(item=>item.id==="phenoxy-ring-substituent");
assert.ok(component);
const edge = ([a,b])=>`${Math.min(a,b)}:${Math.max(a,b)}`;
const expectedAtoms=[...component.atomIds].sort((a,b)=>a-b);
const expectedBonds=[...new Set(graph.bonds.filter(([a,b])=>component.atomIds.includes(a)&&component.atomIds.includes(b))
  .map(edge).concat(proof.components.find(item=>item.id==="phenoxy").bondIds
    .filter(([a,b])=>component.atomIds.includes(a)!==component.atomIds.includes(b)).map(edge)))].sort();
let server,browser,origin;

before(async()=>{
  server=await createServer({configFile:"vite.pages.config.ts",server:{host:"127.0.0.1",port:0}});
  await server.listen();origin=`http://127.0.0.1:${server.httpServer.address().port}`;
  browser=await chromium.launch({headless:true,executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE});
});
after(async()=>{await browser?.close();await server?.close()});

test("recursive prefix construction transfers into the live FULL explanation and exact visual control",async()=>{
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  try {
    await page.addInitScript(()=>localStorage.setItem("hydrocarbonLab.guidedTour.v1","skipped"));
    await page.route("**/*",route=>{
      const url=new URL(route.request().url());
      if(url.origin===origin&&!url.pathname.startsWith("/api/"))return route.continue();
      let data={};
      if(url.hostname==="pubchem.ncbi.nlm.nih.gov"){
        if(url.pathname.includes("/cids/"))data={IdentifierList:{CID:[fixture.cid]}};
        if(url.pathname.includes("/property/"))data={PropertyTable:{Properties:[{CID:fixture.cid,IUPACName:fixture.name,
          IsomericSMILES:fixture.smiles,CanonicalSMILES:fixture.smiles,MolecularFormula:inspectSmilesStructure(fixture.smiles).formula}]}};
        if(url.pathname.includes("/description/"))data={InformationList:{Information:[{Title:fixture.id}]}};
      }
      return route.fulfill({json:data,headers:{"access-control-allow-origin":"*"}});
    });
    await page.goto(origin+"/OrgoRush/es/",{waitUntil:"domcontentloaded",timeout:60000});
    await page.locator('[aria-controls="smiles-interop-panel"]').click();
    await page.locator("#smiles-text-input").fill(fixture.smiles);
    await page.locator("#smiles-interop-panel button[type=submit]").click();
    const panel=page.locator("#iupac-reasoning-content"),toggle=page.locator(".reasoning-visibility-button");
    if(await toggle.getAttribute("aria-expanded")!=="true")await toggle.click();
    await panel.locator(".reasoning-validated-name").waitFor();
    assert.equal(await panel.getAttribute("data-derivation-support"),"FULL");
    const stage=panel.locator('li[data-reasoning-role="substituent-composition"]')
      .filter({has:page.locator('[data-name-fragment="phenoxy-ring-substituent"]')}).first();
    assert.equal(await stage.count(),1,"existing composition step owns the nested phenoxy region");
    assert.match(await stage.innerText(),/trifluoromethyl|trifluorometil/i);
    const why=stage.locator('details[data-reasoning-rationale]');
    assert.equal(await why.count(),1,"the same step exposes the complementary normative rationale");
    await why.locator("summary").click();
    assert.match(await why.innerText(),/P-29\.1\.3.*P-29\.5\.1/s);
    const control=page.locator('[data-name-fragment="phenoxy-ring-substituent"]');
    assert.equal(await control.count(),1);
    assert.equal(await control.isDisabled(),false);
    await control.click();
    const overlay=page.locator(".molecule-stage .reasoning-visual-overlay");
    await overlay.waitFor();
    await page.waitForFunction(({fragment})=>{
      const button=document.querySelector(`[data-name-fragment="${fragment}"][aria-pressed="true"]`);
      const overlay=document.querySelector(".molecule-stage .reasoning-visual-overlay");
      return Boolean(button&&overlay);
    },{fragment:"phenoxy-ring-substituent"},{timeout:5000});
    const actual=await overlay.evaluate(node=>({
      atoms:[...node.querySelectorAll("[data-reasoning-atom]")].map(item=>Number(item.dataset.reasoningAtom)).sort((a,b)=>a-b),
      bonds:[...node.querySelectorAll("[data-reasoning-bond]")].map(item=>item.dataset.reasoningBond.split(":").map(Number).sort((a,b)=>a-b).join(":" )).sort(),
    }));
    assert.deepEqual(actual,{atoms:expectedAtoms,bonds:expectedBonds});
    await page.getByRole("button",{name:"English",exact:true}).click();
    const englishStage=panel.locator('li[data-reasoning-role="substituent-composition"]')
      .filter({has:page.locator('[data-name-fragment="phenoxy-ring-substituent"]')}).first();
    assert.match(await englishStage.innerText(),/trifluoromethyl/i);
    const englishWhy=englishStage.locator('details[data-reasoning-rationale]');
    assert.equal(await englishWhy.count(),1);
    await englishWhy.locator("summary").click();
    assert.match(await englishWhy.innerText(),/P-29\.1\.3.*P-29\.5\.1/s);
  } finally { await page.close(); }
},{timeout:120000});
