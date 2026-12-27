import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {moleculeFromSmiles} from '../../app/openchemlib-adapter.ts';
let server,browser,base;
before(async()=>{
  server=await createServer({configFile:'vite.pages.config.ts',server:{host:'127.0.0.1',port:0}});
  await server.listen();base=`http://127.0.0.1:${server.httpServer.address().port}/OrgoRush/es/`;
  browser=await chromium.launch({headless:true,...(process.env.ORGORUSH_CHROMIUM_EXECUTABLE?{executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE}:{})});
},{timeout:45000});
after(async()=>{await browser?.close();await server?.close()});
async function open(smiles){
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
  await page.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===new URL(base).origin&&!u.pathname.startsWith('/api/')?route.continue():route.fulfill({status:200,json:{},headers:{'access-control-allow-origin':'*'}})});
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:90000});
  await page.locator('[aria-controls="smiles-interop-panel"]').click();
  await page.locator('#smiles-text-input').fill(smiles);
  await page.locator('#smiles-interop-panel button[type="submit"]').click();
  await page.locator('[aria-controls="smiles-interop-panel"]').click();
  const panel=page.locator('#iupac-reasoning-content');await panel.waitFor({state:'visible',timeout:30000});
  const help=page.locator('.reasoning-visibility-button');
  if(await help.getAttribute('aria-expanded')!=='true')await help.click();
  assert.equal(await help.getAttribute('aria-expanded'),'true',smiles+': nomenclature help is open');
  await panel.locator('li[id^="iupac-reasoning-step-"]').first().waitFor();
  // The lookup is debounced, so networkidle alone may occur before it starts.
  // Wait for the current molecule's context and for actual visual interaction.
  await page.waitForFunction(() => {
    const node=document.querySelector('#iupac-reasoning-content');
    return node?.getAttribute('data-reasoning-context-ready')==='true'
      && node.getAttribute('data-reasoning-visual-ready')==='true';
  });
  await page.waitForLoadState('networkidle');
  return {page,panel};
}

test('parent comparisons avoid trivial paths and keep informative alternatives in Why',async()=>{
  for(const [smiles,rule] of [['CCO',null],['CC(C)CC(O)C','P-44.3.2'],['OCC1CC(O)C(O)CC1','P-44.1.1']]) {
    const {page,panel}=await open(smiles);
    try {
      assert.equal(await panel.locator('[data-parent-comparison], [data-parent-candidate], [data-parent-evidence]').count(),0);
      const text=await panel.innerText();assert.doesNotMatch(text,/1 átomos|1 grupos|otras comparaciones no mostradas/i);
      if(!rule) {assert.doesNotMatch(text,/alternativas mostradas|caminos carbonados/i);continue;}
      const why=panel.locator('details[data-reasoning-rationale]').filter({hasText:rule}).first();
      await why.evaluate(node=>{for(let parent=node.parentElement;parent;parent=parent.parentElement)if(parent instanceof HTMLDetailsElement)parent.open=true;});
      await why.locator('summary').click();assert.match(await why.innerText(),new RegExp(rule.replaceAll('.','\\.')));
      if(rule==='P-44.1.1') {
        const parentStage=why.locator('xpath=ancestor::li[1]');
        const chemical=parentStage.locator('details[data-chemical-justification]').first();
        if(await chemical.count() && !await chemical.evaluate(node=>node.open))await chemical.locator('summary').click();
        const alternative=parentStage.locator('[data-parent-alternative]').first();await alternative.waitFor({state:'visible'});
        assert.match(await alternative.innerText(),/cadena candidata.*admisibilidad no verificada/i);
        assert.ok(await alternative.isEnabled(),smiles+': alternative control is enabled');
        assert.equal(await alternative.getAttribute('aria-pressed'),'false',smiles+': alternative starts inactive');
        assert.equal(await panel.getAttribute('data-reasoning-visual-ready'),'true',smiles+': visual interaction is ready');
        assert.equal(await panel.getAttribute('data-reasoning-context-ready'),'true',smiles+': molecular context is ready');
        const graphAtoms=await page.locator('.molecule-stage [data-atom-id]').evaluateAll(nodes=>nodes.map(node=>Number(node.dataset.atomId)));
        const parentStep=(await why.locator('xpath=ancestor::li[1]').getAttribute('id')).split('-').at(-1);
        const selected=await captureStepRegion(page,alternative);
        assert.ok(selected.atoms.length,'the compared chain highlights structural evidence');
        assert.equal(selected.step,parentStep,smiles+': highlight belongs to the parent stage');
        assert.ok(selected.atoms.every(id=>graphAtoms.includes(id)),smiles+': highlighted atoms belong to the current graph');
      }
    } finally {await page.close()}
  }
},{timeout:180000});

// Register the observation before the click: a selection lasts only two seconds.
async function captureStepRegion(page, button) {
  const [handle] = await Promise.all([
    page.waitForFunction(() => {
      const overlay = document.querySelector('.reasoning-visual-overlay');
      if (!overlay) return null;
      const atoms = [...overlay.querySelectorAll('[data-reasoning-atom]')].map(node => Number(node.dataset.reasoningAtom));
      if (!atoms.length) return null;
      return { step: overlay.dataset.reasoningStep, atoms: atoms.sort((a,b)=>a-b),
        bonds: [...overlay.querySelectorAll('[data-reasoning-bond]')].map(node => node.dataset.reasoningBond) };
    }),
    button.click(),
  ]);
  try { return await handle.jsonValue(); } finally { await handle.dispose(); }
}
const edgeKey = (a,b) => [Number(a),Number(b)].sort((x,y)=>x-y).join(':');
for (const [name,smiles,aromatic] of [
  ['benceno','c1ccccc1',true], ['ciclohexano','C1CCCCC1',false], ['ciclopentano','C1CCCC1',false],
]) test(name+' has consecutive visible steps, correct aromaticity and a graph-backed step control',async()=>{
  const parsed=moleculeFromSmiles(smiles);assert.ok(parsed.ok,name);
  const expectedAtoms=parsed.molecule.atoms.map(atom=>atom.id).sort((a,b)=>a-b);
  const expectedBonds=parsed.molecule.bonds.map(([a,b])=>edgeKey(a,b)).sort();
  const {page,panel}=await open(smiles);
  try {
    // The import, editor and reasoning panel must all refer to the same graph
    // before activating a transient control. Await pending lookups as well.
    await page.waitForLoadState('networkidle');
    const stage=page.locator('.molecule-stage');
    await stage.waitFor({state:'visible'});
    await page.waitForFunction(expected=>{
      const stage=document.querySelector('.molecule-stage');
      if(!stage || stage.dataset.graphCycleRank!=='1')return false;
      const ids=[...new Set([...stage.querySelectorAll('[data-atom-id]')].map(n=>Number(n.dataset.atomId)))].sort((a,b)=>a-b);
      return JSON.stringify(ids)===JSON.stringify(expected);
    },expectedAtoms);
    const graph=await stage.evaluate(node=>({
      atoms:[...new Set([...node.querySelectorAll('[data-atom-id]')].map(n=>Number(n.dataset.atomId)))].sort((a,b)=>a-b),
      bonds:[...node.querySelectorAll('[data-bond-a][data-bond-b]')].map(n=>[Number(n.dataset.bondA),Number(n.dataset.bondB)].sort((a,b)=>a-b).join(':')).sort(),
    }));
    assert.deepEqual(graph.atoms,expectedAtoms,name+': imported atoms');
    assert.deepEqual(graph.bonds,expectedBonds,name+': imported bonds');
    const steps=panel.locator('li[id^="iupac-reasoning-step-"]');
    const visible=await steps.evaluateAll(nodes=>nodes.map(n=>n.querySelector('.reasoning-step-number')?.textContent?.trim()??n.querySelector(':scope > span')?.textContent?.trim()));
    assert.deepEqual(visible,visible.map((_,i)=>String(i+1)),name+': visible step numbers');
    const text=await panel.innerText();
    if(aromatic)assert.match(text,/aromát|bencen/i,name);else assert.doesNotMatch(text,/anillo aromático|aromatic ring/i,name);
    const first=steps.first(), stepId=(await first.getAttribute('id')).split('-').at(-1);
    const number=first.locator('.reasoning-step-number, button.reasoning-name-fragment-control').first();
    assert.equal(await number.count(),1,name+': first step has a visual control');
    assert.ok(await number.isVisible(),name+': control is visible');
    assert.ok(await number.isEnabled(),name+': control is enabled');
    assert.equal(await number.getAttribute('aria-pressed'),'false',name+': control starts inactive');
    const result=await captureStepRegion(page,number);
    assert.equal(result.step,stepId,name+': overlay targets the selected step');
    assert.deepEqual(result.atoms,expectedAtoms,name+': selected ring atoms');
    assert.deepEqual(result.bonds.map(value=>edgeKey(...value.split(':'))).sort(),expectedBonds,name+': selected ring bonds');
  } finally { await page.close(); }
},{timeout:120000});
