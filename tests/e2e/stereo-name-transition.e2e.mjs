import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { createServer, preview } from "vite";

let server, browser, origin;
before(async () => {
  const host = {host:"127.0.0.1",port:0};
  if (process.env.ORGORUSH_BUILT_PAGES) {
    server = await preview({configFile:"vite.pages.config.ts",preview:host});
  } else {
    server = await createServer({configFile:"vite.pages.config.ts",server:host});
    await server.listen();
  }
  origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({headless:true,executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE});
});
after(async () => { await browser?.close(); await server?.close(); });

test("verified external descriptor omission retains the local graph-backed numbering", async () => {
  const page = await browser.newPage({viewport:{width:1440,height:960}});
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  try {
    await page.addInitScript(()=>{
      localStorage.setItem("hydrocarbonLab.guidedTour.v1","skipped");
      const fetch = window.fetch.bind(window);
      const start = new Promise(resolve=>{window.startPubChemRequests = resolve;});
      window.fetch = async (input, init) => {
        if (new URL(input instanceof Request ? input.url : input, location.href).hostname === "pubchem.ncbi.nlm.nih.gov") await start;
        return fetch(input, init);
      };
    });
    await page.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.origin === origin && !url.pathname.startsWith("/api/")) return route.continue();
      if (url.hostname === "pubchem.ncbi.nlm.nih.gov") {
        await pending;
        const json = url.pathname.includes("/property/")
          ? {PropertyTable:{Properties:[{CID:900001,IUPACName:"(E)-2-methylbut-2-enoic acid",SMILES:"C/C=C(C)/C(=O)O"}]}}
          : url.pathname.includes("/description/") ? {InformationList:{Information:[{Title:"acid"}]}}
          : url.pathname.includes("/synonyms/") ? {InformationList:{Information:[{CID:900001,Synonym:[]}]}}
          : {IdentifierList:{CID:[900001]}};
        return route.fulfill({json,headers:{"access-control-allow-origin":"*"}});
      }
      return route.fulfill({json:{},headers:{"access-control-allow-origin":"*"}});
    });
    await page.goto(origin+"/OrgoRush/es/",{waitUntil:"domcontentloaded",timeout:90000});
    const toggle=page.locator('[aria-controls="smiles-interop-panel"]');
    await toggle.click();
    await page.locator("#smiles-text-input").fill("C/C=C(C)/C(=O)O");
    await page.locator('#smiles-interop-panel button[type="submit"]').click();
    await toggle.click();
    const reasoning=page.locator(".reasoning-visibility-button");
    if(await reasoning.getAttribute("aria-expanded")!=="true")await reasoning.click();
    const stereo=page.locator('li[data-reasoning-role="stereo"]');
    const check=async(language)=>{
      assert.equal(await page.locator("#iupac-reasoning-content").getAttribute("data-derivation-support"),null);
      const chemical=stereo.locator('details[data-chemical-justification]').first();
      if(!await chemical.evaluate(node=>node.open))await chemical.locator('summary').click();
      assert.match(await chemical.innerText(),language==="en"
        ? /C2: carboxyl group.* > –CH₃\. C3: –CH₃ > hydrogen/
        : /C2: grupo carboxilo.* > –CH₃\. C3: –CH₃ > hidrógeno/);
      assert.equal((await stereo.locator('[data-name-fragment="stereo:ez:2:3:end:3"]').innerText()).trim(),"C2");
      assert.equal((await stereo.locator('[data-name-fragment="stereo:ez:2:3:end:2"]').innerText()).trim(),"C3");
      assert.equal(await stereo.locator('[data-name-fragment="stereo:ez:2"]').count(),1);
      assert.equal(await stereo.locator('[data-name-fragment="stereo:ez:2:locant"]').count(),1);
      const descriptorLink = page.locator(".iupac-dock-name .iupac-name-reference").filter({hasText:/^(?:2)?E$/});
      assert.equal(await descriptorLink.getAttribute("href"),`#${await stereo.getAttribute("id")}`);
      for(const view of [0,2]){
        await page.locator(".view-mode-switch button").nth(view).click();
        await descriptorLink.click();
        const activeBonds = page.locator(".molecule-bonds-layer .bond-control:has(.reasoning-bond-halo)");
        await activeBonds.first().waitFor({state:"attached"});
        assert.deepEqual(await activeBonds.evaluateAll(nodes=>nodes.map(node=>
          [Number(node.dataset.bondA),Number(node.dataset.bondB)].sort((a,b)=>a-b).join(":"))),["2:3"]);
        for (const [id,atoms,bonds] of [
          ["stereo:ez:2:3:end:3",[3],[]],
          ["stereo:ez:2:3:end:2",[2],[]],
          ["stereo:ez:2:locant",[3],[]],
          ["stereo:ez:2",[2,3],["2:3"]],
          ["stereo:ez:2:C2:priority1",[3,5,6,7],["3:5","5:6","5:7"]],
          ["stereo:ez:2:C2:priority2",[3,4],["3:4"]],
          ["stereo:ez:2:C3:priority1",[1,2],["1:2"]],
          ["numbering:decision:principal-function",[5],[]],
        ]) {
          const step=id.startsWith("numbering:") ? page.locator('li[data-reasoning-role="numbering"]') : stereo;
          const target=step.locator(`[data-name-fragment="${id}"]`);
          await target.click();
          await page.waitForFunction(id=>document.querySelector(`[data-name-fragment="${id}"]`)?.getAttribute("aria-pressed")==="true",id);
          const overlay=page.locator(".reasoning-visual-overlay");
          assert.deepEqual((await overlay.locator("[data-reasoning-atom]").evaluateAll(nodes=>nodes.map(node=>Number(node.dataset.reasoningAtom)))).sort((a,b)=>a-b),atoms,id);
          assert.deepEqual((await overlay.locator("[data-reasoning-bond]").evaluateAll(nodes=>nodes.map(node=>
            node.dataset.reasoningBond.split(":").map(Number).sort((a,b)=>a-b).join(":")))).sort(),bonds,id);
        }
      }
    };
    const dockName = page.locator(".iupac-dock-name");
    assert.equal((await dockName.innerText()).trim(),"ácido (2E)-2-metilbut-2-enoico");
    assert.equal((await stereo.locator('[data-name-fragment="stereo:ez:2:3:end:3"]').innerText()).trim(),"C2");
    const request = page.waitForRequest(request=>{
      const url = new URL(request.url());
      return url.hostname === "pubchem.ncbi.nlm.nih.gov"
        && url.pathname.endsWith("/cids/JSON") && Boolean(url.searchParams.get("smiles"));
    });
    await page.evaluate(()=>window.startPubChemRequests());
    await request;
    assert.equal(await page.locator("#iupac-reasoning-content").getAttribute("data-reasoning-context-ready"),"false");
    await check("es");
    release();
    await page.waitForFunction(()=>document.querySelector(".iupac-dock-name")?.textContent?.trim()==="ácido (E)-2-metilbut-2-enoico",null,{timeout:30000});
    await check("es");
    await page.getByRole("button",{name:"English",exact:true}).click();
    await page.waitForFunction(()=>document.querySelector(".iupac-dock-name")?.textContent?.trim()==="(E)-2-methylbut-2-enoic acid",null,{timeout:30000});
    await check("en");
  } finally {
    release();
    await page.close();
  }
},{timeout:120000});

for (const scenario of ["same-name","no-match","incompatible","error","unreconciled"]) {
  test(`external ${scenario} keeps the verified local alkene numbering`,async()=>{
    const page=await browser.newPage({viewport:{width:1440,height:960}});
    let release;
    const pending=new Promise(resolve=>{release=resolve;});
    try {
      await page.addInitScript(()=>localStorage.setItem("hydrocarbonLab.guidedTour.v1","skipped"));
      await page.route("**/*",async route=>{
        const url=new URL(route.request().url());
        if(url.origin===origin&&!url.pathname.startsWith("/api/"))return route.continue();
        if(url.hostname==="pubchem.ncbi.nlm.nih.gov"){
          await pending;
          if(scenario==="error")return route.abort("failed");
          const json=url.pathname.includes("/property/")
            ? {PropertyTable:{Properties:[{CID:900001,IUPACName:scenario==="incompatible"?"(Z)-2-methylbut-2-enoic acid"
              : scenario==="same-name"?"(2E)-2-methylbut-2-enoic acid":"unreconciled external name",
              SMILES:scenario==="incompatible"?"C/C=C(C)\\C(=O)O":"C/C=C(C)/C(=O)O"}]}}
            : url.pathname.includes("/description/")?{InformationList:{Information:[{Title:"external test"}]}}
            : url.pathname.includes("/synonyms/")?{InformationList:{Information:[{CID:900001,Synonym:[]}]}}
            : {IdentifierList:{CID:scenario==="no-match"?[]:[900001]}};
          return route.fulfill({json,headers:{"access-control-allow-origin":"*"}});
        }
        return route.fulfill({json:{},headers:{"access-control-allow-origin":"*"}});
      });
      await page.goto(origin+"/OrgoRush/es/",{waitUntil:"domcontentloaded",timeout:90000});
      const toggle=page.locator('[aria-controls="smiles-interop-panel"]');
      await toggle.click();
      await page.locator("#smiles-text-input").fill("C/C=C(C)/C(=O)O");
      await page.locator('#smiles-interop-panel button[type="submit"]').click();
      await toggle.click();
      const reasoning=page.locator(".reasoning-visibility-button");
      if(await reasoning.getAttribute("aria-expanded")!=="true")await reasoning.click();
      await page.locator('#iupac-reasoning-content[data-reasoning-context-ready="false"]').waitFor({state:"attached"});
      const stereo=page.locator('li[data-reasoning-role="stereo"]');
      assert.equal((await stereo.locator('[data-name-fragment="stereo:ez:2:3:end:3"]').innerText()).trim(),"C2");
      release();
      await page.locator('#iupac-reasoning-content[data-reasoning-context-ready="true"]').waitFor({state:"attached",timeout:30000});
      assert.equal((await page.locator(".iupac-dock-name").innerText()).trim(),"ácido (2E)-2-metilbut-2-enoico");
      assert.equal((await stereo.locator('[data-name-fragment="stereo:ez:2:3:end:3"]').innerText()).trim(),"C2");
      assert.equal((await stereo.locator('[data-name-fragment="stereo:ez:2:3:end:2"]').innerText()).trim(),"C3");
      assert.equal(await stereo.locator('[data-name-fragment="stereo:ez:2"]').count(),1);
      assert.equal(await page.locator("#iupac-reasoning-content").getAttribute("data-derivation-support"),null);
    } finally { release(); await page.close(); }
  },{timeout:120000});
}
