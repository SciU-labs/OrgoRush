import assert from "node:assert/strict";
import {before,after,test} from "node:test";
import {createServer} from "vite";
import {chromium} from "playwright";

let server,browser,origin;
before(async()=>{server=await createServer({configFile:"vite.pages.config.ts",server:{host:"127.0.0.1",port:0}});
  await server.listen();origin=`http://127.0.0.1:${server.httpServer.address().port}`;
  browser=await chromium.launch({headless:true,executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE});},{timeout:60000});
after(async()=>{await browser?.close();await server?.close()});

for(const [smiles,kind,reference] of [
  ["COc1ccccc1","ether","P-59.1.9"],["CCOc1ccccc1","ether","P-59.1.9"],
  ["COc1ccc(C)cc1","ether","P-59.1.9"],["c1ccccc1","parent","P-59.1.3"],
  ["CC1CCCCC1","parent","P-52.2.8"],["Oc1ccc(OC)cc1","alcohol","P-41"],
])test(`first visible decision transfers for ${smiles}`,async()=>{
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  try{
    await page.addInitScript(()=>localStorage.setItem("hydrocarbonLab.guidedTour.v1","skipped"));
    await page.route("**/*",route=>{const url=new URL(route.request().url());return url.origin===origin&&!url.pathname.startsWith("/api/")
      ?route.continue():route.fulfill({status:200,json:{},headers:{"access-control-allow-origin":"*"}})});
    await page.goto(origin+"/OrgoRush/es/",{waitUntil:"domcontentloaded",timeout:90000});
    await page.locator('[aria-controls="smiles-interop-panel"]').click();await page.locator('#smiles-text-input').fill(smiles);
    await page.locator('#smiles-interop-panel button[type="submit"]').click();
    const panel=page.locator('#iupac-reasoning-content'),toggle=page.locator('.reasoning-visibility-button');
    if(await toggle.getAttribute('aria-expanded')!=="true")await toggle.click();
    await panel.locator('li[id^="iupac-reasoning-step-"]').first().waitFor();
    for(const lang of ["es","en"]){
      await page.getByRole("button",{name:lang==="es"?"Español":"English",exact:true}).click();
      const first=panel.locator('li[id^="iupac-reasoning-step-"]').first();
      const text=await first.innerText();
      assert.match(text,kind==="ether"?(lang==="es"?/éter.*alcoxi/is:/ether.*alkoxy/is)
        :kind==="alcohol"?(lang==="es"?/hidrox|alcohol/i:/hydrox|alcohol/i):(lang==="es"?/anillo/i:/ring/i));
      const details=first.locator('details[data-reasoning-rationale]');assert.equal(await details.count(),1,`${smiles}/${lang}`);
      if(!await details.evaluate(node=>node.open))await details.locator('summary').click();
      assert.ok((await details.innerText()).includes(reference),`${smiles}/${lang}: ${reference}`);
      const button=first.locator('button').first();assert.equal(await button.isEnabled(),true);
      const overlay=page.waitForFunction(()=>Boolean(document.querySelector('.reasoning-visual-overlay [data-reasoning-atom]')));
      await button.click();await overlay;
    }
  }finally{await page.close();}
},{timeout:150000});
