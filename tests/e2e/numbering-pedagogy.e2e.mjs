import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {createServer} from 'vite';
import {chromium} from 'playwright';
let server,browser,base;
before(async()=>{server=await createServer({configFile:'vite.pages.config.ts',server:{host:'127.0.0.1',port:0}});await server.listen();
  base=`http://127.0.0.1:${server.httpServer.address().port}/OrgoRush/es/`;browser=await chromium.launch({headless:true});},{timeout:45000});
after(async()=>{await browser?.close();await server?.close()});
test('principal functional locant uses a normative rationale and its existing visual control',async()=>{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 try{await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
 await page.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===new URL(base).origin&&!u.pathname.startsWith('/api/')?route.continue():route.fulfill({status:200,json:{},headers:{'access-control-allow-origin':'*'}})});
 await page.goto(base,{waitUntil:'domcontentloaded'});await page.locator('[aria-controls="smiles-interop-panel"]').click();
 await page.locator('#smiles-text-input').fill('CCCO');await page.locator('#smiles-interop-panel button[type="submit"]').click();
 await page.locator('[aria-controls="smiles-interop-panel"]').click();const help=page.locator('.reasoning-visibility-button');
 if(await help.getAttribute('aria-expanded')!=='true')await help.click();
 const panel=page.locator('#iupac-reasoning-content');await page.waitForFunction(()=>{const n=document.querySelector('#iupac-reasoning-content');return n?.getAttribute('data-reasoning-context-ready')==='true'&&n.getAttribute('data-reasoning-visual-ready')==='true'});
 const step=panel.locator('#iupac-reasoning-step-03');await step.waitFor({state:'visible'});
 assert.equal(await step.getAttribute('data-reasoning-role'),'numbering','propan-1-ol assigns the comparison to the numbering stage');
 const why=step.locator('details[data-reasoning-rationale]');await why.locator('summary').click();
 assert.match(await why.innerText(),/P-14\.4\(c\).*P-14\.3\.5/);
 assert.equal((await why.innerText()).match(/P-14\.3\.5/g)?.length,1,'the common contract cites the locant-set rule once');
 const control=step.locator('.reasoning-step-number, .reasoning-name-fragment-control').first();assert.equal(await control.count(),1);
 const [snapshot]=await Promise.all([page.waitForFunction(()=>{const n=document.querySelector('.reasoning-visual-overlay');return n&&[...n.querySelectorAll('[data-reasoning-atom]')].map(x=>x.getAttribute('data-reasoning-atom'))}),control.click()]);
 assert.ok((await snapshot.jsonValue()).length);await snapshot.dispose();
 }finally{await page.close()}
},{timeout:120000});

test('local tied suffix numbering consumes the real multiple-bond comparison',async()=>{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 try{
  await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
  await page.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===new URL(base).origin&&!u.pathname.startsWith('/api/')
    ?route.continue():route.fulfill({status:200,json:{},headers:{'access-control-allow-origin':'*'}})});
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.locator('[aria-controls="smiles-interop-panel"]').click();
  await page.locator('#smiles-text-input').fill('C=CC(O)CC(O)CC');
  await page.locator('#smiles-interop-panel button[type="submit"]').click();
  const toggle=page.locator('.reasoning-visibility-button');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  const panel=page.locator('#iupac-reasoning-content');
  await page.waitForFunction(()=>{const el=document.querySelector('#iupac-reasoning-content');return el?.getAttribute('data-reasoning-context-ready')==='true'});
  const step=panel.locator('li').filter({hasText:/P-14\.4\(e\)\(ii\)/});
  assert.equal(await step.count(),1,'the common comparison decision exposes the verified multiple-bond rule; support='
    +await panel.getAttribute('data-derivation-support')+'; steps='+await panel.innerText());
  assert.equal(await step.getAttribute('data-reasoning-role'),'numbering','the decisive comparison belongs to the numbering stage');
  assert.match(await step.innerText(),/Los enlaces múltiples rompen el empate|La comparación de los enlaces múltiples/);
  const rationale=step.locator('details[data-reasoning-rationale]');await rationale.locator('summary').click();
  assert.equal((await rationale.innerText()).match(/P-14\.3\.5/g)?.length,1,'criteria share a single P-14.3.5 reference');
  const control=step.locator('.reasoning-step-number, .reasoning-name-fragment-control').first();assert.equal(await control.count(),1);
  await control.click();
  await page.waitForFunction(()=>Boolean(document.querySelector('.reasoning-visual-overlay [data-reasoning-atom]')));
  await page.getByRole('button',{name:'English',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.iupac-dock-name')?.textContent?.trim()==='hept-1-ene-3,5-diol');
  const englishStep=panel.locator('li').filter({hasText:/P-14\.4\(e\)\(ii\)/});
  assert.equal(await englishStep.count(),1);assert.equal(await englishStep.getAttribute('data-reasoning-role'),'numbering');
  assert.match(await englishStep.innerText(),/comparison of locants for multiple bonds/i);
  assert.doesNotMatch(await englishStep.innerText(),/enlaces múltiples/i);
 }finally{await page.close()}
},{timeout:120000});

test('branched alkane exposes numbering as a semantic stage in both languages',async()=>{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 try{
  await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
  await page.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===new URL(base).origin&&!u.pathname.startsWith('/api/')
    ?route.continue():route.fulfill({status:200,json:{},headers:{'access-control-allow-origin':'*'}})});
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.locator('[aria-controls="smiles-interop-panel"]').click();
  await page.locator('#smiles-text-input').fill('CC(C)CC');await page.locator('#smiles-interop-panel button[type="submit"]').click();
  const panel=page.locator('#iupac-reasoning-content'),toggle=page.locator('.reasoning-visibility-button');
  if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  for(const [button,name] of [['English','2-methylbutane'],['Español','2-metilbutano']]){
   await page.getByRole('button',{name:button,exact:true}).click();
   await page.waitForFunction(n=>document.querySelector('.iupac-dock-name')?.textContent?.trim()===n,name);
   const stages=panel.locator('li[data-reasoning-role="numbering"]');assert.equal(await stages.count(),1,`${name}: one numbering stage`);
   const parentStage=panel.locator('li[data-reasoning-role="parent"]');assert.equal(await parentStage.count(),1,`${name}: one distinct parent stage`);
   assert.notEqual(await stages.first().getAttribute('id'),await parentStage.first().getAttribute('id'),`${name}: numbering and parent stages have separate identities`);
  }
 }finally{await page.close()}
},{timeout:120000});
