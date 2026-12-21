import assert from 'node:assert/strict';import {before,after,test} from 'node:test';import {mkdir} from 'node:fs/promises';import {resolve} from 'node:path';import {createServer} from 'vite';import {chromium} from 'playwright';
let server,browser,origin;
before(async()=>{server=await createServer({configFile:'vite.pages.config.ts',server:{host:'127.0.0.1',port:0}});await server.listen();origin=`http://127.0.0.1:${server.httpServer.address().port}`;browser=await chromium.launch({headless:true,...process.env.ORGORUSH_CHROMIUM_EXECUTABLE?{executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE}:{}});if(process.env.A3_R3_EVIDENCE)await mkdir(process.env.A3_R3_EVIDENCE,{recursive:true})});
after(async()=>{await browser?.close();await server?.close()});
test('independent scoped locants and reference disclosure remain usable in both languages and views',async()=>{
 const smiles='CC(C)Cc1ccc(C(C)C(=O)O)cc1',name='2-[4-(2-methylpropyl)phenyl]propanoic acid';
 const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(20000);
 try{
  await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
  await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin&&!url.pathname.startsWith('/api/'))return route.continue();let data={};if(url.hostname==='pubchem.ncbi.nlm.nih.gov'){
   if(url.pathname.includes('/cids/'))data={IdentifierList:{CID:[3672]}};
   if(url.pathname.includes('/property/'))data={PropertyTable:{Properties:[{CID:3672,IUPACName:name,IsomericSMILES:smiles,CanonicalSMILES:smiles,MolecularFormula:'C13H18O2'}]}};}
   return route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}})});
  await page.goto(origin+'/OrgoRush/es/',{waitUntil:'domcontentloaded',timeout:90000});await page.locator('[aria-controls="smiles-interop-panel"]').click();await page.locator('#smiles-text-input').fill(smiles);await page.locator('#smiles-interop-panel button[type=submit]').click();
  const panel=page.locator('#iupac-reasoning-content'),toggle=page.locator('.reasoning-visibility-button');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();await panel.locator('.reasoning-validated-name').waitFor();
  for(const language of ['es','en']){
   await page.getByRole('button',{name:language==='es'?'Español':'English',exact:true}).click();
   const expected=language==='es'?'ácido 2-[4-(2-metilpropil)fenil]propanoico':name;
   await page.waitForFunction(value=>document.querySelector('#iupac-reasoning-content')?.getAttribute('data-derivation-support')==='FULL' && document.querySelector('#iupac-reasoning-content .reasoning-validated-name')?.textContent?.trim()===value,expected,{timeout:90000});
   const hierarchy=panel.locator('[data-control-hierarchy="numbering"]');await hierarchy.waitFor({state:'attached'});assert.equal(await hierarchy.count(),1);
   const disclosure=hierarchy.locator('details[data-numbering-support]');assert.equal(await disclosure.count(),1);assert.equal(await disclosure.evaluate(e=>e.open),false);
   const primary=hierarchy.locator('[data-control-level="primary"] button');assert.equal(await primary.count(),3);
   assert.deepEqual((await primary.allTextContents()).map(s=>s.trim()),language==='es'?['C2 · Cadena principal','C4 · Anillo aromático','C2 · Sustituyente alquilo']:['C2 · Parent chain','C4 · Aromatic ring','C2 · Alkyl substituent']);
   const secondary=disclosure.locator('[data-control-level] button');assert.equal(await secondary.count(),5);assert.equal(await secondary.first().isVisible(),false);
   for(const [view,index] of [['semi',0],['skeletal',2]]){
    await page.locator('.view-mode-switch button').nth(index).click();
    for(const control of await primary.all()){
     await control.scrollIntoViewIfNeeded();await control.press('Enter');assert.equal(await control.getAttribute('aria-pressed'),'true');
     const overlay=page.locator('.reasoning-visual-overlay');await overlay.waitFor({state:'visible'});assert.ok(await overlay.locator('[data-reasoning-atom]').count());await overlay.waitFor({state:'hidden'});
    }
    for(const [size,width] of [['desktop',1440],['mobile',390]]){
     await page.setViewportSize({width,height:1000});
     if(process.env.A3_R3_EVIDENCE)await page.screenshot({path:`${process.env.A3_R3_EVIDENCE}/ibuprofen-${language}-${view}-${size}-collapsed.png`,fullPage:true});
     if(!await disclosure.evaluate(e=>e.open))await disclosure.locator('summary').press('Enter');assert.equal(await secondary.first().isVisible(),true);
     if(process.env.A3_R3_EVIDENCE)await page.screenshot({path:`${process.env.A3_R3_EVIDENCE}/ibuprofen-${language}-${view}-${size}-expanded.png`,fullPage:true});
     await disclosure.locator('summary').press('Enter');
    }
    await page.setViewportSize({width:1440,height:1000});
   }
   await disclosure.locator('summary').press('Enter');const item=secondary.first();await item.scrollIntoViewIfNeeded();await item.press('Enter');assert.equal(await item.getAttribute('aria-pressed'),'true');
  }
 }finally{await page.close()}
},{timeout:300000});

test('verified repeated groups expose collective and individual targets',async()=>{
 const smiles='Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]',name='2-methyl-1,3,5-trinitrobenzene';
 const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(20000);
 try{
  await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
  await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin&&!url.pathname.startsWith('/api/'))return route.continue();let data={};if(url.hostname==='pubchem.ncbi.nlm.nih.gov'){
   if(url.pathname.includes('/cids/'))data={IdentifierList:{CID:[8376]}};
   if(url.pathname.includes('/property/'))data={PropertyTable:{Properties:[{CID:8376,IUPACName:name,IsomericSMILES:smiles,CanonicalSMILES:smiles,MolecularFormula:'C7H5N3O6'}]}};}
   return route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}})});
  await page.goto(origin+'/OrgoRush/es/',{waitUntil:'domcontentloaded',timeout:90000});await page.locator('[aria-controls="smiles-interop-panel"]').click();await page.locator('#smiles-text-input').fill(smiles);await page.locator('#smiles-interop-panel button[type=submit]').click();
  const panel=page.locator('#iupac-reasoning-content'),toggle=page.locator('.reasoning-visibility-button');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();await panel.locator('.reasoning-validated-name').waitFor();
  for(const language of ['es','en']){
   await page.getByRole('button',{name:language==='es'?'Español':'English',exact:true}).click();
   const hierarchy=panel.locator('[data-control-hierarchy="multiplicity"]');await hierarchy.waitFor({state:'attached'});assert.equal(await hierarchy.count(),1);
   const collective=hierarchy.locator('[data-control-category="multiplicity"] button'),details=hierarchy.locator('details[data-numbering-support]');
   assert.equal(await collective.count(),1);assert.equal(await details.evaluate(e=>e.open),false);
   assert.equal(await details.locator('[data-control-category="equivalent-occurrence"] button').count(),3);
   for(const [view,index] of [['semi',0],['skeletal',2]]){
    await page.locator('.view-mode-switch button').nth(index).click();await collective.scrollIntoViewIfNeeded();await collective.press('Enter');assert.equal(await collective.getAttribute('aria-pressed'),'true');
    await page.locator('.reasoning-visual-overlay').waitFor({state:'hidden'});
    if(process.env.A3_R3_EVIDENCE)await page.screenshot({path:`${process.env.A3_R3_EVIDENCE}/tnt-${language}-${view}-desktop-collapsed.png`,fullPage:true});
    await details.locator('summary').press('Enter');const individual=details.locator('[data-control-category="equivalent-occurrence"] button').first();
    await individual.focus();assert.equal(await individual.evaluate(element=>document.activeElement===element),true,'individual control receives keyboard focus');
    const selected=page.waitForFunction(()=>Boolean(document.querySelector('[data-control-category="equivalent-occurrence"] button[aria-pressed="true"]') && document.querySelector('.reasoning-visual-overlay [data-reasoning-atom]')));
    await page.keyboard.press('Enter');await selected;
    if(process.env.A3_R3_EVIDENCE)await page.screenshot({path:`${process.env.A3_R3_EVIDENCE}/tnt-${language}-${view}-desktop-expanded.png`,fullPage:true});
    await page.locator('.reasoning-visual-overlay').waitFor({state:'hidden'});await details.locator('summary').press('Enter');
   }
  }
 }finally{await page.close()}
},{timeout:180000});

test('a semantic name reference reveals its secondary control and preserves the mapped target',async()=>{
 const page=await browser.newPage();try{
  await page.goto(origin+'/OrgoRush/es/',{waitUntil:'domcontentloaded',timeout:90000});
  const fixture='/OrgoRush/@fs/'+resolve('tests/fixtures/a3-r3-hierarchy-harness.tsx').replaceAll('\\','/');
  await page.evaluate(async path=>{const container=document.createElement('div');container.id='r3-harness';document.body.append(container);const module=await import(path);module.mount(container)},fixture);
  const harness=page.locator('#r3-harness'),details=harness.locator('details');await details.waitFor();assert.equal(await details.evaluate(e=>e.open),false);
  const control=harness.locator('[data-name-fragment="reference"]');assert.equal(await control.isVisible(),false);
  await harness.locator('#test-name-link').focus();await page.keyboard.press('Enter');await control.waitFor({state:'visible'});assert.equal(await details.evaluate(e=>e.open),true);
  assert.equal(await control.getAttribute('aria-pressed'),'true');const target=JSON.parse(await harness.locator('#test-target').innerText());assert.deepEqual(target.atomIds,[7]);assert.deepEqual(target.bondIds,[[7,8]]);assert.deepEqual(target.locants,[[7,1]]);
  await details.locator('summary').press('Enter');assert.equal(await details.evaluate(e=>e.open),false);
 }finally{await page.close()}
},{timeout:180000});
