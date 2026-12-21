import assert from 'node:assert/strict';import {before,after,test} from 'node:test';import {mkdir} from 'node:fs/promises';import {createServer} from 'vite';import {chromium} from 'playwright';
let server,browser,origin;
before(async()=>{server=await createServer({configFile:'vite.pages.config.ts',server:{host:'127.0.0.1',port:0}});await server.listen();origin=`http://127.0.0.1:${server.httpServer.address().port}`;browser=await chromium.launch({headless:true,executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE});if(process.env.A3_R2_EVIDENCE)await mkdir(process.env.A3_R2_EVIDENCE,{recursive:true})});after(async()=>{await browser?.close();await server?.close()});
const fixtures=[{id:'metoprolol',smiles:'COCCc1ccc(OCC(O)CNC(C)C)cc1',name:'1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol',formula:'C15H25NO3'}, {id:'ibuprofen',smiles:'CC(C)Cc1ccc(C(C)C(=O)O)cc1',name:'2-[4-(2-methylpropyl)phenyl]propanoic acid',formula:'C13H18O2'}];
for(const fixture of fixtures)test(`${fixture.id}: rationale is not empty and localized explanations stay visible`,async()=>{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});try{
 await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin&&!url.pathname.startsWith('/api/'))return route.continue();let data={};if(url.hostname==='pubchem.ncbi.nlm.nih.gov'){
 if(url.pathname.includes('/cids/'))data={IdentifierList:{CID:[900341]}};
 if(url.pathname.includes('/property/'))data={PropertyTable:{Properties:[{CID:900341,IUPACName:fixture.name,IsomericSMILES:fixture.smiles,CanonicalSMILES:fixture.smiles,MolecularFormula:fixture.formula}]}};
 if(url.pathname.includes('/description/'))data={InformationList:{Information:[{Title:fixture.id}]}};}
 return route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}})});
 await page.goto(origin+'/OrgoRush/es/',{waitUntil:'domcontentloaded',timeout:60000});await page.locator('[aria-controls="smiles-interop-panel"]').click();await page.locator('#smiles-text-input').fill(fixture.smiles);await page.locator('#smiles-interop-panel button[type=submit]').click();
 const panel=page.locator('#iupac-reasoning-content'),toggle=page.locator('.reasoning-visibility-button');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();await panel.locator('.reasoning-validated-name').waitFor();assert.equal(await panel.getAttribute('data-derivation-support'),'FULL');
 for(const language of ['es','en']){
  await page.getByRole('button',{name:language==='es'?'Español':'English',exact:true}).click();
  const expression=await panel.innerText();if(fixture.id==='ibuprofen'&&language==='es')assert.doesNotMatch(expression,/oic acid|methylpropyl|phenyl|Sigue C\d+–C\d+/i);
  const steps=panel.locator('li[id^="iupac-reasoning-step-"]');for(let i=0;i<await steps.count();i++){
   const why=steps.nth(i).locator('details[data-reasoning-rationale]');if(!await why.count())continue;
   assert.ok((await why.locator('div > p').first().textContent())?.trim());
  }
  if(fixture.id==='metoprolol'){
    const title=language==='es'?'Construcción del sustituyente alcoxi':'Build the alkoxy substituent';
    const step=steps.filter({has:page.locator('strong').filter({hasText:new RegExp(`^${title}$`)})});await step.first().waitFor({state:'attached'});assert.equal(await step.count(),1);
   const why=step.locator('details[data-reasoning-rationale]');assert.equal(await why.count(),1);if(await why.evaluate(el=>el.open))await why.locator('summary').click();
   assert.equal(await why.evaluate(el=>el.open),false);assert.ok(!(await why.locator('div > p').first().isVisible()));
   await why.locator('summary').click();assert.equal(await why.evaluate(el=>el.open),true);assert.ok(await why.locator('div > p').first().isVisible());assert.match(await why.innerText(),/P-63\.2\.2\.2/);
  }
  for(const [mode,index] of [['semi',0],['skeletal',2]]){const button=page.locator('.view-mode-switch button').nth(index);await button.click();assert.equal(await button.getAttribute('aria-pressed'),'true');
   if(process.env.A3_R2_EVIDENCE)await page.screenshot({path:`${process.env.A3_R2_EVIDENCE}/${fixture.id}-${language}-${mode}.png`,fullPage:true});}
 }
 }finally{await page.close()}
},{timeout:180000});
