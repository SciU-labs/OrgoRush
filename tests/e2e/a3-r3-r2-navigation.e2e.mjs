import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {moleculeFromSmiles} from '../../app/openchemlib-adapter.ts';
import {reconcileSystematicName,presentValidatedSystematicName} from '../../app/validated-name-derivation.ts';
import {deriveStructuralComponents} from '../../app/structural-derivation.ts';
import {buildValidatedPriorityReasoning} from '../../app/reasoning-derivation-adapter.ts';
import {reasoningFragmentId} from '../../app/reasoning-visual-targets.ts';
import {cases} from '../a3-r3-r2-fixtures.mjs';
let server,browser,origin;
before(async()=>{
 server=await createServer({configFile:'vite.pages.config.ts',server:{host:'127.0.0.1',port:0}});
 await server.listen();origin='http://127.0.0.1:'+server.httpServer.address().port;
 browser=await chromium.launch({headless:true,...process.env.ORGORUSH_CHROMIUM_EXECUTABLE?{executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE}:{}});
});
after(async()=>{await browser?.close();await server?.close();});
test('SCD-005: name links navigate and select exact graph targets after presentation in both languages and views',async()=>{
 const f=cases.find(c=>c.id==='fluoxetine'),graph=moleculeFromSmiles(f.smiles).molecule;
 const derivation=reconcileSystematicName(graph,f.name),structuralEvidence=deriveStructuralComponents(graph,f.name);
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 try {
  await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());if(u.origin===origin&&!u.pathname.startsWith('/api/'))return route.continue();
   let data={};if(u.hostname==='pubchem.ncbi.nlm.nih.gov'){
    if(u.pathname.includes('/cids/'))data={IdentifierList:{CID:[900341]}};
    if(u.pathname.includes('/property/'))data={PropertyTable:{Properties:[{CID:900341,IUPACName:f.name,IsomericSMILES:f.smiles,CanonicalSMILES:f.smiles,MolecularFormula:f.formula}]}};
   }return route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}});
  });
  await page.goto(origin+'/OrgoRush/es/',{waitUntil:'domcontentloaded',timeout:90000});
  await page.locator('[aria-controls="smiles-interop-panel"]').click();
  await page.locator('#smiles-text-input').fill(f.smiles);await page.locator('#smiles-interop-panel button[type=submit]').click();
  const panel=page.locator('#iupac-reasoning-content'),toggle=page.locator('.reasoning-visibility-button');
  if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  await panel.locator('.reasoning-validated-name').waitFor();
  for(const language of ['es','en']){
   await page.getByRole('button',{name:language==='es'?'Español':'English',exact:true}).click();
   const model=buildValidatedPriorityReasoning({graph,derivation,structuralEvidence,language,profile:'blue-book-2013',activeName:presentValidatedSystematicName(derivation,language).name});
   for(const view of [0,2]){
    await page.locator('.view-mode-switch button').nth(view).click();
    const links=page.locator('.iupac-dock-systematic-name a.iupac-name-reference');
    await links.first().waitFor();
    const candidates=await links.evaluateAll(nodes=>nodes.map(n=>({id:n.getAttribute('data-reasoning-semantic-id'),href:n.getAttribute('href'),text:n.textContent})));
    const selected=candidates.filter(c=>c.id&&c.href).slice(0,5);
    assert.ok(selected.length>=3);
    for(const c of selected){
     const step=model.steps.find(s=>'#iupac-reasoning-step-'+s.number===c.href);
     const part=step?.fragments&&[step.fragments,...step.fragments.additionalFragments??[]].find(p=>p.semanticId===c.id);
     assert.ok(step,c.href);
     const target=part?step.fragmentTargets[reasoningFragmentId(step.number,part)]:undefined;
     const link=links.nth(candidates.indexOf(c));await link.hover();await link.focus();await link.press('Enter');
     await page.locator(c.href).waitFor();
     if(target?.atomIds.length){
      await page.waitForFunction(expected=>{
       const ids=[...document.querySelectorAll('.molecule-stage [data-reasoning-atom]')].map(n=>Number(n.getAttribute('data-reasoning-atom')));
       return JSON.stringify([...new Set(ids)].sort((a,b)=>a-b))===JSON.stringify([...new Set(expected)].sort((a,b)=>a-b));
      },target.atomIds,{timeout:15000}).catch(error=>{throw Error(language+' view '+view+' '+c.text+' '+c.id+': '+error.message);});
      if(part.controlPresentation?.level!=='primary'){
       const button=page.locator(c.href).locator('button[data-name-fragment]').filter({hasText:part.text}).first();
       if(await button.count())assert.ok(await button.isVisible(),'secondary control is revealed');
      }
     }
    }
   }
  }
 }finally{await page.close();}
},{timeout:600000});
