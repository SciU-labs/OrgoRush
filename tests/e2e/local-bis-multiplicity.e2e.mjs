import assert from "node:assert/strict";
import {before,after,test} from "node:test";
import {createServer} from "vite";
import {chromium} from "playwright";

let server,browser,origin;
before(async()=>{
  server=await createServer({configFile:"vite.pages.config.ts",server:{host:"127.0.0.1",port:0}});
  await server.listen();origin=`http://127.0.0.1:${server.httpServer.address().port}`;
  browser=await chromium.launch({headless:true,executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE});
},{timeout:60000});
after(async()=>{await browser?.close();await server?.close()});

test("local repeated compound substituents explain bis in both languages",async()=>{
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  try{
    await page.addInitScript(()=>localStorage.setItem("hydrocarbonLab.guidedTour.v1","skipped"));
    await page.route("**/*",route=>{const url=new URL(route.request().url());
      return url.origin===origin&&!url.pathname.startsWith("/api/")?route.continue()
        :route.fulfill({status:200,json:{},headers:{"access-control-allow-origin":"*"}});});
    await page.goto(origin+"/OrgoRush/es/",{waitUntil:"domcontentloaded",timeout:90000});
    await page.locator('[aria-controls="smiles-interop-panel"]').click();
    await page.locator("#smiles-text-input").fill("CCCCOc1c(CC(C)C)cc(CC(C)C)cc1");
    await page.locator('#smiles-interop-panel button[type="submit"]').click();
    const panel=page.locator("#iupac-reasoning-content"),toggle=page.locator(".reasoning-visibility-button");
    if(await toggle.getAttribute("aria-expanded")!=="true")await toggle.click();
    await panel.locator('li[id^="iupac-reasoning-step-"]').first().waitFor();
    await page.waitForFunction(()=>document.querySelector('#iupac-reasoning-content')?.getAttribute('data-reasoning-visual-ready')==='true');
    assert.equal(await panel.getAttribute("data-derivation-support"),null,"local route retains its validation state");
    for(const lang of ["es","en"]){
      await page.getByRole("button",{name:lang==="es"?"Español":"English",exact:true}).click();
      const stage=panel.locator("li").filter({has:page.locator(lang==="es"?'strong:text-is("Sustituyentes y localizadores")':'strong:text-is("Substituents and locants")')});
      assert.equal(await stage.count(),1);assert.equal(await panel.locator('li[id^="iupac-reasoning-step-"]').count(),5);
      const first=panel.locator('li[id^="iupac-reasoning-step-"]').first();
      assert.match(await first.innerText(),lang==="es"?/Función expresada como prefijo.*éter.*alcoxi/s:/Function expressed as a prefix.*ether.*alkoxy/is);
      const initialWhy=first.locator('details[data-reasoning-rationale]');assert.equal(await initialWhy.count(),1);
      if(!await initialWhy.evaluate(node=>node.open))await initialWhy.locator('summary').click();
      assert.match(await initialWhy.innerText(),/P-59\.1\.9.*P-63\.2\.2/s);
      const main=await stage.locator("p").first().innerText();
      assert.match(main,lang==="es"?/dos grupos 2-metilpropilo en C2 y C4.*bis\(2-metilpropil\)/:/2-\(2-methylpropyl\), 4-\(2-methylpropyl\)/i);
      const why=stage.locator('details[data-reasoning-rationale]');assert.equal(await why.count(),1);
      if(!await why.evaluate(node=>node.open))await why.locator("summary").click();
      const text=await why.innerText();assert.equal((text.match(/P-14\.2\.2/g)??[]).length,1);
      assert.match(text,lang==="es"?/bis- cuenta 2 grupos completos de 2-metilpropil; los localizadores internos pertenecen a cada grupo/i:/bis- counts 2 complete 2-methylpropyl groups; the internal locants belong to each group/i);
      const alphabetical=panel.locator('.reasoning-name-fragment--alphabetical');assert.equal(await alphabetical.count(),1);
      assert.match(await alphabetical.innerText(),lang==="es"?/butoxi\s*→\s*2-metilpropil/i:/butoxy\s*→\s*2-methylpropyl/i);
      const button=stage.locator("button").first();assert.equal(await button.isEnabled(),true);
      const selected=page.waitForFunction(()=>{const node=document.querySelector('.reasoning-visual-overlay');
        return node&&node.querySelectorAll('[data-reasoning-atom]').length>0;});
      await button.click();await selected;
    }
  }finally{await page.close();}
},{timeout:180000});
