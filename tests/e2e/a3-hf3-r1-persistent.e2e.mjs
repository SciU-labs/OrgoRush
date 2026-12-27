import assert from 'node:assert/strict';
import {test} from 'node:test';
import {preview} from 'vite';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';

const cases=[['ester','CC(=O)OCC'],['morpholine','O1CCNCC1'],['caffeine','Cn1c(=O)c2c(ncn2C)n(C)c1=O'],['piperidine','CCN1CC(C)CCC1'],['amine','CCCN(C)CC'],['paracetamol','CC(=O)Nc1ccc(O)cc1'],['noradrenaline','Oc1c(O)cc(C(O)CNCCC)cc1'],['phenol','Oc1ccc(CCO)cc1']];
test('persistent molecule changes match independently loaded derivations', {timeout:600000}, async()=>{
 const server=await preview({configFile:'vite.pages.config.ts',preview:{host:'127.0.0.1',port:0}}), origin='http://127.0.0.1:'+server.httpServer.address().port;
 const browser=await chromium.launch({headless:true,...process.env.ORGORUSH_CHROMIUM_EXECUTABLE?{executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE}:{}});
 async function setup(){const page=await browser.newPage({viewport:{width:1440,height:1000}});await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));await page.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===origin&&!u.pathname.startsWith('/api/')?route.continue():route.fulfill({json:{},headers:{'access-control-allow-origin':'*'}})});await page.goto(origin+'/OrgoRush/es/');return page;}
 async function load(page,id,smiles){const toggle=page.locator('[aria-controls="smiles-interop-panel"]');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();await page.locator('#smiles-text-input').fill(smiles);await page.locator('#smiles-interop-panel button[type="submit"]').click();await page.waitForTimeout(2200);const visible=page.locator('.reasoning-visibility-button');if(await visible.getAttribute('aria-expanded')!=='true')await visible.click();const panel=page.locator('#iupac-reasoning-content');await panel.locator('li').first().waitFor();const steps=panel.locator('li[id^="iupac-reasoning-step-"]');const ids=await steps.evaluateAll(ns=>ns.map(n=>n.id));assert.equal(new Set(ids).size,ids.length,`${id}: duplicated anchors`);const text=await panel.innerText(),controls=await panel.locator('button.reasoning-name-fragment-control').evaluateAll(ns=>ns.map(n=>({label:n.getAttribute('aria-label'),semantic:n.getAttribute('data-name-fragment')})));const allEvidence=[text,...controls.map(control=>control.label??'')].join(' ');if(['paracetamol','noradrenaline','phenol','ester','morpholine'].includes(id))assert.doesNotMatch(allEvidence,/N-etil|N-metil/i,`${id}: unexpected nitrogen substituent`);if(id==='phenol')assert.doesNotMatch(allEvidence,/nitrógeno|nitrogen/i);const links=await page.locator('.iupac-dock-systematic-name a.iupac-name-reference').evaluateAll(ns=>ns.map(n=>({text:n.textContent,href:n.getAttribute('href'),label:n.getAttribute('aria-label'),semantic:n.getAttribute('data-reasoning-semantic-id')})));const decisions=await steps.evaluateAll(ns=>ns.map(n=>JSON.parse(n.getAttribute('data-pedagogical-decisions')??'[]')));return {name:await page.locator('.iupac-dock-systematic-name').innerText(),route:await panel.getAttribute('data-derivation-route'),support:await panel.getAttribute('data-pedagogical-support'),text,ids,decisions,controls,links};}
 try{
  const persistent=await setup(), baselines=new Map();
  for(const [id,smiles] of cases){const observed=await load(persistent,id,smiles);
   if(process.env.R1_EVIDENCE){await mkdir(process.env.R1_EVIDENCE,{recursive:true});await persistent.locator('#iupac-reasoning-content').screenshot({path:`${process.env.R1_EVIDENCE}/${id}.png`});await writeFile(`${process.env.R1_EVIDENCE}/${id}.json`,JSON.stringify({id,smiles,...observed},null,2));}
   const fresh=await setup();try{const expected=await load(fresh,id,smiles);baselines.set(id,expected);assert.deepEqual(observed,expected,`${id}: persistent session differs from independent load`)}finally{await fresh.close()}}
  const shuffled=[cases[4],cases[0],cases[6],cases[2],cases[7],cases[1],cases[5],cases[3]];
  const alternating=[cases[4],cases[7],cases[4],cases[0],cases[4],cases[7]];
  for(const sequence of [[...cases].reverse(),shuffled,alternating])
    for(const [id,smiles] of sequence)assert.deepEqual(await load(persistent,id,smiles),baselines.get(id),`${id}: sequence differs from independent load`);
  for(const [id,smiles] of cases){
   await load(persistent,id,smiles);
   for(const [language,label] of [['es','Español'],['en','English']]){
    await persistent.getByRole('button',{name:label,exact:true}).click();
    for(const view of [0,2])for(const width of [1440,390]){
     await persistent.setViewportSize({width,height:1000});await persistent.locator('.view-mode-switch button').nth(view).click();
     const links=persistent.locator('.iupac-dock-systematic-name a.iupac-name-reference');
     for(let i=0;i<await links.count();i++){
      const link=links.nth(i),href=await link.getAttribute('href'),labelText=await link.getAttribute('aria-label');
      assert.ok(href?.startsWith('#iupac-reasoning-step-'),`${id}/${language}: link destination`);
      assert.equal(await persistent.locator(href).count(),1,`${id}/${language}: unique destination`);
      const position=await persistent.locator('#iupac-reasoning-content li[id^="iupac-reasoning-step-"]').evaluateAll((ns,href)=>ns.findIndex(n=>'#'+n.id===href)+1,href);
      assert.match(labelText,new RegExp(`(?:paso|step) ${position}(?:\\D|$)`,'i'),`${id}/${language}: spoken position`);
      await link.focus();await link.press('Enter');
     }
    }
   }
   await persistent.setViewportSize({width:1440,height:1000});await persistent.getByRole('button',{name:'Español',exact:true}).click();await persistent.locator('.view-mode-switch button').nth(0).click();
  }
  await persistent.close();
 }finally{await browser.close();await new Promise(resolve=>server.httpServer.close(resolve))}
});
