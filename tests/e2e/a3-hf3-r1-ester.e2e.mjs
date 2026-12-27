import assert from 'node:assert/strict';import {test} from 'node:test';import {preview} from 'vite';import {chromium} from 'playwright';import {moleculeFromSmiles} from '../../app/openchemlib-adapter.ts';
test('retained acetate name exposes verified ester regions and carbonyl numbering', {timeout:120000}, async()=>{
 const server=await preview({configFile:'vite.pages.config.ts',preview:{host:'127.0.0.1',port:0}}),origin='http://127.0.0.1:'+server.httpServer.address().port;
 const browser=await chromium.launch({headless:true,...process.env.ORGORUSH_CHROMIUM_EXECUTABLE?{executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE}:{}}),page=await browser.newPage();
 try{await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===origin&&!u.pathname.startsWith('/api/'))return route.continue();if(u.hostname==='www.ebi.ac.uk')return route.fulfill({json:{status:'SUCCESS',smiles:'CC(=O)OCC'},headers:{'access-control-allow-origin':'*'}});let data={};if(u.pathname==='/api/name-to-structure')data={source:'PubChem',originalName:'ethyl acetate',interpretedName:'ethyl acetate',iupacName:'ethyl acetate',smiles:'CC(=O)OCC',cid:8857,molecularFormula:'C4H8O2',warnings:[]};if(u.hostname==='pubchem.ncbi.nlm.nih.gov'){if(u.pathname.includes('/cids/'))data={IdentifierList:{CID:[8857]}};if(u.pathname.includes('/property/'))data={PropertyTable:{Properties:[{CID:8857,IUPACName:'ethyl acetate',IsomericSMILES:'CC(=O)OCC',CanonicalSMILES:'CC(=O)OCC',MolecularFormula:'C4H8O2'}]}}}return route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}})});await page.goto(origin+'/OrgoRush/es/');await page.locator('[aria-controls="iupac-name-builder"]').click();await page.locator('#iupac-name-input').fill('ethyl acetate');await page.locator('#iupac-name-builder button[type="submit"]').click();await page.locator('#iupac-name-input').waitFor({state:'hidden',timeout:60000});await page.waitForFunction(()=>/acetato/i.test(document.querySelector('.iupac-dock-systematic-name')?.textContent??''),null,{timeout:15000});const toggle=page.locator('.reasoning-visibility-button');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();const panel=page.locator('#iupac-reasoning-content');await panel.locator('li').first().waitFor();assert.match(await page.locator('.iupac-dock-systematic-name').innerText(),/acetato/i);
 await panel.locator('details[data-chemical-justification]').evaluateAll(nodes=>nodes.forEach(node=>{node.open=true}));
 for(const label of ['Oxígeno carbonílico','Oxígeno de enlace del éster'])assert.equal(await panel.getByRole('button',{name:new RegExp('^'+label)}).count(),1,label);
 const graph=moleculeFromSmiles('CC(=O)OCC').molecule, oxy=graph.atoms.filter(a=>a.element==='O');
 const oxo=oxy.find(a=>graph.bonds.some(([x,y,order])=>(x===a.id||y===a.id)&&order===2));
 const linking=oxy.find(a=>a.id!==oxo.id),carbonyl=graph.bonds.find(([x,y,order])=>order===2&&(x===oxo.id||y===oxo.id)).find(id=>id!==oxo.id);
 const neighbors=id=>graph.bonds.flatMap(([a,b])=>a===id?[b]:b===id?[a]:[]);
 const methyl=neighbors(carbonyl).find(id=>graph.atoms.find(a=>a.id===id)?.element==='C');
 const organic=neighbors(linking.id).find(id=>id!==carbonyl),terminal=neighbors(organic).find(id=>id!==linking.id);
 for(const [label,expected] of [['Oxígeno carbonílico',[oxo.id]],['Oxígeno de enlace del éster',[linking.id]],['acetato',[carbonyl,methyl,oxo.id]],['de etilo',[organic,terminal]]]){
  const control=label.startsWith('Oxígeno')?panel.getByRole('button',{name:new RegExp('^'+label)})
   :page.locator('.iupac-dock-systematic-name').getByRole('link',{name:new RegExp('^'+label+':')});
  assert.equal(await control.count(),1,label);
  await control.click();
  await page.waitForFunction(ids=>ids.every(id=>document.querySelector('.molecule-stage [data-reasoning-atom="'+id+'"]')),expected);
  const selected=await page.locator('.molecule-stage [data-reasoning-atom]').evaluateAll(ns=>ns.map(n=>Number(n.dataset.reasoningAtom)).sort((a,b)=>a-b));
  assert.deepEqual(selected,[...expected].sort((a,b)=>a-b),label);
 }
 const text=await panel.innerText();assert.match(text,/origen de la numeración en C1/);assert.doesNotMatch(text,/frente a C2|sufijo «oato»/);
 }finally{await browser.close();await new Promise(resolve=>server.httpServer.close(resolve))}
});
