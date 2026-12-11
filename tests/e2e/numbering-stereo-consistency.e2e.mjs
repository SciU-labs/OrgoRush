import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { createServer } from "vite";
import { moleculeFromSmiles } from "../../app/openchemlib-adapter.ts";
import { getTetrahedralStereoCenters } from "../../app/tetrahedral-stereochemistry.ts";

let server,browser,origin;
before(async()=>{
  server=await createServer({configFile:"vite.pages.config.ts",server:{host:"127.0.0.1",port:0}});
  await server.listen();origin=`http://127.0.0.1:${server.httpServer.address().port}`;
  browser=await chromium.launch({headless:true,executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE});
},{timeout:90000});
after(async()=>{await browser?.close();await server?.close();});

async function importStructure(page,smiles,externalName){
  await page.addInitScript(()=>localStorage.setItem("hydrocarbonLab.guidedTour.v1","skipped"));
  await page.route("**/*",route=>{
    const url=new URL(route.request().url());
    if(url.origin===origin&&!url.pathname.startsWith("/api/"))return route.continue();
    const cid=900005;
    const json=externalName && url.hostname==="pubchem.ncbi.nlm.nih.gov"
      ? url.pathname.includes("/property/") ? {PropertyTable:{Properties:[{CID:cid,IUPACName:externalName,IsomericSMILES:smiles,CanonicalSMILES:smiles}]}}
        : url.pathname.includes("/description/") ? {InformationList:{Information:[{Title:externalName}]}} : {IdentifierList:{CID:[cid]}}
      : {};
    return route.fulfill({json,headers:{"access-control-allow-origin":"*"}});
  });
  await page.goto(origin+"/OrgoRush/es/",{waitUntil:"domcontentloaded",timeout:90000});
  const toggle=page.locator('[aria-controls="smiles-interop-panel"]');
  await toggle.click();
  await page.locator("#smiles-text-input").fill(smiles);
  await page.locator('#smiles-interop-panel button[type="submit"]').click();
  await toggle.click();
  const reasoningToggle=page.locator(".reasoning-visibility-button");
  if(await reasoningToggle.getAttribute("aria-expanded")!=="true")await reasoningToggle.click();
  return page.locator("#iupac-reasoning-content");
}

async function overlayFor(button){
  assert.ok(await button.isEnabled());
  return button.evaluate(element=>new Promise((resolve,reject)=>{
    const stage=document.querySelector(".molecule-stage"), step=element.closest("li").id.replace("iupac-reasoning-step-","");
    const read=()=>{
      const overlay=stage.querySelector(".reasoning-visual-overlay");
      if(!overlay||overlay.dataset.reasoningStep!==step||element.getAttribute("aria-pressed")!=="true")return;
      observer.disconnect();clearTimeout(timer);
      resolve({atoms:Array.from(overlay.querySelectorAll("[data-reasoning-atom]"),node=>+node.dataset.reasoningAtom).sort((a,b)=>a-b),
        bonds:Array.from(overlay.querySelectorAll("[data-reasoning-bond]"),node=>node.dataset.reasoningBond.split(":").map(Number).sort((a,b)=>a-b).join(":")).sort()});
    };
    const observer=new MutationObserver(read);
    observer.observe(stage,{childList:true,subtree:true,attributes:true});observer.observe(element,{attributes:true});
    const timer=setTimeout(()=>{observer.disconnect();reject(new Error(`No overlay for ${element.dataset.nameFragment}`));},4000);
    element.click();read();
  }));
}
const edge=([a,b])=>[Math.min(a,b),Math.max(a,b)].join(":");

for(const smiles of ["C[C@H](O)[C@H](O)C","C[C@@H](O)[C@@H](O)C"])
test(`meso numbering and both R/S controls share the selected atom map: ${smiles}`,async()=>{
  const page=await browser.newPage({viewport:{width:1440,height:960}});
  try{
    const panel=await importStructure(page,smiles), structure=moleculeFromSmiles(smiles).molecule;
    const centers=getTetrahedralStereoCenters(structure).sort((a,b)=>a.configuration.localeCompare(b.configuration));
    for(const language of ["es","en"]){
      await page.getByRole("button",{name:language==="es"?"Español":"English",exact:true}).click();
      const expectedName=language==="es"?"(2R,3S)-butano-2,3-diol":"(2R,3S)-butane-2,3-diol";
      await page.waitForFunction(name=>document.querySelector(".iupac-dock-name")?.textContent?.trim()===name,expectedName,{timeout:20000});
      assert.equal(await panel.getAttribute("data-derivation-support"),null);
      const numbering=panel.locator('li[data-reasoning-role="numbering"]');
      assert.match(await numbering.locator("p").first().innerText(),/\(2R,3S\).*\(2S,3R\)/);
      const rationale=numbering.locator("details[data-reasoning-rationale]");
      if(!await rationale.evaluate(element=>element.open))await rationale.locator("summary").click();
      assert.equal(((await rationale.innerText()).match(/P-14\.4\(j\)/g)??[]).length,1);
      const stereo=panel.locator('li[data-reasoning-role="stereo"]');
      assert.match(await stereo.locator("p").first().innerText(),language==="es"?/C2.*configuración R.*C3.*configuración S/s:/C2.*configuration R.*C3.*configuration S/s);
      for(const view of [0,2]){
        await page.locator(".view-mode-switch button").nth(view).click();
        await page.locator(view===0?".semi-developed-view .semi-developed-node":".skeletal-view .skeletal-node").first().waitFor({state:"attached"});
        for(const [i,{atomId}] of centers.entries()){
          const selector=stereo.locator(`[data-name-fragment="stereo:rs:${atomId}"]`);
          assert.match(await selector.innerText(),new RegExp(`${i+2}${centers[i].configuration}`));
          assert.deepEqual(await overlayFor(selector),{atoms:[atomId],bonds:[]});
          assert.deepEqual(await overlayFor(stereo.locator(`[data-name-fragment="stereo-center:${atomId}"]`)),{atoms:[atomId],bonds:[]});
          const oxygen=structure.atoms.find(a=>a.element==="O"&&structure.bonds.some(b=>edge(b)===edge([atomId,a.id])));
          assert.deepEqual(await overlayFor(stereo.locator(`[data-name-fragment="stereo-ligand:${atomId}:1"]`)),{atoms:[oxygen.id],bonds:[edge([oxygen.id,atomId])]});
          assert.equal(await stereo.locator(`[data-name-fragment="stereo-ligand:${atomId}:4"]`).count(),0);
        }
      }
    }
  }finally{await page.close();}
},{timeout:180000});

for(const [smiles,selected,alternative] of [["CCC(C)(C)CC(CC)CC","3,3,5","3,5,5"],["C[C@](F)(Cl)Br","1,1,1","2,2,2"],["CCC(O)CCCl","1","5"]])
test(`the decisive numbering comparison stays complete in both languages: ${smiles}`,async()=>{
  const page=await browser.newPage({viewport:{width:1440,height:960}});
  try{
    const panel=await importStructure(page,smiles);
    for(const language of ["es","en"]){
      await page.getByRole("button",{name:language==="es"?"Español":"English",exact:true}).click();
      const stage=panel.locator('li[data-reasoning-role="numbering"]');
      const main=await stage.locator("p").first().innerText();
      assert.match(main,new RegExp(`${selected} (?:es menor que|is lower than) ${alternative}`));
      assert.match(main,/posici[oó]n [12]|position [12]/i);
      const why=stage.locator("details[data-reasoning-rationale]");
      if(!await why.evaluate(element=>element.open))await why.locator("summary").click();
      assert.match(await why.innerText(),/P-14\.4\(f\)/);
      if(smiles.endsWith("CCCl")){
        assert.match(main,language==="es"?/C3 desde ambos extremos/:/same locants from either end \(C3\)/);
        assert.doesNotMatch(await panel.innerText(),/La función principal fija la orientación|orientations are equivalent/);
      }
    }
  }finally{await page.close();}
},{timeout:150000});

test("an unspecified alkene retains its bond and hydrogen evidence in both languages",async()=>{
  const page=await browser.newPage({viewport:{width:1440,height:960}});
  try{
    const panel=await importStructure(page,"CC=CC");
    for(const language of ["es","en"]){
      await page.getByRole("button",{name:language==="es"?"Español":"English",exact:true}).click();
      const stereo=panel.locator('li[data-reasoning-role="stereo"]');
      assert.equal(await stereo.count(),1);
      assert.match(await stereo.locator("p").first().innerText(),language==="es"?/sin especificar/:/configuration is unspecified/);
      const rationale=stereo.locator("details[data-reasoning-rationale]");
      if(!await rationale.evaluate(element=>element.open))await rationale.locator("summary").click();
      assert.match(await rationale.innerText(),/P-91\.2\.1\.2\.1/);
      assert.equal(await stereo.locator('[data-name-fragment="stereo:ez:2"]').count(),0);
      assert.equal(await stereo.locator('[data-name-fragment$=":priority2"]').count(),0);
      for(const view of [0,2]){
        await page.locator(".view-mode-switch button").nth(view).click();
        await page.locator(view===0?".semi-developed-view .semi-developed-node":".skeletal-view .skeletal-node").first().waitFor({state:"attached"});
        assert.deepEqual(await overlayFor(stereo.locator('[data-name-fragment="stereo:ez:2:3:bond"]')),{atoms:[2,3],bonds:["2:3"]});
      }
    }
  }finally{await page.close();}
},{timeout:180000});

test("Z-before-E numbering keeps each descriptor and its priority ligands on the correct atoms",async()=>{
  const page=await browser.newPage({viewport:{width:1440,height:960}});
  try{
    const panel=await importStructure(page,"CC/C=C/C=C\\CC");
    for(const language of ["es","en"]){
      await page.getByRole("button",{name:language==="es"?"Español":"English",exact:true}).click();
      const name=language==="es"?"(3Z,5E)-octa-3,5-dieno":"(3Z,5E)-octa-3,5-diene";
      await page.waitForFunction(expected=>document.querySelector(".iupac-dock-name")?.textContent?.trim()===expected,name);
      const numbering=panel.locator('li[data-reasoning-role="numbering"]');
      const rationale=numbering.locator("details[data-reasoning-rationale]");
      if(!await rationale.evaluate(element=>element.open))await rationale.locator("summary").click();
      assert.match(await rationale.innerText(),/P-14\.4\(j\)/);
      const stereo=panel.locator('li[data-reasoning-role="stereo"]');
      assert.equal(await stereo.count(),1);
      assert.match(await stereo.locator("p").first().innerText(),language==="es"?/del mismo lado.*lados opuestos/s:/same side.*opposite sides/s);
      for(const view of [0,2]){
        await page.locator(".view-mode-switch button").nth(view).click();
        await page.locator(view===0?".semi-developed-view .semi-developed-node":".skeletal-view .skeletal-node").first().waitFor({state:"attached"});
        for(const [id,atoms,bonds] of [
          ["stereo:ez:3",[5,6],["5:6"]],
          ["stereo:ez:5",[3,4],["3:4"]],
          ["stereo:ez:5:locant",[4],[]],
          ["stereo:ez:5:6:end:6",[6],[]],
          ["stereo:ez:3:C3:priority1",[7,8],["6:7","7:8"]],
          ["stereo:ez:3:C4:priority1",[1,2,3,4],["1:2","2:3","3:4","4:5"]],
        ]) assert.deepEqual(await overlayFor(stereo.locator('[data-name-fragment="'+id+'"]')),{atoms,bonds},id);
      }
    }
  }finally{await page.close();}
},{timeout:180000});

test("FULL E/Z reasoning uses the reconciled bond and its actual written descriptor",async()=>{
  const page=await browser.newPage({viewport:{width:1440,height:960}});
  try{
    const smiles="c1ccccc1/C=C/c1ccccc1", externalName="(E)-1,2-diphenylethene";
    const panel=await importStructure(page,smiles,externalName);
    for(const language of ["es","en"]){
      await page.getByRole("button",{name:language==="es"?"Español":"English",exact:true}).click();
      const name=language==="es"?"(E)-1,2-difenileteno":externalName;
      await page.waitForFunction(expected=>{
        const panel=document.querySelector("#iupac-reasoning-content");
        return panel?.dataset.derivationSupport==="FULL" && document.querySelector(".iupac-dock-name")?.textContent?.trim()===expected;
      },name);
      const stereo=panel.locator('li[data-reasoning-role="stereo"]');
      const rationale=stereo.locator("details[data-reasoning-rationale]");
      if(!await rationale.evaluate(element=>element.open))await rationale.locator("summary").click();
      assert.match(await rationale.innerText(),/P-92\.4\.1/);
      for(const view of [0,2]){
        await page.locator(".view-mode-switch button").nth(view).click();
        await page.locator(view===0?".semi-developed-view .semi-developed-node":".skeletal-view .skeletal-node").first().waitFor({state:"attached"});
        const fragment=stereo.locator('[data-name-fragment="stereo:ez:1"]');
        assert.equal((await fragment.innerText()).trim(),"E");
        assert.deepEqual(await overlayFor(fragment),{atoms:[7,8],bonds:["7:8"]});
      }
    }
  }finally{await page.close();}
},{timeout:180000});
