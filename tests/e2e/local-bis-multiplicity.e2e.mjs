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

async function importLocal(page,smiles){
    await page.addInitScript(()=>localStorage.setItem("hydrocarbonLab.guidedTour.v1","skipped"));
    await page.route("**/*",route=>{const url=new URL(route.request().url());
      return url.origin===origin&&!url.pathname.startsWith("/api/")?route.continue()
        :route.fulfill({status:200,json:{},headers:{"access-control-allow-origin":"*"}});});
    await page.goto(origin+"/OrgoRush/es/",{waitUntil:"domcontentloaded",timeout:90000});
    await page.locator('[aria-controls="smiles-interop-panel"]').click();
    await page.locator("#smiles-text-input").fill(smiles);
    await page.locator('#smiles-interop-panel button[type="submit"]').click();
    const panel=page.locator("#iupac-reasoning-content"),toggle=page.locator(".reasoning-visibility-button");
    if(await toggle.getAttribute("aria-expanded")!=="true")await toggle.click();
    await panel.locator('li[id^="iupac-reasoning-step-"]').first().waitFor();
    await page.waitForFunction(()=>document.querySelector('#iupac-reasoning-content')?.getAttribute('data-reasoning-visual-ready')==='true');
    return panel;
}

test("local repeated compound substituents explain bis in both languages",async()=>{
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  try{
    const panel=await importLocal(page,"CCCCOc1c(CC(C)C)cc(CC(C)C)cc1");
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
      const orderWhy=panel.locator("li").filter({has:page.locator(".reasoning-name-fragment--alphabetical")}).locator("details[data-reasoning-rationale]");
      assert.equal(await orderWhy.count(),1,lang);
      if(!await orderWhy.evaluate(node=>node.open))await orderWhy.locator("summary").click();
      const reason=await orderWhy.innerText();
      assert.deepEqual((reason.match(/P-\d+(?:\.\d+)+/g)??[]).sort(),["P-14.5.1","P-14.5.2","P-63.2.2.2"]);
      assert.match(reason,lang==="es"?/prefijo simple retenido.*2-metilpropil.*externo bis- cuenta 2 grupos completos.*b antes que m/is
        :/retained simple prefix.*2-methylpropyl.*external bis- counts 2 complete groups.*b precedes m/is);
      const button=stage.locator("button").first();assert.equal(await button.isEnabled(),true);
      const selected=page.waitForFunction(()=>{const node=document.querySelector('.reasoning-visual-overlay');
        return node&&node.querySelectorAll('[data-reasoning-atom]').length>0;});
      await button.click();await selected;
    }
  }finally{await page.close();}
},{timeout:180000});

for(const fixture of [
  {smiles:"CCC(C)(C)CC(CC)CC",support:null,es:/externo di- cuenta 2 grupos completos.*e antes que m/s,
    en:/External di- counts 2 complete groups.*e precedes m/s},
  {smiles:"CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F",support:"PARTIAL",es:/conservando tri-.*f antes que m.*m antes que t/s,
    en:/retaining internal tri-.*m precedes p.*p precedes t/s},
])test(`independent citation evidence in ${fixture.smiles}`,async()=>{
  const page=await browser.newPage();
  try{
    const panel=await importLocal(page,fixture.smiles);
    for(const language of ["es","en"]){
      await page.getByRole("button",{name:language==="es"?"Español":"English",exact:true}).click();
      const stage=panel.locator("li").filter({has:page.locator(".reasoning-name-fragment--alphabetical")});
      const why=stage.locator("details[data-reasoning-rationale]");
      assert.equal(await why.count(),1,await panel.innerText());
      await why.evaluate(node=>{for(let parent=node.parentElement;parent;parent=parent.parentElement)if(parent instanceof HTMLDetailsElement)parent.open=true;});
      if(!await why.evaluate(node=>node.open))await why.locator("summary").click();
      const detail=await why.innerText();
      assert.match(detail,fixture[language]);assert.match(detail,/P-14\.5\.1/);
      assert.equal(await panel.getAttribute("data-derivation-support"),fixture.support);
    }
  }finally{await page.close();}
},{timeout:150000});
