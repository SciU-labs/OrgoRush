import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {moleculeFromSmiles} from '../../app/openchemlib-adapter.ts';
import {reconcileSystematicName} from '../../app/validated-name-derivation.ts';
let server,browser,origin;
before(async()=>{
 server=await createServer({configFile:'vite.pages.config.ts',server:{host:'127.0.0.1',port:0}});
 await server.listen();origin='http://127.0.0.1:'+server.httpServer.address().port;
 browser=await chromium.launch({headless:true,...process.env.ORGORUSH_CHROMIUM_EXECUTABLE?{executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE}:{}});
});
after(async()=>{await browser?.close();await server?.close();});
test('N-substitution and aromatic scope remain individually selectable in both languages and views',async()=>{
 const smiles='CC(=O)Nc1cc(O)c(C)cc1',name='N-(3-hydroxy-4-methylphenyl)acetamide';
 const graph=moleculeFromSmiles(smiles).molecule,proof=reconcileSystematicName(graph,name);
 const n=proof.components.find(c=>c.id==='suffix').atomIds.find(id=>graph.atoms.find(a=>a.id===id).element==='N');
 const ring=proof.components.find(c=>c.parentId==='parent'&&c.locant==='N');
 const c3=ring.numbering.find(([,n])=>n===3)[0],c4=ring.numbering.find(([,n])=>n===4)[0];
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 try{
  await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());if(u.origin===origin&&!u.pathname.startsWith('/api/'))return route.continue();
   let data={};if(u.hostname==='pubchem.ncbi.nlm.nih.gov'){
    if(u.pathname.includes('/cids/'))data={IdentifierList:{CID:[900341]}};
    if(u.pathname.includes('/property/'))data={PropertyTable:{Properties:[{CID:900341,IUPACName:name,IsomericSMILES:smiles,CanonicalSMILES:smiles,MolecularFormula:'C9H11NO2'}]}};
   }return route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}});
  });
  await page.goto(origin+'/OrgoRush/es/',{waitUntil:'domcontentloaded',timeout:90000});
  await page.locator('[aria-controls="smiles-interop-panel"]').click();
  await page.locator('#smiles-text-input').fill(smiles);await page.locator('#smiles-interop-panel button[type=submit]').click();
  const toggle=page.locator('.reasoning-visibility-button'),panel=page.locator('#iupac-reasoning-content');
  if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  await panel.locator('.reasoning-validated-name').waitFor();
  for(const language of ['es','en']){
   await page.getByRole('button',{name:language==='es'?'Español':'English',exact:true}).click();
   const scope=panel.locator('[data-numbering-scope="functional-nitrogen"]');
   await scope.waitFor();const nitrogen=scope.locator('button');
   const ringScope=panel.locator('[data-numbering-scope="aryl"]').filter({has:page.locator('[data-control-level="primary"]')});
   for(const index of [0,2]){
    await page.locator('.view-mode-switch button').nth(index).click();
    for(const width of [1440,390]){
     await page.setViewportSize({width,height:1000});
     const controls=[nitrogen,...await ringScope.locator('[data-control-level="primary"] button').all()];
     assert.equal(controls.length,3);
     for(const [i,control] of controls.entries()){
      await control.scrollIntoViewIfNeeded();await control.press('Enter');
      const overlay=page.locator('.molecule-stage .reasoning-visual-overlay');await overlay.waitFor();
      const ids=await overlay.locator('[data-reasoning-atom]').evaluateAll(nodes=>nodes.map(n=>Number(n.getAttribute('data-reasoning-atom'))));
      assert.deepEqual(ids,[n,c3,c4][i]===undefined?[]:[[n,c3,c4][i]]);
      await overlay.waitFor({state:'hidden'});
     }
    }
    await page.setViewportSize({width:1440,height:1000});
   }
   const links=page.locator('.iupac-dock-systematic-name a.iupac-name-reference');
   const nLink=links.filter({hasText:/^N$/}).first();assert.ok(await nLink.count());
   const href=await nLink.getAttribute('href');await nLink.hover();await nLink.click();
   assert.ok(await page.locator(href).isVisible());
   const overlay=page.locator('.molecule-stage .reasoning-visual-overlay');await overlay.waitFor();
   assert.deepEqual(await overlay.locator('[data-reasoning-atom]').evaluateAll(nodes=>nodes.map(node=>Number(node.getAttribute('data-reasoning-atom')))),[n]);
   await overlay.waitFor({state:'hidden'});
  }
 }finally{await page.close();}
},{timeout:300000});

test('a written nested locant reveals its internal control and selects the mapped atom',async()=>{
 const smiles='CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F',name='N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine';
 const graph=moleculeFromSmiles(smiles).molecule,proof=reconcileSystematicName(graph,name);
 const ring=proof.components.find(c=>c.id==='phenoxy'),c4=ring.writtenLocants.find(w=>w.locant===4).atomId;
 const page=await browser.newPage();
 try{
  await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());if(u.origin===origin&&!u.pathname.startsWith('/api/'))return route.continue();
   let data={};if(u.hostname==='pubchem.ncbi.nlm.nih.gov'){
    if(u.pathname.includes('/cids/'))data={IdentifierList:{CID:[900341]}};
    if(u.pathname.includes('/property/'))data={PropertyTable:{Properties:[{CID:900341,IUPACName:name,IsomericSMILES:smiles,CanonicalSMILES:smiles,MolecularFormula:'C17H18F3NO'}]}};
   }return route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}});
  });
  await page.goto(origin+'/OrgoRush/es/',{waitUntil:'domcontentloaded',timeout:90000});
  await page.locator('[aria-controls="smiles-interop-panel"]').click();
  await page.locator('#smiles-text-input').fill(smiles);await page.locator('#smiles-interop-panel button[type=submit]').click();
  const toggle=page.locator('.reasoning-visibility-button');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  await page.locator('.reasoning-validated-name').waitFor();
  for(const language of ['es','en']){
   await page.getByRole('button',{name:language==='es'?'Español':'English',exact:true}).click();
   const link=page.locator('.iupac-dock-systematic-name a.iupac-name-reference').filter({hasText:/^4$/});
   await link.waitFor();const target=page.locator(await link.getAttribute('href'));
   const disclosure=target.locator('details[data-numbering-support]');
   assert.equal(await disclosure.evaluate(e=>e.open),false);
   await link.hover();await link.press('Enter');await disclosure.waitFor();
   await page.waitForFunction(()=>Boolean(document.querySelector('details[data-numbering-support][open]')));
   const overlay=page.locator('.molecule-stage .reasoning-visual-overlay');await overlay.waitFor();
   assert.deepEqual(await overlay.locator('[data-reasoning-atom]').evaluateAll(nodes=>nodes.map(node=>Number(node.getAttribute('data-reasoning-atom')))),[c4]);
   assert.equal(await disclosure.locator('button[aria-pressed="true"]').count(),1);
   await overlay.waitFor({state:'hidden'});
  }
 }finally{await page.close();}
},{timeout:180000});
