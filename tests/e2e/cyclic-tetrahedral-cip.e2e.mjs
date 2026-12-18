import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { createServer, preview } from "vite";

let server,browser,origin;
before(async()=>{
  const host={host:"127.0.0.1",port:0};
  if (process.env.ORGORUSH_BUILT_PAGES) server=await preview({configFile:"vite.pages.config.ts",preview:host});
  else {
    server=await createServer({configFile:"vite.pages.config.ts",server:host});
    await server.listen();
  }
  origin="http://127.0.0.1:"+server.httpServer.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE});
},{timeout:90000});
after(async()=>{await browser?.close();await server?.close();});

const cases=[
  {smiles:"Br[C@]1(C[C@@](CCC1)(CC)C)Cl", configured:true, depth:3, rank:3,
    names:{es:"(1R,3R)-1-bromo-1-cloro-3-etil-3-metilciclohexano",en:"(1R,3R)-1-bromo-1-chloro-3-ethyl-3-methylcyclohexane"},
    regions:[{atoms:[3,4,5,8,10],bonds:["2:3","3:4","4:5","4:8","4:10"]},
      {atoms:[5,6,7],bonds:["2:7","6:7","5:6"]}]},
  {smiles:"OC1CCC(Cl)(Cl)CCCC1", configured:false, depth:4, rank:2,
    names:{es:"4,4-diclorociclooctanol",en:"4,4-dichlorocyclooctanol"},
    regions:[{atoms:[3,4,5,6,7,8],bonds:["2:3","3:4","4:5","5:6","5:7","5:8"]},
      {atoms:[8,9,10,11],bonds:["2:11","10:11","9:10","8:9"]}]},
];

async function assertOverlay(stage,button,expected) {
  await button.click();
  const step=(await button.locator("xpath=ancestor::li").getAttribute("id")).replace("iupac-reasoning-step-","");
  await stage.locator('.reasoning-visual-overlay[data-reasoning-step="'+step+'"]').waitFor({state:"attached"});
  assert.equal(await button.getAttribute("aria-pressed"),"true");
  const overlay=stage.locator(".reasoning-visual-overlay");
  assert.deepEqual(await overlay.locator("[data-reasoning-atom]").evaluateAll(nodes=>
    nodes.map(node=>Number(node.dataset.reasoningAtom)).sort((a,b)=>a-b)),expected.atoms);
  assert.deepEqual(await overlay.locator("[data-reasoning-bond]").evaluateAll(nodes=>
    nodes.map(node=>node.dataset.reasoningBond.split(":").map(Number).sort((a,b)=>a-b).join(":")).sort()),expected.bonds.toSorted());
}

for (const {smiles,configured,depth,rank,names,regions} of cases) test("CIP ring paths match the name and both drawings for "+smiles,async()=>{
  const page=await browser.newPage({viewport:{width:1440,height:960}});
  try {
    await page.addInitScript(()=>localStorage.setItem("hydrocarbonLab.guidedTour.v1","skipped"));
    await page.route("**/*",route=>{
      const url=new URL(route.request().url());
      return url.origin===origin && !url.pathname.startsWith("/api/") ? route.continue()
        : route.fulfill({json:{},headers:{"access-control-allow-origin":"*"}});
    });
    await page.goto(origin+"/OrgoRush/es/",{waitUntil:"domcontentloaded",timeout:90000});
    const toggle=page.locator('[aria-controls="smiles-interop-panel"]');
    await toggle.click();
    await page.locator("#smiles-text-input").fill(smiles);
    await page.locator('#smiles-interop-panel button[type="submit"]').click();
    await toggle.click();
    const reasoning=page.locator(".reasoning-visibility-button");
    if(await reasoning.getAttribute("aria-expanded")!=="true") await reasoning.click();
    const stereo=page.locator('#iupac-reasoning-content li[data-reasoning-role="stereo"]');
    const stage=page.locator(".molecule-stage");
    for (const lang of ["es","en"]) {
      await page.getByRole("button",{name:lang==="es"?"Español":"English",exact:true}).click();
      const name=page.locator(".iupac-dock-name");
      await name.getByText(names[lang],{exact:true}).or(name.filter({hasText:names[lang]})).first().waitFor();
      assert.equal((await name.innerText()).trim(),names[lang]);
      const descriptor=stereo.locator('[data-name-fragment="stereo:rs:2"]');
      if (configured) assert.equal((await descriptor.innerText()).trim(),"1R");
      else {
        assert.equal(await descriptor.count(),0);
        assert.match(await stereo.locator("p").first().innerText(),lang==="es"?/sin especificar/:/unspecified/);
      }
      const why=stereo.locator("details[data-reasoning-rationale]");
      if (!await why.evaluate(node=>node.open)) await why.locator("summary").click();
      const rationale=await why.innerText();
      assert.match(rationale,/P-92\.1\.4\.3/);
      assert.match(rationale,new RegExp((lang==="es"?"esfera ":"sphere ")+depth));
      const visibility=configured?["labels","hidden"]:["labels"];
      for (const mode of visibility) {
        await page.getByRole("button",{name:lang==="es"?"Abrir configuración":"Open settings"}).click();
        await page.locator("#semi-developed-stereo-display").selectOption(mode);
        await page.locator(".settings-close").click();
        for (const view of [0,2]) {
          await page.locator(".view-mode-switch button").nth(view).click();
          await stage.locator(view===0?".semi-developed-node":".skeletal-node").first().waitFor({state:"attached"});
          const marker=stage.locator(view===0?".semi-developed-stereo-marker":".tetrahedral-center-marker");
          assert.equal(await marker.count(),configured&&mode==="labels"?2:0);
          await assertOverlay(stage,configured?descriptor:stereo.locator('[data-name-fragment="stereo-center:2"]'),{atoms:[2],bonds:[]});
          for (const [i,region] of regions.entries()) {
            const control=stereo.locator('[data-name-fragment="stereo-ligand:2:'+(rank+i)+'"]');
            assert.match(await control.innerText(),lang==="es"?/ruta del anillo/:/ring path/);
            await assertOverlay(stage,control,region);
          }
          assert.equal((await name.innerText()).trim(),names[lang]);
        }
      }
    }
  } finally { await page.close(); }
},{timeout:180000});
