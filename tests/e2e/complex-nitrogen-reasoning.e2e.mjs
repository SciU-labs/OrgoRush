import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer, preview } from "vite";
import { acids, alcohols } from "../fixtures/multifunctional-reconciliation.mjs";
import { mapStructuralRegions } from "../../app/structural-derivation.ts";
import { reconcileSystematicName } from "../../app/validated-name-derivation.ts";
import { chromium } from "playwright";
import { moleculeFromSmiles,inspectSmilesStructure } from "../../app/openchemlib-adapter.ts";

const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
// The SMILES encounter order is the editor importer's ID order. Define
// expected regions independently of the name grammar and its isomorphism.
const cases=[
  ["fluoxetine","CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F","N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine",[
    ["suffix",[2],[[2,3]]],["parent",[3,4,5]],["n-alkyl",[1],[[1,2]]],["locant:parent:5:3",[5]],["phenyl",range(6,11),[[5,6]]],
    ["phenoxy",range(12,22),[[5,12]]],["phenoxy-aryl-core",range(12,18),[[5,12]]],["locant:phenoxy:16:4",[16]],
    ["phenoxy-ring-substituent",range(19,22),[[16,19]]],["phenoxy-ring-substituent-halogens",range(20,22),[[19,20],[19,21],[19,22]]]]],
  ["diphenhydramine","CN(C)CCOC(c1ccccc1)c1ccccc1","2-(diphenylmethoxy)-N,N-dimethylethan-1-amine",[
    ["n-alkyl",[1,3],[[1,2],[2,3]]],["diphenylmethoxy",range(6,19),[[5,6]]],["diphenylmethoxy-phenyl",range(8,19),[[7,8],[7,14]]]]],
  ["lidocaine","CCN(CC)CC(=O)Nc1c(C)cccc1C","2-(diethylamino)-N-(2,6-dimethylphenyl)acetamide",[
    ["suffix",[7,8,9]],["branch-0",[1,2,3,4,5],[[3,6]]],["branch-0-amino",[3],[[3,6]]],
    ["branch-0-amino-alkyl",[1,2,4,5],[[2,3],[3,4]]],["N-aryl",[10,11,12,13,14,15,16,17],[[9,10]]],
    ["amide-n-locant",[9]], ["*-ring-positions",[11,16]], ["*-ring-alkyl",[12,17],[[11,12],[16,17]]]]],
  ["paracetamol","CC(=O)Nc1ccc(O)cc1","N-(4-hydroxyphenyl)acetamide",[["suffix",[2,3,4]],["name:4-hydroxyphenyl",range(4,11)]]],
  ["dopamine","NCCc1ccc(O)c(O)c1","4-(2-aminoethyl)benzene-1,2-diol",[["aminoalkyl-amino",[1],[[1,2]]],["aminoalkyl",[1,2,3],[[3,4]]]]],
  ["ibuprofen","CC(C)Cc1ccc(C(C)C(=O)O)cc1","2-[4-(2-methylpropyl)phenyl]propanoic acid",[["suffix",[11,12,13]],["name:2-methylpropyl",range(1,4),[[4,5]]]]],
];
const newTargets=[
  [["group-0",[1,2,3,4,13],[[4,5]]]],
  [["group-0",range(1,8),[[7,9]]],["group-3-link",[5],[[5,6]]]],
  [["suffix",[12,13]],["group-3-link",[9],[[8,9]]]],
  [["group-3",range(1,4),[[4,5]]],["group-0-link",[9],[[9,10]]]],
  [["carboxyl-2",[7,8,9]],["suffix",[1,2,3,7,8,9,11,12,13]]],
  [["suffix",[1,2,3,7,8,9]]], [["suffix",[1,2,3,8,9,10]]],
  [["suffix",[1,2,3,7,8,9]]], [["carboxyl-1",[1,2,3]]], [["carboxyl-1",[1,2,3]]],
];
const priorityIds=["adrenalina","salbutamol","venlafaxina","metoprolol","citrico","malico","tartarico","glutarico","glutamico","metilbutanodioico"];
const extra=[...alcohols,...acids].map(([,name,smiles],i)=>[priorityIds[i],smiles,name,newTargets[i]]);
cases.push(...extra);
const spanishNames=[
  "3-fenil-N-metil-3-[4-(trifluorometil)fenoxi]propan-1-amina","2-(difenilmetoxi)-N,N-dimetiletan-1-amina",
  "2-(dietilamino)-N-(2,6-dimetilfenil)acetamida","N-(4-hidroxifenil)acetamida","4-(2-aminoetil)benceno-1,2-diol","ácido 2-[4-(2-metilpropil)fenil]propanoico",
];
spanishNames.push("4-[(1R)-1-hidroxi-2-(metilamino)etil]benceno-1,2-diol","4-[2-(terc-butilamino)-1-hidroxietil]-2-(hidroximetil)fenol","1-[2-(dimetilamino)-1-(4-metoxifenil)etil]ciclohexan-1-ol","1-[4-(2-metoxietil)fenoxi]-3-(propan-2-ilamino)propan-2-ol","ácido 2-hidroxipropano-1,2,3-tricarboxílico","ácido (2S)-2-hidroxibutanodioico","ácido (2R,3R)-2,3-dihidroxibutanodioico","ácido pentanodioico","ácido (2S)-2-aminopentanodioico","ácido 2-metilbutanodioico");
const tntSmiles="Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]",tntName="2-methyl-1,3,5-trinitrobenzene";
const tntGraph=moleculeFromSmiles(tntSmiles).molecule,tntProof=reconcileSystematicName(tntGraph,tntName);
assert.ok(tntProof);
const tntComponent=id=>tntProof.components.find(component=>component.id===id);
const tntSelection=id=>{const component=tntComponent(id);return [id,component.atomIds,
  component.bondIds.filter(([a,b])=>!component.atomIds.includes(a)||!component.atomIds.includes(b))];};
cases.push(["tnt",tntSmiles,tntName,[
  tntSelection("parent"),tntSelection("prefix-0"),tntSelection("prefix-1"),
  tntSelection("prefix-1-occurrence-0"),tntSelection("prefix-1-occurrence-1"),tntSelection("prefix-1-occurrence-2"),
]]);
cases.at(-1)[3].push(...tntComponent("parent").writtenLocants.map(({atomId,locant})=>[
  `locant:parent:${atomId}:${locant}`,[atomId],[]]));
spanishNames.push("2-metil-1,3,5-trinitrobenceno");
const bondKey=(a,b)=>[Math.min(a,b),Math.max(a,b)].join(":");
let server,browser,origin;
before(async()=>{
  const host={host:"127.0.0.1",port:0};
  if(process.env.ORGORUSH_BUILT_PAGES) {
    server=await preview({configFile:"vite.pages.config.ts",preview:host});
  } else {
    server=await createServer({configFile:"vite.pages.config.ts",server:host});
    await server.listen();
  }
  origin="http://127.0.0.1:"+server.httpServer.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE});
  if(process.env.ORGORUSH_SCREENSHOTS) await mkdir(process.env.ORGORUSH_SCREENSHOTS,{recursive:true});
});
after(async()=>{await browser?.close();await server?.close()});
for(const [index,[id,smiles,name,selections]] of cases.entries()) test(id+" has exact bilingual selections in both representations",async()=>{
  const graph=moleculeFromSmiles(smiles).molecule, formula=inspectSmilesStructure(smiles).formula;
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  const cdp=await page.context().newCDPSession(page);
  try {
    await page.addInitScript(()=>localStorage.setItem("hydrocarbonLab.guidedTour.v1","skipped"));
    await page.route("**/*",route=>{
      const url=new URL(route.request().url());
      if(url.origin===origin && !url.pathname.startsWith("/api/"))return route.continue();
      let data={};
      if(url.hostname==="pubchem.ncbi.nlm.nih.gov") {
        if(url.pathname.includes("/smiles/")&&url.pathname.includes("/cids/")){
          const queried=decodeURIComponent(url.pathname.split("/smiles/")[1].split("/cids/")[0]);
          const candidate=moleculeFromSmiles(queried);
          data={IdentifierList:{CID:candidate.ok&&mapStructuralRegions(candidate.molecule,graph,[])?[900000+index]:[]}};
        }
        if(url.pathname.includes("/property/"))data={PropertyTable:{Properties:[{CID:900000+index,IUPACName:name,IsomericSMILES:smiles,CanonicalSMILES:smiles,MolecularFormula:formula}]}};
        if(url.pathname.includes("/description/"))data={InformationList:{Information:[{Title:id}]}};
      }
      return route.fulfill({json:data,headers:{"access-control-allow-origin":"*"}});
    });
    await page.goto(origin+"/OrgoRush/es/",{waitUntil:"domcontentloaded",timeout:60000});
    await page.locator('[aria-controls="smiles-interop-panel"]').click();
    await page.locator("#smiles-text-input").fill(smiles);
    await page.locator("#smiles-interop-panel button[type=submit]").click();
    const panel=page.locator("#iupac-reasoning-content"),stage=page.locator(".molecule-stage");
    for(const language of ["es","en"]){
      await page.getByRole("button",{name:language==="es"?"Español":"English",exact:true}).click();
      await page.waitForFunction(n=>document.querySelector(".iupac-dock-name")?.textContent?.trim()===n,language==="es"?spanishNames[index]:name,{timeout:15000}).catch(async error=>{throw Error(`${id} (${language}) displayed: ${await page.locator(".iupac-dock-name").textContent()}`,{cause:error})});
      const toggle=page.locator(".reasoning-visibility-button");
      if(await toggle.getAttribute("aria-expanded")!=="true")await toggle.click();
      assert.equal(await panel.getAttribute("data-derivation-support"),"FULL");
      if(["tnt","lidocaine","fluoxetine"].includes(id)){
        const multiplicity=panel.locator('details[data-reasoning-rationale]').filter({hasText:"P-14.2.1"});
        assert.equal(await multiplicity.count(),1,`${id}/${language}: one normative multiplier rationale`);
        if(!await multiplicity.evaluate(node=>node.open))await multiplicity.locator("summary").click();
        const text=await multiplicity.innerText();
        assert.equal((text.match(/P-14\.2\.1/g)??[]).length,1,`${id}/${language}: no repeated reference`);
        if(id==="fluoxetine")assert.match(text,language==="es"?/átomos distintos de flúor.*interior/s:/distinct fluorine atoms.*inside/s);
        if(id==="lidocaine")assert.match(text,language==="es"?/2 ramas equivalentes de etilo.*2 ramas equivalentes de metilo/s:/2 equivalent ethyl branches.*2 equivalent methyl branches/s);
        if(id==="tnt")assert.match(text,language==="es"?/grupo nitro contado.*unión al padre/:/counted nitro group.*attachment to the parent/);
        await multiplicity.locator("summary").click();
      }
      if(id==="tnt"||id==="fluoxetine") {
        assert.equal(await panel.locator('li[id^="iupac-reasoning-step-"]').count(),id==="tnt"?7:8,
          `${id}/${language}: expected pedagogical stage count`);
      }
      if(id==="tnt"){
        const mappedLocants=panel.locator("li").filter({hasText:language==="es"
          ?"Los localizadores 1, 2, 3, 5 identifican posiciones de la estructura principal."
          :"The locants 1, 2, 3, 5 identify positions on the parent structure."});
        assert.equal(await mappedLocants.count(),1,`${language}: FULL parent-map decision generates the numbering explanation`);
        const rationale=mappedLocants.locator('details[data-reasoning-rationale]');
        assert.equal(await rationale.count(),1,`${language}: FULL parent-map decision has a normative rationale`);
        const rationaleIdentity=await rationale.evaluate(el=>({
          key:el.getAttribute("data-reasoning-rationale"),stepId:el.closest("li")?.id,
          summary:el.querySelector("summary")?.textContent?.trim(),open:el.open,
        }));
        const rationaleInstance=`${id}:${language}:${rationaleIdentity.stepId}`;
        await rationale.evaluate((el,instance)=>{el.dataset.e2eRationaleInstance=instance;},rationaleInstance);
        assert.equal(rationaleIdentity.stepId,await mappedLocants.getAttribute("id"),`${language}: rationale belongs to the mapped-locants stage`);
        assert.equal(rationaleIdentity.summary,language==="es"?"¿Por qué?":"Why?");
        const waitForRationaleState=open=>page.waitForFunction(({stepId,key,open})=>{
          const step=document.getElementById(stepId);
          const details=step?.querySelector("details[data-reasoning-rationale]");
          return details?.getAttribute("data-reasoning-rationale")===key&&details.open===open;
        },{stepId:rationaleIdentity.stepId,key:rationaleIdentity.key,open});
        // Native <details> preserves its open state when the same keyed stage
        // is localized. Normalize that retained state before testing opening.
        if(rationaleIdentity.open)await rationale.locator("summary").click();
        await waitForRationaleState(false);
        assert.equal(await rationale.evaluate(el=>el.open),false,`${language}: rationale is closed immediately before the opening click`);
        await rationale.locator("summary").click();
        await waitForRationaleState(true);
        assert.equal(await rationale.evaluate(el=>el.open),true,`${language}: the same rationale element is open after the click`);
        assert.equal(await rationale.evaluate((el,instance)=>el.dataset.e2eRationaleInstance===instance,rationaleInstance),true,
          `${language}: the original rationale DOM element remains attached`);
        assert.match(await rationale.innerText(),/P-14\.3\.1.*P-14\.3\.2/);
      }
      if(id==="lidocaine") assert.equal(await panel.locator('li[id^="iupac-reasoning-step-"]').count(),6,
        `${id}/${language}: preserve the six established stages`);
      if(id==="lidocaine"||id==="ibuprofen"){
        const numberingStage=panel.locator('li[data-reasoning-role="numbering"]');
        assert.equal(await numberingStage.count(),1,`${id}/${language}: one semantically assigned numbering stage`);
        assert.equal(await panel.locator('li[data-reasoning-role="parent"]').count(),1,
          `${id}/${language}: parent selection remains in its own stage`);
        assert.doesNotMatch(await numberingStage.innerText(),/P-44\./,
          `${id}/${language}: parental-selection rationale is not duplicated in numbering`);
      }
      if(id==="lidocaine"){
        const explanation=await panel.innerText();
        assert.match(explanation,language==="es"?/amida.*prioridad sobre la amina.*amina terciaria.*dos grupos etilo.*nitrógeno amídico.*metilos/s:/Amide.*priority over the amine.*tertiary amine.*two ethyl groups.*amide N.*methyl groups/s);
        assert.doesNotMatch(explanation,/cadena\(s\)|unión\(es\)|verified parent|progenitor verificado|validated suffix|sufijo validado|Rama nitrogenada/i);
        assert.equal(await panel.locator('strong:text-is("Further substituent details"),strong:text-is("Detalle de los sustituyentes")').count(),0,
          "lidocaine nested details are integrated with substituents");
        assert.doesNotMatch(explanation,/connected fragment|fragmento conectado|validated|verificad[oa]s? por el motor|Structural reference|Referencia estructural/i);
        if(language==="es")assert.equal((explanation.match(/La amida es la función principal/g)??[]).length,1);
        assert.equal((explanation.match(language==="es"?/La cadena más larga que contiene el carbonilo de la amida tiene 2 carbonos/g:/The longest chain containing the amide carbonyl has 2 carbons/g)??[]).length,1);
        const substituentTitle=language==="es"?"Sustituyentes y localizadores":"Substituents and locants";
        const rationale=panel.locator("li").filter({hasText:substituentTitle}).locator('details[data-reasoning-rationale]');
        assert.equal(await rationale.count(),1,`${language}: one rationale details element belongs to the substituent stage`);
        await rationale.locator("summary").click();
        const advancedExplanation=await rationale.innerText();
        assert.match(advancedExplanation,language==="es"?
          /multiplicador di- cuenta 2 ramas equivalentes de etilo.*mismo átomo de nitrógeno/s:
          /multiplier di- counts 2 equivalent ethyl branches.*same nitrogen atom/s);
        assert.match(advancedExplanation,language==="es"?
          /multiplicador di- cuenta 2 ramas equivalentes de metilo, una en cada una de las posiciones 2, 6 del anillo/s:
          /multiplier di- counts 2 equivalent methyl branches, one at each of positions 2, 6 of the attached ring/s);
        assert.match(advancedExplanation,language==="es"?
          /localizadores internos 2, 6 identifican las posiciones del anillo/s:
          /internal locants 2, 6 identify the mapped ring positions/s);
        if(language==="es"&&process.env.ORGORUSH_LIDOCAINE_TEXT)await writeFile(process.env.ORGORUSH_LIDOCAINE_TEXT,explanation,"utf8");
      }
      for(const [mode,buttonIndex] of [["semi",0],["skeletal",2]]){
        const modeButton=page.locator(".view-mode-switch button").nth(buttonIndex);
        await modeButton.click(); assert.equal(await modeButton.getAttribute("aria-pressed"),"true");
        await page.locator(mode==="semi"?".semi-developed-view .semi-developed-node":".skeletal-view .skeletal-node").first().waitFor({state:"attached"});
        await page.waitForFunction(()=>{
          const panel=document.querySelector("#iupac-reasoning-content");
          return panel?.getAttribute("data-reasoning-visual-ready")==="true"
            &&panel.querySelectorAll(".reasoning-name-fragment-control").length>0;
        });
        await stage.scrollIntoViewIfNeeded();
        const clip=await stage.evaluate(el=>{
          const {x,y,width,height}=el.getBoundingClientRect();
          return {x:x+scrollX,y:y+scrollY,width,height,scale:1};
        });
        assert.equal(await stage.locator(".stage-legend span").first().innerText(),["adrenalina","salbutamol","venlafaxina","tnt","dopamine"].includes(id)?(language==="es"?"Anillo principal":"Parent ring"):(language==="es"?"Cadena principal":"Parent chain"));
        for(const [semantic,atoms,extra=[]] of selections){
          const selector=semantic==="N-aryl"?'[data-name-fragment^="branch-"]'
            :semantic==="amide-n-locant"?'[data-name-fragment^="amide-n-locant:branch-"]'
            :semantic.startsWith("*")?'[data-name-fragment$="'+semantic.slice(1)+'"]':'[data-name-fragment="'+semantic+'"]';
          const visibleName=semantic==="N-aryl"?(language==="es"?"N-(2,6-dimetilfenil)":"N-(2,6-dimethylphenyl)"):undefined;
          const byMeaning=(scope)=>visibleName?scope.locator(selector).filter({hasText:visibleName}):scope.locator(selector);
          // Target the chemical explanation; the alphabetical recap and the
          // parent numbering step can legitimately cite the same group again.
          const step=panel.locator("li").filter({has:byMeaning(page)}).filter({hasNot:page.locator('strong:text-is("Alphabetical order"),strong:text-is("Orden alfabético")')}).first();
          const control=byMeaning(step);assert.equal(await control.count(),1,semantic+" available="+JSON.stringify(await panel.locator("[data-name-fragment]").evaluateAll(nodes=>nodes.map(node=>node.getAttribute("data-name-fragment")))));
          const disclosure=control.locator('xpath=ancestor::details[@data-numbering-support]');
          if(await disclosure.count() && !await disclosure.evaluate(node=>node.open))await disclosure.locator('summary').press('Enter');
          assert.match(await control.getAttribute("aria-label")??"",/Highlight in the molecule|Resaltar en la molécula/,
            semantic+" is backed by an available visual target");
          assert.equal(await panel.getAttribute("data-reasoning-visual-ready"),"true","visual interaction is ready before activation");
          assert.equal(await control.isDisabled(),false,"visual target is available before activation");
          const targetIdentity=await control.evaluate(el=>{
            const stepId=el.closest("li")?.id;
            return {fragmentId:el.getAttribute("data-name-fragment"),stepId,
              stepKey:stepId?.replace(/^iupac-reasoning-step-/i,"")};
          });
          assert.ok(targetIdentity.fragmentId&&targetIdentity.stepId&&targetIdentity.stepKey,semantic+" has a stable fragment and stage identity");
          // Locator.click re-resolves after React replaces controls during a
          // representation change. Read the evidence in the same browser
          // evaluation that observes the selected control and its overlay.
          await control.click();
          const snapshot=await page.waitForFunction(({fragmentId,stepId,stepKey})=>{
            const panel=document.querySelector("#iupac-reasoning-content");
            const stage=document.querySelector(".molecule-stage");
            const selector='[data-name-fragment="'+CSS.escape(fragmentId)+'"][aria-pressed="true"]';
            const selected=panel?.querySelector(selector),overlay=stage?.querySelector(".reasoning-visual-overlay");
            if(!selected||selected.closest("li")?.id!==stepId||!overlay
              ||overlay.getAttribute("data-reasoning-step")!==stepKey)return false;
            return {
              atoms:[...overlay.querySelectorAll("[data-reasoning-atom]")].map(n=>+n.dataset.reasoningAtom).sort((a,b)=>a-b),
              bonds:[...overlay.querySelectorAll("[data-reasoning-bond]")].map(n=>n.dataset.reasoningBond.split(":").map(Number).sort((a,b)=>a-b).join(":")).sort(),
            };
          },targetIdentity,{timeout:4000}).catch(async error=>{
            throw Error("No active overlay for "+semantic+"; live controls="
              +await control.count()
              +"; selected="+await control.getAttribute("aria-pressed")
              +"; overlay="+await stage.locator(".reasoning-visual-overlay").count()
              +"; ready="+await panel.getAttribute("data-reasoning-visual-ready")
              +"; button="+JSON.stringify(await control.evaluate(el=>({disabled:el.disabled,label:el.getAttribute("aria-label"),fragment:el.getAttribute("data-name-fragment"),step:el.closest("li")?.id}))),{cause:error});
          });
          const actual=await snapshot.jsonValue();
          await snapshot.dispose();
          assert.deepEqual(actual.atoms,[...atoms].sort((a,b)=>a-b),semantic);
          const bonds=graph.bonds.filter(([a,b])=>atoms.includes(a)&&atoms.includes(b)).concat(extra);
          assert.deepEqual(actual.bonds,[...new Set(bonds.map(([a,b])=>bondKey(a,b)))].sort(),semantic);
          const captureTnt=new Set(["parent","prefix-0","prefix-1","prefix-1-occurrence-0",...selections.filter(([target])=>target.startsWith("locant:parent:")).map(([target])=>target)]);
          const captureLidocaine=new Set(["branch-0-amino","N-aryl","amide-n-locant","*-ring-alkyl"]);
          const shouldCapture=id==="tnt"?captureTnt.has(semantic):id==="lidocaine"?captureLidocaine.has(semantic):semantic===selections.at(-1)[0];
          if(process.env.ORGORUSH_SCREENSHOTS && shouldCapture){
            // Avoid Locator.screenshot's scroll and font-stability waits
            // between activation and capture. Reacquire if rendering the
            // frame exceeded the normal lifetime of the selection.
            let frame;
            for(let attempt=0;attempt<3 && !frame;attempt++){
              await control.click();
              await page.waitForFunction(({fragmentId,stepId,stepKey})=>{
                const selected=document.querySelector('#iupac-reasoning-content [data-name-fragment="'+CSS.escape(fragmentId)+'"][aria-pressed="true"]');
                const overlay=document.querySelector(".molecule-stage .reasoning-visual-overlay");
                return Boolean(selected&&selected.closest("li")?.id===stepId&&overlay
                  &&overlay.getAttribute("data-reasoning-step")===stepKey);
              },targetIdentity,{timeout:2000});
              const {data}=await cdp.send("Page.captureScreenshot",{format:"png",clip,captureBeyondViewport:true});
              if(await control.getAttribute("aria-pressed")==="true")frame=Buffer.from(data,"base64");
            }
            assert.ok(frame,"capture during the highlight: "+id+" "+language+" "+mode+" "+semantic);
            await writeFile(process.env.ORGORUSH_SCREENSHOTS+"/"+id+(["tnt","lidocaine"].includes(id)?"-"+semantic.replaceAll(":","-").replaceAll("*","all"):"")+"-"+language+"-"+mode+".png",frame);
          }
        }
      }
    }
  }finally{await page.close()}
});
