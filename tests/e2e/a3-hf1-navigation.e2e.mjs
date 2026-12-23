import assert from 'node:assert/strict';
import {before, after, test} from 'node:test';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {mkdir, writeFile} from 'node:fs/promises';
import {moleculeFromSmiles} from '../../app/openchemlib-adapter.ts';
import {reconcileSystematicName, presentValidatedSystematicName} from '../../app/validated-name-derivation.ts';
import {deriveStructuralComponents} from '../../app/structural-derivation.ts';
import {buildValidatedPriorityReasoning} from '../../app/reasoning-derivation-adapter.ts';

const smiles='Oc1c(O)cc([C@@H](O)CNCCC)cc1';
const name='4-[(1R)-1-hydroxy-2-(propylamino)ethyl]benzene-1,2-diol';
let server,browser,origin;
before(async()=>{
  server=await createServer({configFile:'vite.pages.config.ts',server:{host:'127.0.0.1',port:0}});
  await server.listen(); origin='http://127.0.0.1:'+server.httpServer.address().port;
  browser=await chromium.launch({headless:true,...process.env.ORGORUSH_CHROMIUM_EXECUTABLE?{executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE}:{}});
});
after(async()=>{await browser?.close();await server?.close();});

test('MHG-006: nested descriptor navigates to its stereo decision and exact centre',async()=>{
  const graph=moleculeFromSmiles(smiles).molecule;
  const derivation=reconcileSystematicName(graph,name);
  assert.equal(derivation?.status,'FULL');
  const center=graph.atoms.find(a=>a.tetrahedralParity);
  assert.equal(center?.tetrahedralParity,'R');
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  try {
    await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      if(u.origin===origin&&!u.pathname.startsWith('/api/'))return route.continue();
      let data={};
      if(u.hostname==='pubchem.ncbi.nlm.nih.gov'){
        if(u.pathname.includes('/cids/'))data={IdentifierList:{CID:[900341]}};
        if(u.pathname.includes('/property/'))data={PropertyTable:{Properties:[{CID:900341,IUPACName:name,IsomericSMILES:smiles,CanonicalSMILES:smiles,MolecularFormula:'C11H17NO3'}]}};
      }
      return route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}});
    });
    await page.goto(origin+'/OrgoRush/es/',{waitUntil:'domcontentloaded',timeout:90000});
    await page.locator('[aria-controls="smiles-interop-panel"]').click();
    await page.locator('#smiles-text-input').fill(smiles);
    await page.locator('#smiles-interop-panel button[type=submit]').click();
    const panel=page.locator('#iupac-reasoning-content'),toggle=page.locator('.reasoning-visibility-button');
    if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
    await panel.locator('.reasoning-validated-name').waitFor({timeout:90000});
    for(const language of ['es','en']){
      await page.setViewportSize({width:1440,height:1000});
      await page.getByRole('button',{name:language==='es'?'Español':'English',exact:true}).click();
      const model=buildValidatedPriorityReasoning({graph,derivation,structuralEvidence:deriveStructuralComponents(graph,name),language,profile:'blue-book-2013',activeName:presentValidatedSystematicName(derivation,language).name});
      for(const view of [0,2]) for(const width of [1440,390]){
        await page.setViewportSize({width,height:1000});
        await page.locator('.view-mode-switch button').nth(view).click();
        const links=page.locator('.iupac-dock-systematic-name a.iupac-name-reference');
        try { await links.first().waitFor({timeout:15000}); } catch(error) {
          const observed=await page.locator('.iupac-dock-systematic-name').allTextContents();
          const state=await panel.innerText();
          if(process.env.A3_HF1_DIAGNOSTICS) {
            await mkdir(process.env.A3_HF1_DIAGNOSTICS,{recursive:true});
            await page.screenshot({path:process.env.A3_HF1_DIAGNOSTICS+'/no-links.png',fullPage:true});
          }
          throw Error(JSON.stringify({language,view,width,observed,state:state.slice(0,4500)})+' '+error.message);
        }
        const entries=await links.evaluateAll(ns=>ns.map(n=>({text:n.textContent,id:n.getAttribute('data-reasoning-semantic-id'),href:n.getAttribute('href')})));
        const link=entries.find(e=>e.text?.includes('1R'));
        const step=model.steps.find(s=>s.semanticRole==='stereo'||s.title===(language==='es'?'Estereoquímica':'Stereochemistry'));
        if(process.env.A3_HF1_DIAGNOSTICS){
          const dir=process.env.A3_HF1_DIAGNOSTICS; await mkdir(dir,{recursive:true});
          await writeFile(dir+'/'+language+'-'+view+'-'+width+'.json',JSON.stringify({entries,stereoStep:step?.number,center:center?.id},null,2));
          await panel.screenshot({path:dir+'/'+language+'-'+view+'-'+width+'.png',timeout:90000});
        }
        assert.ok(link,'independent written 1R link');
        assert.match(link.id??'',/^stereo(?:-|:)/);
        assert.equal(link.href,'#iupac-reasoning-step-'+step?.number);
        const target=links.nth(entries.indexOf(link));
        await target.hover();
        const criterion=page.locator(link.href);
        await page.waitForFunction(id=>document.querySelector(id)?.classList.contains('reasoning-step-target'),link.href,{timeout:15000});
        await target.click();
        await target.focus();await target.press('Enter');
        await page.waitForFunction(id=>{
          const ids=[...document.querySelectorAll('.molecule-stage [data-reasoning-atom]')].map(n=>Number(n.getAttribute('data-reasoning-atom')));
          return [...new Set(ids)].length===1&&ids.includes(id);
        },center.id,{timeout:15000});
        if(process.env.A3_HF1_EVIDENCE&&language==='es'&&view===0&&width===1440){
          const dir=process.env.A3_HF1_EVIDENCE;await mkdir(dir,{recursive:true});
          const steps=panel.locator('li[id^="iupac-reasoning-step-"]');
          for(let i=0;i<await steps.count();i++)await steps.nth(i).screenshot({path:dir+'/after-step-'+(i+1)+'.png',timeout:90000});
          await page.locator('.molecule-stage').screenshot({path:dir+'/after-stereo-selection.png',timeout:90000});
          await page.locator('.iupac-dock-systematic-name').screenshot({path:dir+'/after-name-navigation.png',timeout:90000});
        }
      }
    }
  } finally {await page.close();}
},{timeout:600000});
