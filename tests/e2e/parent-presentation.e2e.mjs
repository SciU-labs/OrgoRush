import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {createServer} from 'vite';
import {chromium} from 'playwright';
let server,browser,base;
before(async()=>{
  server=await createServer({configFile:'vite.pages.config.ts',server:{host:'127.0.0.1',port:0}});
  await server.listen();base=`http://127.0.0.1:${server.httpServer.address().port}/OrgoRush/es/`;
  browser=await chromium.launch({headless:true,...(process.env.ORGORUSH_CHROMIUM_EXECUTABLE?{executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE}:{})});
},{timeout:45000});
after(async()=>{await browser?.close();await server?.close()});
async function open(smiles){
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
  await page.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===new URL(base).origin&&!u.pathname.startsWith('/api/')?route.continue():route.fulfill({status:200,json:{},headers:{'access-control-allow-origin':'*'}})});
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:90000});
  await page.locator('[aria-controls="smiles-interop-panel"]').click();
  await page.locator('#smiles-text-input').fill(smiles);
  await page.locator('#smiles-interop-panel button[type="submit"]').click();
  await page.locator('[aria-controls="smiles-interop-panel"]').click();
  const panel=page.locator('#iupac-reasoning-content');await panel.waitFor({state:'visible',timeout:30000});
  const help=panel.locator('.reasoning-visibility-button');if(await help.count()&&await help.getAttribute('aria-expanded')!=='true')await help.click();
  await panel.locator('li[id^="iupac-reasoning-step-"]').first().waitFor();return {page,panel};
}

test('parent comparisons avoid trivial paths and keep informative alternatives in Why',async()=>{
  for(const [smiles,rule] of [['CCO',null],['CC(C)CC(O)C','P-44.3.2'],['OCC1CC(O)C(O)CC1','P-44.1.1']]) {
    const {page,panel}=await open(smiles);
    try {
      assert.equal(await panel.locator('[data-parent-comparison], [data-parent-candidate], [data-parent-evidence]').count(),0);
      const text=await panel.innerText();assert.doesNotMatch(text,/1 átomos|1 grupos|otras comparaciones no mostradas/i);
      if(!rule) {assert.doesNotMatch(text,/alternativas mostradas|caminos carbonados/i);continue;}
      const why=panel.locator('details[data-reasoning-rationale]').filter({hasText:rule}).first();
      await why.locator('summary').click();assert.match(await why.innerText(),new RegExp(rule.replaceAll('.','\\.')));
      if(rule==='P-44.1.1') {
        const alternative=why.locator('[data-parent-alternative]').first();await alternative.waitFor({state:'visible'});
        assert.match(await alternative.innerText(),/cadena candidata.*admisibilidad no verificada/i);
        await alternative.click();await page.locator('.reasoning-visual-overlay [data-reasoning-atom]').first().waitFor({state:'attached'});
      }
    } finally {await page.close()}
  }
},{timeout:180000});

test('benzene and saturated rings have consecutive visible steps and distinct chemistry',async()=>{
  for(const [smiles,aromatic] of [['c1ccccc1',true],['C1CCCCC1',false],['C1CCCC1',false]]) {
    const {page,panel}=await open(smiles);
    try {
      const steps=panel.locator('li[id^="iupac-reasoning-step-"]');
      const visible=await steps.evaluateAll(nodes=>nodes.map(n=>n.querySelector('.reasoning-step-number')?.textContent?.trim()??n.querySelector(':scope > span')?.textContent?.trim()));
      assert.deepEqual(visible,visible.map((_,i)=>String(i+1)));
      const text=await panel.innerText();
      if(aromatic)assert.match(text,/aromát|bencen/i);else assert.doesNotMatch(text,/anillo aromático|aromatic ring/i);
      const number=steps.first().locator('.reasoning-step-number');
      if(await number.count()){await number.click();await page.locator('.reasoning-visual-overlay [data-reasoning-atom]').first().waitFor({state:'attached'});}
    }finally{await page.close()}
  }
},{timeout:180000});
