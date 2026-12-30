import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { preview } from 'vite';
import { chromium } from 'playwright';
import { moleculeFromSmiles } from '../../app/openchemlib-adapter.ts';

let server,browser,origin;
before(async()=>{
  server=await preview({configFile:'vite.pages.config.ts',preview:{host:'127.0.0.1',port:0}});
  origin=`http://127.0.0.1:${server.httpServer.address().port}`;
  browser=await chromium.launch({headless:true,...process.env.ORGORUSH_CHROMIUM_EXECUTABLE
    ?{executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE}:{}});
},{timeout:120000});
after(async()=>{await browser?.close();if(server)await new Promise(resolve=>server.httpServer.close(resolve));});

test('ester identity and optional evidence stay scoped across same-page imports',{timeout:240000},async()=>{
  const page=await browser.newPage();
  await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    return url.origin===origin&&!url.pathname.startsWith('/api/')?route.continue():route.fulfill({json:{}});
  });
  try{
    await page.goto(origin+'/OrgoRush/es/',{waitUntil:'domcontentloaded'});
    await page.locator('[aria-controls="smiles-interop-panel"]').click();
    for(const [smiles,expected,aromaticRings] of [
      ['O=C(Oc1ccccc1)c1ccccc1','benzoato de fenilo',2],
      ['CCCCCCOC(=O)c1ccccc1','benzoato de hexilo',1],
      ['O=C(OC1CCCCC1)c1ccccc1','Nombre IUPAC local no disponible',1],
      ['CC(=O)OC(C)C','etanoato de 1-metiletilo',0],
      ['CC(=O)OC1CCCCC1','Nombre IUPAC local no disponible',0],
      ['CC(=O)OC=C','etanoato de etenilo',0],
      ['O=C(OCc1ccccc1)c1ccccc1','Nombre IUPAC local no disponible',2],
      ['C1=CC=CC=C1OC(=O)c1ccccc1','benzoato de fenilo',2],
      ['CC(=O)Oc1ccccc1','Nombre IUPAC local no disponible',1],
      ['CC(=O)OCC','etanoato de etilo',0],
      ['CCN=C','Nombre IUPAC local no disponible',0],
      ['CC(=O)Cl','Nombre IUPAC local no disponible',0],
      ['CC(=O)OO','Nombre IUPAC local no disponible',0],
      ['COCCc1ccc(OCC(O)CNC(C)C)cc1','Nombre IUPAC local no disponible',1],
      ['O=C(Oc1ccccc1)c1ccccc1','benzoato de fenilo',2],
      ['CCOC(=O)c1ccccc1','benzoato de etilo',1],
      ['CCC(=O)OC','propanoato de metilo',0],
      ['CCCC(=O)OCCC','butanoato de propilo',0],
      ['O=C(Oc1ccccc1)c1ccccc1','benzoato de fenilo',2],
    ]){
      const graph=moleculeFromSmiles(smiles).molecule;
      assert.equal((graph.rings??[]).filter(r=>r.kind==='aromatic').length,aromaticRings);
      await page.locator('#smiles-text-input').fill(smiles);
      await page.locator('#smiles-interop-panel button[type="submit"]').click();
      await page.waitForFunction(()=>{
        const name=document.querySelector('.iupac-dock-systematic-name')?.textContent?.trim();
        return name&&!name.startsWith('Calculando')&&document.querySelector('#iupac-reasoning-content')?.dataset.reasoningContextReady==='true';
      },null,{timeout:30000});
      const panel=page.locator('#iupac-reasoning-content');
      const name=await page.locator('.iupac-dock-systematic-name').innerText();
      assert.equal(name.trim(),expected==='Nombre IUPAC local no disponible'
        ? expected+' para esta estructura':expected,smiles);
      if(expected==='Nombre IUPAC local no disponible'){
        assert.notEqual(await panel.getAttribute('data-pedagogical-support'),'FULL',smiles);
      }
      assert.doesNotMatch(await panel.innerText(),/oxígeno éter.*éster|hidroxilos fenólicos y alcohólicos/i);
      if(smiles==='O=C(Oc1ccccc1)c1ccccc1'){
        assert.doesNotMatch(name,/hexilo/i);
        assert.equal(await panel.getAttribute('data-pedagogical-support'),'PARTIAL');
      }
      if(smiles==='CC(=O)Oc1ccccc1'){
        await panel.locator('[data-chemical-justification]').first().evaluate(node=>{node.open=true;});
        assert.doesNotMatch(await panel.innerText(),/grupo fenoxi|rama de éter arílico|oxígeno éter/i);
      }
      if(smiles==='CC(=O)OCC'){
        const primary=panel.locator('[data-name-construction] li');
        assert.equal(await primary.count(),4);
        const advanced=panel.locator('[data-structural-evidence]');
        assert.ok(await advanced.count());
        assert.doesNotMatch(await advanced.innerText(),/^5\b|^6\b/m);
        const button=advanced.locator('.reasoning-step-number').first();
        if(await button.count())assert.match(await button.getAttribute('aria-label'),/Evidencia estructural/);
      }
    }
    await page.getByRole('button',{name:'English',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('.iupac-dock-systematic-name')?.textContent?.trim()==='phenyl benzoate');
    assert.equal((await page.locator('.iupac-dock-systematic-name').innerText()).trim(),'phenyl benzoate');
    await page.getByRole('button',{name:'Español',exact:true}).click();
    await page.waitForFunction(()=>/benzoato de fenilo/i.test(document.querySelector('.iupac-dock-systematic-name')?.textContent??''));
  }finally{await page.close();}
});
