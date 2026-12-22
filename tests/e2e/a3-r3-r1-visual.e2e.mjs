import assert from 'node:assert/strict';import {before,after,test} from 'node:test';import {mkdir,writeFile} from 'node:fs/promises';import {createServer} from 'vite';import {chromium} from 'playwright';
import {TESTOSTERONE_REFERENCE_SMILES} from '../../app/testosterone-stereo-structure.ts';import {TESTOSTERONE_NAMES} from '../../app/testosterone-stereo-grammar.ts';
import {moleculeFromSmiles} from '../../app/openchemlib-adapter.ts';import {reconcileSystematicName,presentValidatedSystematicName} from '../../app/validated-name-derivation.ts';
const cases=[
  {
    "id": "amide",
    "smiles": "CC(=O)Nc1cc(O)c(C)cc1",
    "name": "N-(3-hydroxy-4-methylphenyl)acetamide",
    "formula": "C9H11NO2",
    "metricsOnly": false,
    "requireFull": true
  },
  {
    "id": "naphthol",
    "smiles": "Oc1ccc2ccccc2c1",
    "name": "naphthalen-2-ol",
    "formula": "C10H8O",
    "metricsOnly": false,
    "requireFull": true
  },
  {
    "id": "fluoxetine",
    "smiles": "CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F",
    "name": "N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine",
    "formula": "C17H18F3NO",
    "metricsOnly": false,
    "requireFull": true
  },
  {
    "id": "aspirin",
    "smiles": "CC(=O)Oc1ccccc1C(=O)O",
    "name": "2-acetyloxybenzoic acid",
    "formula": "C9H8O4",
    "metricsOnly": false,
    "requireFull": true
  },
  {
    "id": "tnt",
    "smiles": "Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]",
    "name": "2-methyl-1,3,5-trinitrobenzene",
    "formula": "C7H5N3O6",
    "metricsOnly": false,
    "requireFull": true
  },
  {
    "id": "ibuprofen",
    "smiles": "CC(C)Cc1ccc(C(C)C(=O)O)cc1",
    "name": "2-[4-(2-methylpropyl)phenyl]propanoic acid",
    "formula": "C13H18O2",
    "metricsOnly": false,
    "requireFull": true
  },
  {
    "id": "metoprolol",
    "smiles": "COCCc1ccc(OCC(O)CNC(C)C)cc1",
    "name": "1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol",
    "formula": "C15H25NO3",
    "metricsOnly": true,
    "requireFull": true
  },
  {
    "id": "chlorinated",
    "smiles": "Clc1c(CC)c(Cl)c(OC)c(Cl)c1",
    "name": "1,3,5-trichloro-2-ethyl-4-methoxybenzene",
    "formula": "C9H9Cl3O",
    "metricsOnly": true,
    "requireFull": true
  },
  {
    "id": "propanol",
    "smiles": "CC(O)C",
    "name": "propan-2-ol",
    "formula": "C3H8O",
    "metricsOnly": true,
    "requireFull": false
  },
  {
    "id": "butanol",
    "smiles": "C[C@@H](O)CC",
    "name": "(2R)-butan-2-ol",
    "formula": "C4H10O",
    "metricsOnly": true,
    "requireFull": false
  },
  {
    "id": "reserve-amide",
    "smiles": "CC(=O)Nc1ccc(O)cc1",
    "name": "N-(4-hydroxyphenyl)acetamide",
    "formula": "C8H9NO2",
    "metricsOnly": true,
    "requireFull": true
  },
  {
    "id": "reserve-amine",
    "smiles": "CNCCc1ccccc1",
    "name": "N-methyl-2-phenylethan-1-amine",
    "formula": "C9H13N",
    "metricsOnly": true,
    "requireFull": true
  },
  {
    "id": "reserve-fused",
    "smiles": "Oc1cccc2ccccc12",
    "name": "naphthalen-1-ol",
    "formula": "C10H8O",
    "metricsOnly": true,
    "requireFull": true
  },
  {
    "id": "reserve-nested",
    "smiles": "NCC(OC)CCc1ccccc1",
    "name": "2-methoxy-4-phenylbutan-1-amine",
    "formula": "C11H17NO",
    "metricsOnly": true,
    "requireFull": true
  }
];
let server,browser,origin;
before(async()=>{server=await createServer({configFile:'vite.pages.config.ts',server:{host:'127.0.0.1',port:0}});await server.listen();origin=`http://127.0.0.1:${server.httpServer.address().port}`;browser=await chromium.launch({headless:true,...process.env.ORGORUSH_CHROMIUM_EXECUTABLE?{executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE}:{}});if(process.env.A3_R3_R1_VISUAL_OUT)await mkdir(process.env.A3_R3_R1_VISUAL_OUT,{recursive:true})});
after(async()=>{await browser?.close();await server?.close()});
for(const fixture of cases.filter(c=>!process.env.A3_R3_R1_CASE||c.id===process.env.A3_R3_R1_CASE))test(`visual evidence: ${fixture.id}`,async()=>{const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(30000);try{
 await page.addInitScript(()=>localStorage.setItem('hydrocarbonLab.guidedTour.v1','skipped'));
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin&&!url.pathname.startsWith('/api/'))return route.continue();let data={};if(url.hostname==='pubchem.ncbi.nlm.nih.gov'){
  if(url.pathname.includes('/cids/'))data={IdentifierList:{CID:[900341]}};
  if(url.pathname.includes('/property/'))data={PropertyTable:{Properties:[{CID:900341,IUPACName:fixture.name,IsomericSMILES:fixture.smiles,CanonicalSMILES:fixture.smiles,MolecularFormula:fixture.formula}]}};}
  return route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}})});
 await page.goto(origin+'/OrgoRush/es/',{waitUntil:'domcontentloaded',timeout:90000});await page.locator('[aria-controls="smiles-interop-panel"]').click();await page.locator('#smiles-text-input').fill(fixture.smiles);await page.locator('#smiles-interop-panel button[type=submit]').click();
 const panel=page.locator('#iupac-reasoning-content'),toggle=page.locator('.reasoning-visibility-button');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();await panel.locator('li[id^="iupac-reasoning-step-"]').first().waitFor();
 if(fixture.requireFull || ['aspirin','ibuprofen','fluoxetine','metoprolol','tnt','testosterone'].includes(fixture.id))
  await page.waitForFunction(()=>document.querySelector('#iupac-reasoning-content')?.getAttribute('data-derivation-support')==='FULL' && Boolean(document.querySelector('#iupac-reasoning-content .reasoning-validated-name')),null,{timeout:Number(process.env.A3_R3_R1_WAIT_MS??90000)});
 for(const language of ['es','en']){await page.getByRole('button',{name:language==='es'?'Español':'English',exact:true}).click();
  if(fixture.requireFull || ['aspirin','ibuprofen','fluoxetine','metoprolol','tnt','testosterone'].includes(fixture.id)){
   const proof=reconcileSystematicName(moleculeFromSmiles(fixture.smiles).molecule,fixture.name);assert.equal(proof?.status,'FULL');
   const expected=presentValidatedSystematicName(proof,language).name;
   await page.waitForFunction(name=>document.querySelector('#iupac-reasoning-content')?.getAttribute('data-derivation-support')==='FULL'
     && document.querySelector('#iupac-reasoning-content .reasoning-validated-name')?.textContent?.trim()===name,expected,{timeout:90000});
  }
  assert.ok(await panel.locator('li[id^="iupac-reasoning-step-"]').count());
  for(const detail of await panel.locator('details[data-numbering-support]').all())if(await detail.evaluate(e=>e.open))await detail.locator('summary').click();
  if(process.env.A3_R3_R1_VISUAL_OUT){const observations=await panel.locator('li[id^="iupac-reasoning-step-"]').evaluateAll(nodes=>nodes.map(node=>({
   title:node.querySelector('strong')?.textContent,decisions:node.getAttribute('data-pedagogical-decisions'),
   explanation:node.querySelector(':scope > div > p')?.textContent??'',
   fragmentExplanations:[...node.querySelectorAll('.reasoning-name-fragment-explanation')].map(p=>p.textContent),
   nameLinks:[...document.querySelectorAll('a.iupac-name-reference')].filter(a=>a.getAttribute('href')==='#'+node.id).map(a=>a.textContent),
   controls:[...node.querySelectorAll('button.reasoning-name-fragment-control')].map(button=>({
    id:button.getAttribute('data-name-fragment'),text:button.textContent,aria:button.getAttribute('aria-label'),scope:button.closest('[data-numbering-scope]')?.getAttribute('data-numbering-scope')??null,
    level:button.closest('[data-control-level]')?.getAttribute('data-control-level')??null,visible:!button.closest('details:not([open])')&&button.getClientRects().length>0}))})));
   await writeFile(`${process.env.A3_R3_R1_VISUAL_OUT}/${process.env.A3_R3_R1_VISUAL_PHASE??'after'}-${fixture.id}-${language}-metrics.json`,JSON.stringify(observations,null,2));}
  for(const [view,index] of [['semi',0],['skeletal',2]]){await page.locator('.view-mode-switch button').nth(index).click();
   for(const [device,width] of [['desktop',1440],['mobile',390]]){await page.setViewportSize({width,height:1000});
    const disclosures=panel.locator('details[data-numbering-support]');for(const detail of await disclosures.all())if(await detail.evaluate(e=>e.open))await detail.locator('summary').click();
    const dir=process.env.A3_R3_R1_VISUAL_OUT,phase=process.env.A3_R3_R1_VISUAL_PHASE??'after';
    if(dir&&!fixture.metricsOnly&&!process.env.A3_R3_R1_METRICS_ONLY)await page.screenshot({path:`${dir}/${phase}-${fixture.id}-${language}-${view}-${device}-collapsed.png`,fullPage:true,timeout:90000});
    if(await disclosures.count()){for(const detail of await disclosures.all())if(!await detail.evaluate(e=>e.open))await detail.locator('summary').click();
      if(dir&&!fixture.metricsOnly&&!process.env.A3_R3_R1_METRICS_ONLY)await page.screenshot({path:`${dir}/${phase}-${fixture.id}-${language}-${view}-${device}-expanded.png`,fullPage:true,timeout:90000});}
   }await page.setViewportSize({width:1440,height:1000});
  }
 }
}catch(error){
 console.error('Estado de derivación',fixture.id,await page.locator('#iupac-reasoning-content').getAttribute('data-derivation-support').catch(()=>null),
  await page.locator('.reasoning-validated-name').allTextContents().catch(()=>[]));throw error;
}finally{await page.close()}},{timeout:600000});
