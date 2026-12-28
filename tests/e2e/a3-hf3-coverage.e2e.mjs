import assert from "node:assert/strict";
import {before,after,test} from "node:test";
import {mkdir,writeFile} from "node:fs/promises";
import {preview} from "vite";
import {chromium} from "playwright";
import {moleculeFromSmiles,inspectSmilesStructure} from "../../app/openchemlib-adapter.ts";
import {primaryCases,generalCases,reserveCases,regressionCases} from "../fixtures/a3-hf3-cases.mjs";
let server,browser,origin;
const phase=process.env.A3_HF3_PHASE??"after", evidence=process.env.A3_HF3_EVIDENCE;
const groups=[["primary",primaryCases],["general",generalCases],["reserve",reserveCases],["regression",regressionCases]];
before(async()=>{
 server=await preview({configFile:"vite.pages.config.ts",preview:{host:"127.0.0.1",port:0}});
 origin="http://127.0.0.1:"+server.httpServer.address().port;
 browser=await chromium.launch({headless:true,...process.env.ORGORUSH_CHROMIUM_EXECUTABLE?{executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE}:{}});
},{timeout:120000});
after(async()=>{await browser?.close();if(server)await new Promise(r=>server.httpServer.close(r));});
const atoms=async page=>page.locator(".molecule-stage [data-reasoning-atom]").evaluateAll(ns=>[...new Set(ns.map(n=>Number(n.getAttribute("data-reasoning-atom"))))].sort((a,b)=>a-b));
async function select(page,panel,label,expected,dir){
 const esterStep = {"Porción derivada del ácido":"ester-acid","Acid-derived portion":"ester-acid",
  "Porción orgánica unida al oxígeno":"ester-organyl","Oxygen-bound organic portion":"ester-organyl"}[label];
 const projected = panel.locator(`#iupac-reasoning-step-${esterStep} .reasoning-step-number`);
 const button=esterStep && await projected.count() ? projected
  : panel.getByRole("button",{name:new RegExp("^"+label.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"(?:[.:])")});
 await button.waitFor({state:"visible"});
 await button.focus();await button.press("Enter");
 await page.waitForFunction(ids=>ids.every(id=>document.querySelector('.molecule-stage [data-reasoning-atom="'+id+'"]')),expected,{timeout:10000});
 const actual=await atoms(page);
 assert.deepEqual(actual,[...expected].sort((a,b)=>a-b),label+" selects its exact region");
 if(dir){await page.locator(".molecule-stage").screenshot({path:dir+"-molecule.png"});await button.locator("xpath=ancestor::li[1]").screenshot({path:dir+"-step.png"});}
}
for(const [group,cases] of groups)for(const [index,[id,smiles,name]] of cases.entries()){
 if(process.env.A3_HF3_CASE && !process.env.A3_HF3_CASE.split(",").includes(group+":"+index))continue;
 test(group+" "+id,async()=>{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 const graph=moleculeFromSmiles(smiles);assert.ok(graph.ok,id+" parses");
 const formula=inspectSmilesStructure(smiles).formula.replace(/[₀-₉]/g,c=>String("₀₁₂₃₄₅₆₇₈₉".indexOf(c)));
 // These two names require an external naming source for reconciliation.
 const named=process.env.A3_HF3_LOCAL_ONLY!=="1"&&group==="primary"&&[11,14].includes(index);
 const observations=[];
 try{
 await page.addInitScript(()=>localStorage.setItem("hydrocarbonLab.guidedTour.v1","skipped"));
 await page.route("**/*",route=>{
  const u=new URL(route.request().url());
  if(u.origin===origin&&!u.pathname.startsWith("/api/"))return route.continue();
  let data={};
  if(named&&u.pathname==="/api/name-to-structure")data={source:"PubChem",originalName:name,interpretedName:name,iupacName:name,smiles,cid:900341,molecularFormula:formula,warnings:[]};
  if(named&&u.hostname==="pubchem.ncbi.nlm.nih.gov"){
   if(u.pathname.includes("/cids/"))data={IdentifierList:{CID:[900341]}};
   if(u.pathname.includes("/property/"))data={PropertyTable:{Properties:[{CID:900341,IUPACName:name,IsomericSMILES:smiles,CanonicalSMILES:smiles,MolecularFormula:formula}]}};
  }
  return route.fulfill({json:data,headers:{"access-control-allow-origin":"*"}});
 });
 await page.goto(origin+"/OrgoRush/es/",{waitUntil:"domcontentloaded",timeout:90000});
 await page.locator('[aria-controls="smiles-interop-panel"]').click();
 await page.locator("#smiles-text-input").fill(smiles);
 await page.locator('#smiles-interop-panel button[type="submit"]').click();
 if(named){
  await page.locator('[aria-controls="iupac-name-builder"]').click();
  await page.locator("#iupac-name-input").fill(name);
  await page.locator('#iupac-name-builder button[type="submit"]').click();
  await page.locator("#iupac-name-input").waitFor({state:"hidden",timeout:90000});
 }
 const panel=page.locator("#iupac-reasoning-content"),toggle=page.locator(".reasoning-visibility-button");
 if(await toggle.getAttribute("aria-expanded")!=="true")await toggle.click();
 const steps=panel.locator('li[id^="iupac-reasoning-step-"]');
 await steps.first().waitFor({timeout:90000});
 if(named)await page.waitForFunction(()=>document.querySelector("#iupac-reasoning-content")?.getAttribute("data-derivation-support")==="FULL",null,{timeout:90000});
 const root=evidence&&group==="primary"?evidence+"/"+phase+"-"+index:undefined;
 if(root)await mkdir(evidence,{recursive:true});
 for(const lang of ["es","en"]){
  await page.getByRole("button",{name:lang==="es"?"Español":"English",exact:true}).click();
  for(const [view,button] of [["semi",0],["skeletal",2]]){
   for(const [device,width] of [["desktop",1440],["mobile",390]]){
    await page.setViewportSize({width,height:1000});
    await page.locator(".view-mode-switch button").nth(button).click();
    assert.ok(await steps.count());
    observations.push({lang,view,device,activeName:await page.locator(".iupac-dock-systematic-name").innerText(),
      route:await panel.getAttribute("data-derivation-route")??"baseline",
      support:await panel.getAttribute("data-pedagogical-support")??await panel.getAttribute("data-derivation-support")??"LOCAL",
      stages:await steps.count()});
    const links=page.locator(".iupac-dock-systematic-name a.iupac-name-reference");
    if(await links.count()){
     const link=links.first(),href=await link.getAttribute("href");
     if(href?.startsWith("#iupac-reasoning-step-")){
      if(root&&index===0&&view==="semi"&&device==="desktop"){
       await link.focus();
       await page.locator(".iupac-dock-systematic-name").screenshot({path:root+"-"+lang+"-name-navigation.png"});
      }
      await link.focus();await link.press("Enter");assert.equal(await page.locator(href).count(),1);
     }
    }
    if(root){
     const prefix=root+"-"+lang+"-"+view+"-"+device;
     await writeFile(prefix+".json",JSON.stringify({id,smiles,name,activeName:await page.locator(".iupac-dock-systematic-name").innerText(),
      phase,availability:named?"simulated-name-service":"external-unavailable",
      route:await panel.getAttribute("data-derivation-route")??"baseline",
      support:await panel.getAttribute("data-pedagogical-support")??await panel.getAttribute("data-derivation-support")??"LOCAL",
      steps:await steps.allTextContents(),
      stageEvidence:await steps.evaluateAll(ns=>ns.map(n=>({title:n.querySelector("strong")?.textContent,
       explanation:n.querySelector(":scope > div > p")?.textContent??"",
       rationale:n.querySelector("details")?.textContent??""}))),
      decisions:await steps.evaluateAll(ns=>ns.map(n=>JSON.parse(n.getAttribute("data-pedagogical-decisions")??"[]"))),
      controls:await panel.locator("button.reasoning-name-fragment-control").evaluateAll(ns=>ns.map(n=>({
       label:n.getAttribute("aria-label"),category:n.parentElement?.getAttribute("data-control-category"),
       level:n.parentElement?.getAttribute("data-control-level"),structural:n.getAttribute("data-reasoning-region"),
       visible:!!n.getClientRects().length}))),
      nameLinks:await links.count()},null,2));
     if(device==="desktop")await panel.screenshot({path:prefix+".png",timeout:90000});
    }
    if(phase==="after"&&process.env.A3_HF3_LOCAL_ONLY!=="1"&&group==="primary"&&view==="semi"&&device==="desktop"){
     await panel.locator("details[data-chemical-justification]").evaluateAll(nodes=>nodes.forEach(node=>{node.open=true}));
     const labels=lang==="es"?["Oxígeno carbonílico","Oxígeno de enlace del éster","Oxígeno del hidroxilo carboxílico"]:["Carbonyl oxygen","Ester linking oxygen","Carboxyl hydroxyl oxygen"];
     if(index===3||index===4){
      const oxy=graph.molecule.atoms.filter(a=>a.element==="O");
      for(const [j,label] of (index===3?labels.slice(0,2):[labels[0],labels[2]]).entries()){
       const order=j===0?2:1;
       const oxygen=oxy.find(a=>graph.molecule.bonds.some(([x,y,o])=>(x===a.id||y===a.id)&&(o??1)===order));
       assert.ok(oxygen);await select(page,panel,label,[oxygen.id],root?root+"-"+lang+"-role-"+j:undefined);
      }
      if(index===3)assert.match(await panel.innerText(),lang==="es"?/carbono acílico|carbonílico/:/acyl carbon|carbonyl oxygen/i);
      else assert.match(await panel.innerText(),lang==="es"?/mismo grupo carboxilo/:/same carboxyl/i);
      if(index===3){
       const link=oxy.find(a=>graph.molecule.bonds.filter(([x,y])=>x===a.id||y===a.id).length===2);
       const carbonyl=oxy.find(a=>a.id!==link.id);
       const carbon=graph.molecule.bonds.find(([x,y,o])=>o===2&&(x===carbonyl.id||y===carbonyl.id));
       const acylC=carbon.find(id=>id!==carbonyl.id);
       const acylC2=graph.molecule.bonds.flatMap(([x,y])=>x===acylC?[y]:y===acylC?[x]:[])
        .find(id=>graph.molecule.atoms.find(a=>a.id===id)?.element==="C");
       const org=graph.molecule.bonds.flatMap(([x,y])=>x===link.id?[y]:y===link.id?[x]:[]).find(id=>id!==acylC);
       const org2=graph.molecule.bonds.flatMap(([x,y])=>x===org?[y]:y===org?[x]:[]).find(id=>id!==link.id);
       await select(page,panel,lang==="es"?"Porción derivada del ácido":"Acid-derived portion",
        [acylC,acylC2,carbonyl.id],root?root+"-"+lang+"-acyl":undefined);
       await select(page,panel,lang==="es"?"Porción orgánica unida al oxígeno":"Oxygen-bound organic portion",
        [org,org2],root?root+"-"+lang+"-organic":undefined);
      }
     }
     if(index===7){
      for(const [element,label] of [["O","O1"],["N","N4"]]){
       const atom=graph.molecule.atoms.find(a=>a.element===element);assert.ok(atom);
       await select(page,panel,label,[atom.id],root?root+"-"+lang+"-"+label:undefined);
      }
      assert.ok(await panel.getByRole("button",{name:lang==="es"?/^Sistema heterocíclico/:/^Heterocyclic system/}).count());
     }
     if(index===5){
      assert.doesNotMatch(await panel.innerText(),/C1 del anillo|C1 of the ring/);
      assert.match(await panel.innerText(),/N1/);
      const nitrogen=graph.molecule.atoms.find(a=>a.element==="N");
      await select(page,panel,"N1",[nitrogen.id],root?root+"-"+lang+"-N1":undefined);
     }
     if(index===1){
      const text=await steps.last().innerText();
      assert.match(text,lang==="es"?/N-etil.*N-metil|N-metil.*N-etil/:/N-ethyl.*N-methyl|N-methyl.*N-ethyl/);
      if(root)await steps.last().screenshot({path:root+"-"+lang+"-synthesis.png"});
     }
     if(index===13){
      const text=await panel.innerText();
      assert.doesNotMatch(text,/Átomo de carbono \d+|Carbon atom \d+/i);
      assert.doesNotMatch(text,/\(1[RS]\)/);
      assert.match(text,/estereogénico|stereogenic/i);
     }
     if(index===11){
      const hierarchy=panel.locator('[data-control-hierarchy="fused"]');
      assert.ok(await hierarchy.count(),"fused numbering hierarchy");
      const details=hierarchy.locator("details[data-numbering-support]");
      if(!await details.evaluate(el=>el.open))await details.locator("summary").click();
      const secondary=details.locator("button.reasoning-name-fragment-control");
      await secondary.first().waitFor({state:"visible"});
      assert.ok(await secondary.count()>=9,"all conventional positions remain accessible");
      const visited=new Set();
      for(let i=0;i<await secondary.count();i++){
       const label=await secondary.nth(i).getAttribute("aria-label");
       await secondary.nth(i).focus();await secondary.nth(i).press("Enter");
       await page.waitForFunction(()=>new Set([...document.querySelectorAll(".molecule-stage [data-reasoning-atom]")]
        .map(n=>n.getAttribute("data-reasoning-atom"))).size===1,null,{timeout:4000})
        .catch(()=>{throw new Error("No individual atom highlight for "+label);});
       visited.add((await atoms(page))[0]);
      }
      assert.equal(visited.size,9,"each position selects a distinct ring atom");
      if(root)await hierarchy.screenshot({path:root+"-"+lang+"-expanded.png"});
     }
     if(index===12){
      const motif=panel.getByText(lang==="es"?/Motivo estructural · 4-hidroxifenil/:/Structural motif · 4-hydroxyphenyl/).first();
      assert.ok(await motif.count(),"aromatic reference is explicitly identified as structural");
      assert.match(await panel.innerText(),lang==="es"?/referencia estructural/:/structural reference/);
      const button=panel.locator("button.reasoning-name-fragment-control").filter({hasText:lang==="es"?/Motivo estructural · 4-hidroxifenil/:/Structural motif · 4-hydroxyphenyl/});
      assert.equal(await button.count(),1,"the structural motif retains its molecular control");
      const details=button.locator("xpath=ancestor::details[1]");
      if(await details.count()&&!await details.evaluate(el=>el.open))await details.locator("summary").click();
      await button.focus();await button.press("Enter");
      const ring=graph.molecule.rings.find(r=>r.kind==="aromatic");
      await page.waitForFunction(ids=>ids.every(id=>document.querySelector('.molecule-stage [data-reasoning-atom="'+id+'"]')),ring.atomIds);
      assert.ok((await atoms(page)).length>=ring.atomIds.length);
      if(root)await page.locator(".molecule-stage").screenshot({path:root+"-"+lang+"-motif-molecule.png"});
     }
    }
   }
  }
 }
 if(process.env.A3_HF3_RESULTS){
  await mkdir(process.env.A3_HF3_RESULTS,{recursive:true});
  await writeFile(process.env.A3_HF3_RESULTS+"/"+phase+"-"+group+"-"+index+".json",
    JSON.stringify({id,smiles,name,availability:named?"simulated-name-service":"external-unavailable",observations},null,2));
 }
 }finally{await page.close();}
 },{timeout:600000});
}
