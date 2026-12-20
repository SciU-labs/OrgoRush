import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {moleculeFromSmiles} from '../../app/openchemlib-adapter.ts';
import {reconcileSystematicName} from '../../app/validated-name-derivation.ts';
const smiles='COCCc1ccc(OCC(O)CNC(C)C)cc1', name='1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol';
let server,browser,origin;
before(async()=>{server=await createServer({configFile:'vite.pages.config.ts',server:{host:'127.0.0.1',port:0}});await server.listen();origin=`http://127.0.0.1:${server.httpServer.address().port}`;browser=await chromium.launch({headless:true,executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE})});
after(async()=>{await browser?.close();await server?.close()});
test('verified localized name navigates to the displayed parent, suffix and numbering criteria',async()=>{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 try {
  await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
  await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin&&!url.pathname.startsWith('/api/'))return route.continue();let data={};if(url.hostname==='pubchem.ncbi.nlm.nih.gov'){
   if(url.pathname.includes('/cids/'))data={IdentifierList:{CID:[900341]}};
   if(url.pathname.includes('/property/'))data={PropertyTable:{Properties:[{CID:900341,IUPACName:name,IsomericSMILES:smiles,CanonicalSMILES:smiles,MolecularFormula:'C15H25NO3'}]}};
   if(url.pathname.includes('/description/'))data={InformationList:{Information:[{Title:'fixture'}]}};
  } return route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}})});
  await page.goto(origin+'/OrgoRush/es/',{waitUntil:'domcontentloaded'});await page.locator('[aria-controls="smiles-interop-panel"]').click();
  await page.locator('#smiles-text-input').fill(smiles);await page.locator('#smiles-interop-panel button[type=submit]').click();
  const panel=page.locator('#iupac-reasoning-content');const toggle=page.locator('.reasoning-visibility-button');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  await panel.locator('.reasoning-validated-name').waitFor();assert.equal(await panel.getAttribute('data-derivation-support'),'FULL');
  for(const language of ['es','en']){
   await page.getByRole('button',{name:language==='es'?'Español':'English',exact:true}).click();
   const nameBox=page.locator('.iupac-dock-systematic-name');
   await page.waitForFunction(expected=>document.querySelector('.iupac-dock-systematic-name')?.textContent?.includes(expected),language==='es'?'metoxietil':'methoxyethyl');
   const links=nameBox.locator('a.iupac-name-reference');assert.ok(await links.count()>0,`${language}: verified name has interactive links`);
   for(const [term,role] of [['prop','parent'],['ol','function']]){
    const link=links.filter({hasText:new RegExp(term)}).last();assert.ok(await link.count(),`${language}: ${term} is linked`);
    const href=await link.getAttribute('href');assert.ok(href?.startsWith('#iupac-reasoning-step-'));const target=page.locator(href);assert.equal(await target.count(),1);
    assert.match(await link.getAttribute('aria-label'),language==='es'?/explicar en el paso \d+/:/explain in step \d+/);
    if(role==='parent')assert.equal(await target.getAttribute('data-reasoning-role'),'parent');
    else assert.match(await target.innerText(),language==='es'?/Grupo funcional principal/:/Principal functional group/);
    await link.hover();await page.waitForTimeout(500);assert.ok(await target.evaluate(el=>el.classList.contains('reasoning-step-target')),'hover identifies criterion');
    await link.click();await page.waitForTimeout(400);assert.ok(await target.isVisible(),'click navigates to a visible criterion');
    if(role==='function'){
     const overlay=page.locator('.molecule-stage .reasoning-visual-overlay');await overlay.waitFor();
     const atoms=await overlay.locator('[data-reasoning-atom]').evaluateAll(nodes=>nodes.map(node=>Number(node.getAttribute('data-reasoning-atom'))).sort((a,b)=>a-b));
     assert.deepEqual(atoms,[11,12],`${language}: name link selects the mapped alcohol group`);
    }
    await link.focus();await page.keyboard.press('Enter');await page.waitForTimeout(200);
    assert.ok(await target.evaluate(el=>el.classList.contains('reasoning-step-target')),'keyboard activates the same criterion: '+JSON.stringify(await page.evaluate(()=>({active:document.activeElement?.outerHTML,steps:[...document.querySelectorAll('li.reasoning-step-target')].map(el=>el.id)}))));
   }
   const locants=await links.evaluateAll(nodes=>nodes.map(node=>({text:node.textContent,href:node.getAttribute('href')})));
   const matched=await page.evaluate(items=>items.find(item=>item.text==='2' && document.querySelector(item.href)?.getAttribute('data-reasoning-role')==='numbering'),locants);
   assert.ok(matched,`${language}: a written locant navigates to numbering`);
   const locant=nameBox.locator(`a[href="${matched.href}"]`).filter({hasText:/^2$/});await locant.first().click();
   assert.ok(await page.locator(matched.href).isVisible());
  }
 } finally {await page.close()}
},{timeout:180000});

test('verified translated acid inventory links its parent and suffix without borrowed offsets',async()=>{
 const smiles='CC(C)Cc1ccc(cc1)C(C)C(=O)O',name='2-[4-(2-methylpropyl)phenyl]propanoic acid';
 const graph=moleculeFromSmiles(smiles).molecule,proof=reconcileSystematicName(graph,name);
 const suffix=proof.components.find(component=>component.id==='suffix');const page=await browser.newPage({viewport:{width:1440,height:1000}});
 try{
  await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
  await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin&&!url.pathname.startsWith('/api/'))return route.continue();let data={};if(url.hostname==='pubchem.ncbi.nlm.nih.gov'){
   if(url.pathname.includes('/cids/'))data={IdentifierList:{CID:[900343]}};
   if(url.pathname.includes('/property/'))data={PropertyTable:{Properties:[{CID:900343,IUPACName:name,IsomericSMILES:smiles,CanonicalSMILES:smiles,MolecularFormula:'C13H18O2'}]}};
   if(url.pathname.includes('/description/'))data={InformationList:{Information:[{Title:'fixture'}]}};
  }return route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}})});
  await page.goto(origin+'/OrgoRush/es/',{waitUntil:'domcontentloaded',timeout:60000});await page.locator('[aria-controls="smiles-interop-panel"]').click();
  await page.locator('#smiles-text-input').fill(smiles);await page.locator('#smiles-interop-panel button[type=submit]').click();
  const panel=page.locator('#iupac-reasoning-content'),toggle=page.locator('.reasoning-visibility-button');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  await panel.locator('.reasoning-validated-name').waitFor();assert.equal(await panel.getAttribute('data-derivation-support'),'FULL');
  const nameBox=page.locator('.iupac-dock-systematic-name');await page.waitForFunction(()=>document.querySelector('.iupac-dock-systematic-name')?.textContent?.includes('propanoico'));
  const suffixLink=nameBox.locator('a').filter({hasText:/^oico$/});assert.equal(await suffixLink.count(),1);
  const target=page.locator(await suffixLink.getAttribute('href'));assert.match(await target.innerText(),/Grupo funcional principal/);
  await suffixLink.click();const overlay=page.locator('.molecule-stage .reasoning-visual-overlay');await overlay.waitFor();
  const atoms=await overlay.locator('[data-reasoning-atom]').evaluateAll(nodes=>nodes.map(node=>Number(node.getAttribute('data-reasoning-atom'))).sort((a,b)=>a-b));
  assert.deepEqual(atoms,[...suffix.atomIds].sort((a,b)=>a-b));
  assert.ok(await nameBox.locator('a').filter({hasText:/propan/}).count());
 }finally{await page.close()}
},{timeout:180000});

test('a translated aromatic acid prefix retains its verified molecular selection',async()=>{
 const smiles='CC(=O)Oc1ccccc1C(=O)O',name='2-acetyloxybenzoic acid';
 const graph=moleculeFromSmiles(smiles).molecule,proof=reconcileSystematicName(graph,name);
 const group=proof.components.find(component=>component.id==='acyloxy');assert.ok(group);
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 try{
  await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
  await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin&&!url.pathname.startsWith('/api/'))return route.continue();let data={};if(url.hostname==='pubchem.ncbi.nlm.nih.gov'){
   if(url.pathname.includes('/cids/'))data={IdentifierList:{CID:[900344]}};
   if(url.pathname.includes('/property/'))data={PropertyTable:{Properties:[{CID:900344,IUPACName:name,IsomericSMILES:smiles,CanonicalSMILES:smiles,MolecularFormula:'C9H8O4'}]}};
   if(url.pathname.includes('/description/'))data={InformationList:{Information:[{Title:'fixture'}]}};
  }return route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}})});
  await page.goto(origin+'/OrgoRush/es/',{waitUntil:'domcontentloaded',timeout:60000});await page.locator('[aria-controls="smiles-interop-panel"]').click();
  await page.locator('#smiles-text-input').fill(smiles);await page.locator('#smiles-interop-panel button[type=submit]').click();
  const panel=page.locator('#iupac-reasoning-content'),toggle=page.locator('.reasoning-visibility-button');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  await panel.locator('.reasoning-validated-name').waitFor();assert.equal(await panel.getAttribute('data-derivation-support'),'FULL');
  const nameBox=page.locator('.iupac-dock-systematic-name');await page.waitForFunction(()=>document.querySelector('.iupac-dock-systematic-name')?.textContent?.includes('acetiloxi'));
  const link=nameBox.locator('a').filter({hasText:/acetiloxi/});assert.equal(await link.count(),1);const target=page.locator(await link.getAttribute('href'));
  assert.ok(await target.isVisible());await link.click();const overlay=page.locator('.molecule-stage .reasoning-visual-overlay');await overlay.waitFor();
  const atoms=await overlay.locator('[data-reasoning-atom]').evaluateAll(nodes=>nodes.map(node=>Number(node.getAttribute('data-reasoning-atom'))).sort((a,b)=>a-b));
  assert.deepEqual(atoms,[...group.atomIds].sort((a,b)=>a-b));
 }finally{await page.close()}
},{timeout:180000});

test('repeated written locants navigate to their own mapped atoms in both languages',async()=>{
 const smiles='Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]',name='2-methyl-1,3,5-trinitrobenzene';
 const graph=moleculeFromSmiles(smiles).molecule,proof=reconcileSystematicName(graph,name);
 const written=proof.components.find(component=>component.id==='parent').writtenLocants;
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 try {
  await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
  await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin&&!url.pathname.startsWith('/api/'))return route.continue();let data={};if(url.hostname==='pubchem.ncbi.nlm.nih.gov'){
   if(url.pathname.includes('/cids/'))data={IdentifierList:{CID:[900342]}};
   if(url.pathname.includes('/property/'))data={PropertyTable:{Properties:[{CID:900342,IUPACName:name,IsomericSMILES:smiles,CanonicalSMILES:smiles,MolecularFormula:'C7H5N3O6'}]}};
   if(url.pathname.includes('/description/'))data={InformationList:{Information:[{Title:'fixture'}]}};
  }return route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}})});
  await page.goto(origin+'/OrgoRush/es/',{waitUntil:'domcontentloaded',timeout:60000});await page.locator('[aria-controls="smiles-interop-panel"]').click();
  await page.locator('#smiles-text-input').fill(smiles);await page.locator('#smiles-interop-panel button[type=submit]').click();
  const panel=page.locator('#iupac-reasoning-content'),toggle=page.locator('.reasoning-visibility-button');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  await panel.locator('.reasoning-validated-name').waitFor();assert.equal(await panel.getAttribute('data-derivation-support'),'FULL');
  for(const language of ['es','en']){
   await page.getByRole('button',{name:language==='es'?'Español':'English',exact:true}).click();
   await page.waitForFunction(word=>document.querySelector('.iupac-dock-systematic-name')?.textContent?.includes(word),language==='es'?'benceno':'benzene');
   for(const {locant,atomId} of written){
    const link=page.locator('.iupac-dock-systematic-name a').filter({hasText:new RegExp(`^${locant}$`)});
    assert.equal(await link.count(),1,`${language} ${locant}: exact written interval`);
    const href=await link.getAttribute('href'),target=page.locator(href);assert.equal(await target.getAttribute('data-reasoning-role'),'numbering');
    await link.click();const overlay=page.locator('.molecule-stage .reasoning-visual-overlay');await overlay.waitFor();
    const atoms=await overlay.locator('[data-reasoning-atom]').evaluateAll(nodes=>nodes.map(node=>Number(node.getAttribute('data-reasoning-atom'))));
    assert.deepEqual(atoms,[atomId],`${language} ${locant}: exact atom`);
   }
  }
 }finally{await page.close()}
},{timeout:180000});


