import assert from 'node:assert/strict';
import {test} from 'node:test';
import {preview} from 'vite';
import {chromium} from 'playwright';

test('a delayed name resolution cannot replace a subsequently imported molecule', {timeout:120000}, async()=>{
  const server=await preview({configFile:'vite.pages.config.ts',preview:{host:'127.0.0.1',port:0}});
  const origin='http://127.0.0.1:'+server.httpServer.address().port;
  const browser=await chromium.launch({headless:true,...process.env.ORGORUSH_CHROMIUM_EXECUTABLE?{executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE}:{}});
  const page=await browser.newPage();
  let release, signal;
  const held=new Promise(resolve=>release=resolve), requested=new Promise(resolve=>signal=resolve);
  try {
    await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.hostname==='www.ebi.ac.uk'){
        signal(); await held;
        return route.fulfill({json:{status:'SUCCESS',smiles:'CCCN(C)CC'},headers:{'access-control-allow-origin':'*'}});
      }
      if(url.origin===origin&&!url.pathname.startsWith('/api/'))return route.continue();
      return route.fulfill({json:{},headers:{'access-control-allow-origin':'*'}});
    });
    await page.goto(origin+'/OrgoRush/es/');
    await page.locator('[aria-controls="iupac-name-builder"]').click();
    await page.locator('#iupac-name-input').fill('N-ethyl-N-methylpropan-1-amine');
    await page.locator('#iupac-name-builder button[type="submit"]').click();
    await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('OPSIN request not observed')),25000))]);
    await page.locator('[aria-controls="smiles-interop-panel"]').click();
    await page.locator('#smiles-text-input').fill('Oc1ccc(CCO)cc1');
    await page.locator('#smiles-interop-panel button[type="submit"]').click();
    await page.waitForTimeout(2000);
    await page.locator('.iupac-dock-expand').click();
    await page.getByRole('button',{name:/IUPAC 1979 \(Legacy\)/}).first().click();
    await page.getByRole('button',{name:'English',exact:true}).click();
    await page.waitForFunction(()=>/1979/.test(document.querySelector('.iupac-dock-systematic-label')?.textContent??''));
    const graph=async()=>await page.locator('.molecule-stage [data-atom-id]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.atomId,n.dataset.atomElement]).sort());
    const expected=await graph(); assert.ok(expected.length>0); assert.ok(!expected.some(([,element])=>element==='N'));
    release(); await page.waitForTimeout(6000);
    assert.deepEqual(await graph(),expected,'the later import retains its molecular graph');
    assert.doesNotMatch(await page.locator('#iupac-reasoning-content').textContent(),/N-etil|N-metil|N-ethyl|N-methyl/);
    assert.match(await page.locator('.iupac-dock-systematic-label').innerText(),/1979/);
  } finally { release?.(); await browser.close(); await new Promise(resolve=>server.httpServer.close(resolve)); }
});

test('older name response cannot override a newer resolved name', {timeout:120000}, async()=>{
 const server=await preview({configFile:'vite.pages.config.ts',preview:{host:'127.0.0.1',port:0}}),origin='http://127.0.0.1:'+server.httpServer.address().port;
 const browser=await chromium.launch({headless:true,...process.env.ORGORUSH_CHROMIUM_EXECUTABLE?{executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE}:{}}),page=await browser.newPage();
 let release, signal, requests=0; const held=new Promise(resolve=>release=resolve),first=new Promise(resolve=>signal=resolve);
 try{
  await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
  await page.route('**/*',async route=>{const u=new URL(route.request().url());if(u.hostname==='www.ebi.ac.uk'){requests++;if(requests===1){signal();await held;return route.fulfill({json:{status:'SUCCESS',smiles:'CCCN(C)CC'},headers:{'access-control-allow-origin':'*'}})}return route.fulfill({json:{status:'SUCCESS',smiles:'CC(=O)NC'},headers:{'access-control-allow-origin':'*'}})}if(u.origin===origin&&!u.pathname.startsWith('/api/'))return route.continue();return route.fulfill({json:{},headers:{'access-control-allow-origin':'*'}})});
  await page.goto(origin+'/OrgoRush/es/');await page.locator('[aria-controls="iupac-name-builder"]').click();await page.locator('#iupac-name-input').fill('N-ethyl-N-methylpropan-1-amine');await page.locator('#iupac-name-builder button[type="submit"]').click();await Promise.race([first,new Promise((_,reject)=>setTimeout(()=>reject(Error('first request not observed')),25000))]);
  await page.locator('[aria-controls="smiles-interop-panel"]').click();await page.locator('#smiles-text-input').fill('Oc1ccc(CCO)cc1');await page.locator('#smiles-interop-panel button[type="submit"]').click();
  const nameToggle=page.locator('[aria-controls="iupac-name-builder"]');if(await nameToggle.getAttribute('aria-expanded')!=='true')await nameToggle.click();await page.locator('#iupac-name-input').fill('N-methylacetamide');await page.locator('#iupac-name-builder button[type="submit"]').click();await page.locator('#iupac-name-input').waitFor({state:'hidden',timeout:30000});
  const graph=()=>page.locator('.molecule-stage [data-atom-id]').evaluateAll(ns=>ns.map(n=>[n.dataset.atomId,n.dataset.atomElement]).sort());const expected=await graph();assert.ok(expected.some(([,element])=>element==='N'));release();await page.waitForTimeout(6000);assert.deepEqual(await graph(),expected);assert.doesNotMatch(await page.locator('.iupac-dock-systematic-name').innerText(),/N-etil/i);
 }finally{release?.();await browser.close();await new Promise(resolve=>server.httpServer.close(resolve))}
});
