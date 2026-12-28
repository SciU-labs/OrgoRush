import assert from "node:assert/strict";
import {before,after,test} from "node:test";
import {mkdir,writeFile} from "node:fs/promises";
import {createServer,preview} from "vite";
import {chromium} from "playwright";
import {inspectSmilesStructure} from "../../app/openchemlib-adapter.ts";
import {primary} from "../fixtures/a3-hf2-cases.mjs";
let server,browser,origin;
before(async()=>{
 if(process.env.A3_HF2_BASE_URL)origin=process.env.A3_HF2_BASE_URL;
 else{
  server=process.env.A3_HF2_PREVIEW==="1"
   ?await preview({configFile:"vite.pages.config.ts",preview:{host:"127.0.0.1",port:0}})
   :await createServer({configFile:"vite.pages.config.ts",server:{host:"127.0.0.1",port:0}});
  if(process.env.A3_HF2_PREVIEW!=="1")await server.listen();
  origin="http://127.0.0.1:"+server.httpServer.address().port;
 }
 browser=await chromium.launch({headless:true,...process.env.ORGORUSH_CHROMIUM_EXECUTABLE?{executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE}:{}});
},{timeout:120000});
after(async()=>{
 await browser?.close();
 if(server){if(process.env.A3_HF2_PREVIEW==="1")await new Promise(r=>server.httpServer.close(r));else await server.close();}
});
for(const [index,[id,smiles,name]] of [...primary.entries()].filter(([i])=>process.env.A3_HF2_CASE===undefined||String(i)===process.env.A3_HF2_CASE))test("heteroatom presentation "+id,async()=>{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 const formula=inspectSmilesStructure(smiles).formula.replace(/[₀-₉]/g,c=>String("₀₁₂₃₄₅₆₇₈₉".indexOf(c)));
 try{
  await page.addInitScript(()=>localStorage.setItem("hydrocarbonLab.guidedTour.v1","skipped"));
  await page.route("**/*",route=>{
   const u=new URL(route.request().url());
   if(u.origin===origin&&!u.pathname.startsWith("/api/"))return route.continue();
   let data={};
   if(u.pathname==="/api/name-to-structure")data={source:"PubChem",originalName:name,interpretedName:name,
    iupacName:name,smiles,cid:900341,molecularFormula:formula,warnings:[]};
   if(u.hostname==="pubchem.ncbi.nlm.nih.gov"){
    if(u.pathname.includes("/cids/"))data={IdentifierList:{CID:[900341]}};
    if(u.pathname.includes("/property/"))data={PropertyTable:{Properties:[{CID:900341,IUPACName:name,IsomericSMILES:smiles,CanonicalSMILES:smiles,MolecularFormula:formula}]}};
   }
   return route.fulfill({json:data,headers:{"access-control-allow-origin":"*"}});
  });
  await page.goto(origin+"/OrgoRush/es/",{waitUntil:"domcontentloaded",timeout:90000});
  await page.locator('[aria-controls="smiles-interop-panel"]').click();
  await page.locator("#smiles-text-input").fill(smiles);
  await page.locator('#smiles-interop-panel button[type="submit"]').click();
  if(index===10||index===11){
   await page.locator('[aria-controls="iupac-name-builder"]').click();
   await page.locator("#iupac-name-input").fill(name);
   await page.locator('#iupac-name-builder button[type="submit"]').click();
   await page.locator("#iupac-name-input").waitFor({state:"hidden",timeout:90000});
  }
  const panel=page.locator("#iupac-reasoning-content"),toggle=page.locator(".reasoning-visibility-button");
  if(await toggle.getAttribute("aria-expanded")!=="true")await toggle.click();
  await panel.locator('li[id^="iupac-reasoning-step-"]').first().waitFor({timeout:90000});
  if(index===10||index===11)await page.waitForFunction(()=>document.querySelector("#iupac-reasoning-content")
   ?.getAttribute("data-derivation-support")==="FULL",null,{timeout:90000});
  if(process.env.A3_HF2_TARGETS_ONLY!=="1")for(const language of ["es","en"]){
   await page.getByRole("button",{name:language==="es"?"Español":"English",exact:true}).click();
   // Naming evidence can arrive asynchronously and replace name links.
   // Wait until the active-language context settles before testing hover.
   await page.waitForFunction(()=>document.querySelector('#iupac-reasoning-content')?.getAttribute('data-reasoning-context-ready')==='true',null,{timeout:90000});
   if(index===9&&process.env.A3_HF2_PHASE!=="before"){
    assert.doesNotMatch(await panel.innerText(),/Nombre del padre con alcohol|Parent name with alcohol/i);
   }
   if(index===1&&process.env.A3_HF2_PHASE!=="before"){
    const targets=[];
    for(const [position,prefix] of (language==="es"?["N-etil","N-metil"]:["N-ethyl","N-methyl"]).entries()){
     const control=panel.getByRole("button",{name:new RegExp("^"+prefix+":")});
     await control.waitFor();
     await control.focus();await control.press("Enter");
     await page.waitForFunction(count=>new Set([...document.querySelectorAll(".molecule-stage [data-reasoning-atom]")]
      .map(n=>n.getAttribute("data-reasoning-atom"))).size===count,position===0?3:2,{timeout:15000});
     targets.push(await page.locator(".molecule-stage [data-reasoning-atom]").evaluateAll(nodes=>
      [...new Set(nodes.map(n=>Number(n.getAttribute("data-reasoning-atom"))))].sort((a,b)=>a-b)));
    }
    assert.notDeepEqual(targets[0],targets[1],"N substituents must select different regions");
   }
   for(const [view,button] of [["semi",0],["skeletal",2]]){
    for(const [device,width] of [["desktop",1440],["mobile",390]]){
     await page.setViewportSize({width,height:1000});
     await page.locator(".view-mode-switch button").nth(button).click();
     const steps=panel.locator('li[id^="iupac-reasoning-step-"]');
     assert.ok(await steps.count());
     const links=page.locator(".iupac-dock-systematic-name a.iupac-name-reference");
     if(await links.count()){
      const link=links.first(),href=await link.getAttribute("href");
      if(href?.startsWith("#iupac-reasoning-step-")){
       // Each iteration must enter the link from outside it, including after
       // a viewport change or a previous click on the same link.
       await page.mouse.move(0,0);
       await link.hover();
       try { await page.waitForFunction(id=>document.querySelector(id)?.classList.contains("reasoning-step-target"),
        href,{timeout:15000}); } catch(error) {
        const state=await page.evaluate(({href})=>({href,matching:document.querySelectorAll(href).length,
          active:document.querySelector('.iupac-name-reference:hover')?.textContent,
          focused:document.activeElement?.textContent,stepClass:document.querySelector(href)?.className}),{href});
        throw new Error(`Hover failed for ${id}/${language}/${view}/${device}: ${JSON.stringify(state)}`,{cause:error});
       }
       await link.click();await link.focus();await link.press("Enter");
       assert.equal(await page.locator(href).count(),1);
      }
     }
     const dir=process.env.A3_HF2_EVIDENCE;
     if(dir){
      await mkdir(dir,{recursive:true});
      const phase=process.env.A3_HF2_PHASE??"after",prefix=dir+"/"+phase+"-"+index+"-"+language+"-"+view+"-"+device;
      await writeFile(prefix+".json",JSON.stringify({reference:id,steps:await steps.allTextContents(),
       support:await panel.getAttribute("data-derivation-support")},null,2));
      if(device==="desktop"){
       await panel.screenshot({path:prefix+".png",timeout:90000});
       await page.locator(".molecule-stage").screenshot({path:prefix+"-molecule.png",timeout:90000});
      }
     }
    }
   }
   await page.setViewportSize({width:1440,height:1000});
  }
  if(process.env.A3_HF2_EVIDENCE){
   await page.setViewportSize({width:1440,height:1000});
   await page.getByRole("button",{name:"Español",exact:true}).click();
   await page.locator(".view-mode-switch button").nth(0).click();
   await panel.locator("details[data-chemical-justification]").evaluateAll(nodes=>nodes.forEach(node=>{node.open=true}));
   const dir=process.env.A3_HF2_EVIDENCE+"/targets/"+(process.env.A3_HF2_PHASE??"after")+"-"+index;
   await mkdir(dir,{recursive:true});
   const controls=panel.locator("button.reasoning-name-fragment-control:visible");
   const entries=[];
   for(let i=0;i<await controls.count();i++){
    const control=controls.nth(i);
    await control.focus();await control.press("Enter");
    const label=await control.getAttribute("aria-label");
    entries.push({index:i,label});
    const step=control.locator("xpath=ancestor::li[1]");
    await step.screenshot({path:dir+"/"+i+"-step.png",timeout:90000});
    await page.locator(".molecule-stage").screenshot({path:dir+"/"+i+"-molecule.png",timeout:90000});
   }
   await writeFile(dir+"/controls.json",JSON.stringify({reference:id,entries},null,2));
  }
 }finally{await page.close();}
},{timeout:600000});
