import {integrateLocalCoverage} from "../app/local-coverage-pedagogy.ts";
import {projectNameConstruction} from "../app/name-centered-reasoning.ts";
import assert from "node:assert/strict";
import {test} from "node:test";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {reconcileSystematicName,presentValidatedSystematicName} from "../app/validated-name-derivation.ts";
import {buildValidatedPriorityReasoning} from "../app/reasoning-derivation-adapter.ts";
import {buildStructuralPriorityReasoning} from "../app/reasoning-derivation-adapter.ts";
import {deriveStructuralComponents} from "../app/structural-derivation.ts";
import {parentSkeletonExplanation} from "../app/name-construction-pedagogy.ts";
import {cases as hydroxyCases} from "./fixtures/a3-hf1-cases.mjs";
import {primary,general,reserve,regression} from "./fixtures/a3-hf2-cases.mjs";
import {buildReasoningNameLinkParts} from "../app/reasoning-name-links.ts";
import {renderPedagogicalDecisionPlan} from "../app/pedagogical-decision-model.ts";

test("a reconciled parent explains its written root in the displayed lesson",()=>{
  const graph=moleculeFromSmiles("CC(O)CC(=O)O").molecule;
  const derivation=reconcileSystematicName(graph,"3-hydroxybutanoic acid");
  assert.equal(derivation?.status,"FULL");
  const model=buildValidatedPriorityReasoning({graph,derivation,language:"en",
    profile:"blue-book-2013",activeName:derivation.name});
  const parent=model.steps.find(step=>step.semanticRole==="parent");
  assert.match(parent?.explanation??"",/root.*but-|but-.*root/i);
});

test("mapped parent facts do not repeat chain length across shared presentation routes",()=>{
  for(const [smiles,name,count,root] of [
    ["CC(O)CC(=O)O","3-hydroxybutanoic acid",4,"but"],
    ["COCCc1ccc(OCC(O)CNC(C)C)cc1","1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol",3,"prop"],
  ]) for(const language of ["en","es"]){
    const graph=moleculeFromSmiles(smiles).molecule,derivation=reconcileSystematicName(graph,name);
    assert.equal(derivation?.status,"FULL",name);
    const model=buildValidatedPriorityReasoning({graph,derivation,language,profile:"blue-book-2013",activeName:name});
    const text=model.steps.find(s=>s.semanticRole==="parent")?.explanation??"";
    assert.equal((text.match(new RegExp(`${count}(?:-carbon| carbons?| carbonos?)`,"g"))??[]).length,1,`${name} ${language}`);
    assert.match(text,new RegExp(root+"-"));
    assert.match(text,/single|simples/);
  }
});

test("polycarboxylic parent evidence states the chain and root once in each language",()=>{
  for(const [smiles,en,es] of [
    ["O=C(O)CC(=O)O","propanedioic acid","ácido propanodioico"],
    ["O=C(O)CCC(=O)O","butanedioic acid","ácido butanodioico"],
    ["O=C(O)CCCC(=O)O","pentanedioic acid","ácido pentanodioico"],
  ]) for(const [language,name] of [["en",en],["es",es]]){
    const graph=moleculeFromSmiles(smiles).molecule,derivation=reconcileSystematicName(graph,name);
    assert.equal(derivation?.status,"FULL",name);
    const model=buildValidatedPriorityReasoning({graph,derivation,language,profile:"blue-book-2013",activeName:name});
    const parent=model.steps.find(s=>s.semanticRole==="parent");
    assert.ok(parent,name);
    assert.equal((parent.explanation.match(/\broot\b|raíz/g)??[]).length,1,name);
    assert.match(parent.explanation,/both terminal carboxyl|dos carbonos carboxílicos terminales/,name);
  }
});

test("primary lessons retain the chemical facts needed to assemble complex names",()=>{
  const cases=[
    ["O=C(O)CCC(=O)O","butanedioic acid",[/4 carbon/,/both terminal carboxyl/,/but-/]],
    ["CC(C)Cc1ccc(C(C)C(=O)O)cc1","2-[4-(2-methylpropyl)phenyl]propanoic acid",
      [/three-carbon parent/,/parent C2/,/C2.*independent|independent.*C2/,/position 2/]],
    ["COCCc1ccc(OCC(O)CNC(C)C)cc1","1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol",
      [/3 carbons/,/root is prop-/,/C1.*C4/,/C2 of the 2-methoxyethyl/,/amine nitrogen/,/alphabetically/]],
  ];
  for(const [smiles,name,facts] of cases){
    const graph=moleculeFromSmiles(smiles).molecule, derivation=reconcileSystematicName(graph,name);
    assert.equal(derivation?.status,"FULL",name);
    const model=buildValidatedPriorityReasoning({graph,derivation,language:"en",profile:"blue-book-2013",activeName:name});
    const primary=model.steps.map(s=>s.explanation).join(" ");
    const advanced=model.steps.map(s=>s.advancedExplanation??"").join(" ");
    for(const fact of facts)assert.match(primary,fact,name);
    if(name.includes("methylpropyl")||name.includes("methoxyethyl"))
      assert.match(advanced,/P-29/,name);
  }
});

test("nested substituent stages retain their internal scopes and summarize later attachment",()=>{
  for(const [smiles,name] of [
    ["CC(C)Cc1ccc(C(C)C(=O)O)cc1","2-[4-(2-methylpropyl)phenyl]propanoic acid"],
    ["COCCc1ccc(OCC(O)CNC(C)C)cc1","1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol"],
  ]){
    const graph=moleculeFromSmiles(smiles).molecule, derivation=reconcileSystematicName(graph,name);
    assert.equal(derivation?.status,"FULL");
    for(const language of ["en","es"]){
      const model=buildValidatedPriorityReasoning({graph,derivation,language,profile:"blue-book-2013",activeName:name});
      const root=derivation.components.find(c=>c.role==="substituent"&&c.parentId==="parent"
        &&derivation.components.some(child=>child.parentId===c.id));
      const stage=model.steps.find(s=>s.componentIds.includes(root.id)&&s.decisionIds?.includes("substituent-composition:"+root.id));
      assert.ok(stage,language);
      assert.match(stage.explanation,language==="en"?/attaches at parent|attaches to the parent/:/se une a|se une al/);
      assert.ok(stage.advancedExplanation?.length);
      assert.ok(model.steps.some(s=>s.semanticRole==="numbering"));
      assert.ok(model.steps.some(s=>s.semanticRole==="stereo"&&/unspecified|sin especificar|no especificad/i.test(s.explanation)));
    }
  }
});

test("local skeleton evidence does not assert parent preference",()=>{
  const graph=moleculeFromSmiles("CC(C)CC").molecule;
  const ids=graph.atoms.filter(a=>a.element==="C").slice(0,2).map(a=>a.id);
  const fact=parentSkeletonExplanation(graph,ids);
  assert.ok(fact);
  assert.doesNotMatch(fact.en,/preferred|parent|root/);
  assert.equal(parentSkeletonExplanation(graph,[...ids,ids[0]]),undefined);
  const disconnected=graph.atoms.filter(a=>!ids.includes(a.id)).at(-1);
  assert.equal(parentSkeletonExplanation(graph,[ids[0],disconnected.id]),undefined);
});

test("partial aromatic structure retains local evidence without a verified name",()=>{
  const graph=moleculeFromSmiles("CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F").molecule;
  const derivation=deriveStructuralComponents(graph,"unverified");
  assert.equal(derivation.status,"PARTIAL");
  for(const language of ["en","es"]){
    const model=buildStructuralPriorityReasoning({graph,derivation,language});
    assert.ok(model.steps.length);
    assert.ok(model.steps.every(step=>step.source!=="FULL"));
    assert.ok(model.steps.some(step=>step.target?.atomIds.length || Object.keys(step.fragmentTargets).length));
  }
});

test("criterion evidence with written components remains scoped without hiding a decisive comparison",()=>{
  const decision=(id,kind,result,scope)=>({id,kind,result,numberingScope:scope,family:"test",rule:"test",
    evidenceSource:"graph",atomIds:[],bondIds:[],locants:[],nameFragments:[],dependsOn:[],verification:"verified",
    explanation:{en:id,es:id}});
  const ds=[decision("parent","parent-recognition","selected","parent"),
    decision("tie","numbering-orientation","criterion-tie","parent"),
    decision("choice","numbering-orientation","criterion-decisive","parent"),
    decision("nested","numbering-orientation","criterion-decisive","branch")];
  const plan=ds.map(d=>({id:d.id,title:{en:d.id,es:d.id},decisionIds:[d.id],componentIds:[d.id]}));
  const result=renderPedagogicalDecisionPlan(ds,plan,"en");
  assert.equal(result.length,3);
  assert.ok(result[0].componentIds.includes("tie"));
  assert.ok(result[0].decisionIds.includes("tie"));
  assert.deepEqual(result.slice(1).map(s=>s.explanation),["choice","nested"]);
});

test("decisive and written numbering evidence cannot be folded into optional ties",()=>{
  for(const language of ["en","es"]){
    const decision=(id,result,numberingPresentation,nameFragments=[])=>({
      id,kind:id==="parent"?"parent-recognition":"numbering-orientation",result,numberingPresentation,
      numberingScope:"parent",family:"test",rule:"test",evidenceSource:"graph",atomIds:[],bondIds:[],
      locants:[],nameFragments,dependsOn:[],verification:"verified",explanation:{en:id,es:id}});
    const ds=[decision("parent","recognized"),decision("tie","criterion-tie","criterion-evidence"),
      decision("decisive","criterion-decisive","criterion-evidence"),
      decision("written","criterion-tie","equivalent",["2"])];
    const plan=ds.map(d=>({id:d.id,title:{en:d.id,es:d.id},decisionIds:[d.id],componentIds:[d.id]}));
    const steps=renderPedagogicalDecisionPlan(ds,plan,language);
    assert.deepEqual(steps.map(s=>s.explanation),["parent","decisive","written"]);
    assert.match(steps[0].advancedExplanation,/tie/);
  }
});

test("final lesson targets remain inside the graph across chemical families",t=>{
  const cases=[
    ["CCC(C)CCC","3-methylhexane","3-metilhexano"],
    ["CC=CCCC","hex-2-ene","hex-2-eno"],
    ["CC(O)C","propan-2-ol","propan-2-ol"],
    ["CC(O)CC(=O)O","3-hydroxybutanoic acid","ácido 3-hidroxibutanoico"],
    ["O=C(Oc1ccccc1)c1ccccc1","phenyl benzoate","benzoato de fenilo"],
    ["CCCN(C)CC","N-ethyl-N-methylpropan-1-amine","N-etil-N-metilpropan-1-amina"],
    ["O1CCNCC1","morpholine","morfolina"],
    ["O=C(O)CCC(=O)O","butanedioic acid","ácido butanodioico"],
    ["CC(=O)OCC","ethyl acetate","acetato de etilo"],
    ["CC(=O)CC","butan-2-one","butan-2-ona"],
    ["Oc1ccccc1","phenol","fenol"],
    ["O=C(O)COc1ccc(Cl)cc1Cl","2-(2,4-dichlorophenoxy)acetic acid","ácido 2-(2,4-diclorofenoxi)acético"],
    ["OCCOc1ccccc1","2-phenoxyethan-1-ol","2-fenoxietan-1-ol"],
    ["CC(C)Cc1ccc(C(C)C(=O)O)cc1","2-[4-(2-methylpropyl)phenyl]propanoic acid","ácido 2-[4-(2-metilpropil)fenil]propanoico"],
    ["COCCc1ccc(OCC(O)CNC(C)C)cc1","1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol","1-[4-(2-metoxietil)fenoxi]-3-(propan-2-ilamino)propan-2-ol"],
    ["C/C=C/C","(E)-but-2-ene","(E)-but-2-eno"],
    ["C/C=C\\C","(Z)-but-2-ene","(Z)-but-2-eno"],
    ["C[C@@H](O)CC","(R)-butan-2-ol","(R)-butan-2-ol"],
  ];
  // Direct name reconciliation is narrower than the app's naming pipeline.
  // A null entry explicitly records that limitation for each literal spelling.
  const supported=new Map([
    ["3-hydroxybutanoic acid",["FULL",null]],
    ["butanedioic acid",["FULL","FULL"]],
    ["phenol",["FULL",null]],
    ["2-[4-(2-methylpropyl)phenyl]propanoic acid",["FULL","FULL"]],
    ["1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol",["FULL","FULL"]],
  ]);
  const unsupported=new Set(["3-methylhexane","hex-2-ene","propan-2-ol","phenyl benzoate",
    "N-ethyl-N-methylpropan-1-amine","morpholine","ethyl acetate","butan-2-one",
    "2-(2,4-dichlorophenoxy)acetic acid","2-phenoxyethan-1-ol","(E)-but-2-ene",
    "(Z)-but-2-ene","(R)-butan-2-ol"]);
  for(const [smiles,en,es] of cases){
    assert.ok(supported.has(en)!==unsupported.has(en),`Declare one outcome for ${en}`);
    const parsed=moleculeFromSmiles(smiles);
    assert.ok(parsed.ok,smiles);
    const graph=parsed.molecule;
    for(const [index,name] of [en,es].entries()){
      const derivation=reconcileSystematicName(graph,name);
      const expected=(supported.get(en)??[null,null])[index];
      assert.equal(derivation?.status??null,expected,`${smiles} / ${name}: direct reconciliation`);
      if(expected===null)continue; // Explicitly unsupported by the direct reconciler.
      for(const language of ["en","es"]) for(const profile of ["blue-book-2013","iupac-1979-legacy"]){
        const model=buildValidatedPriorityReasoning({graph,derivation,language,profile,activeName:name});
        assert.ok(model.steps.length,smiles);
        for(const step of model.steps){
          for(const target of [step.target,...Object.values(step.fragmentTargets??{})].filter(Boolean)){
            assert.ok(target.atomIds.every(id=>graph.atoms.some(a=>a.id===id)),smiles);
            assert.ok(target.bondIds.every(([a,b])=>graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)),smiles);
          }
        }
      }
    }
  }
});

test("reconciled family lessons retain literal links and graph provenance",()=>{
  const full=new Set(["reference-R","reference-S","reference-unspecified","phenol","mixed-hydroxy",
    "adrenaline","naphthol","metoprolol","fluoxetine","ibuprofen","testosterone","reserve-1",
    "N-methylacetamide","1,3,5-trichlorobenzene","paracetamol","caffeine","N,N-dimethylacetamide",
    "N-ethylacetamide","aspirin","naphthalen-2-ol","R","S","unspecified","4-(2-hydroxyethyl)phenol"]);
  const unsupported=new Set(["benzene-1,2-diol","benzene-1,3-diol","benzene-1,2,3-triol",
    "phenylethanol","noradrenaline","butanol-R","reserve-2","reserve-3","reserve-4","methoxyethane",
    "N-ethyl-N-methylpropan-1-amine","ethyl acetate","acetic acid","1-ethyl-3-methylpiperidine",
    "pyridine","morpholine","4-nitrophenol","ethyl propyl ether","diethylamine","isopropyl acetate",
    "tetrahydrofuran","piperazine","N-methylpiperidine","dinitrophenol","2-methoxybutane",
    "methyl propanoate","3-nitrophenol","TNT"]);
  let lessons=0, linked=0;
  for(const [id,smiles,name] of [...hydroxyCases.map(({id,smiles,name})=>[id,smiles,name]),...primary,...general,...reserve,...regression]){
    const graph=moleculeFromSmiles(smiles).molecule;
    const proof=reconcileSystematicName(graph,name);
    assert.ok(full.has(id)!==unsupported.has(id),`Declare one outcome for ${id}`);
    const expected=full.has(id)?"FULL":null;
    assert.equal(proof?.status??null,expected,`${id}: direct reconciliation capability`);
    if(expected===null) continue; // Literal name is outside the direct reconciler.
    for(const language of ["en","es"]){
      const display=presentValidatedSystematicName(proof,language).name;
      const localized=reconcileSystematicName(graph,display)??proof;
      const model=buildValidatedPriorityReasoning({graph,derivation:localized,language,activeName:display,
        profile:"blue-book-2013"});
      const fragments=Object.fromEntries(model.steps.filter(s=>s.fragments).map(s=>[s.number,s.fragments]));
      const links=buildReasoningNameLinkParts(display,fragments,model.steps);
      assert.equal(links.map(l=>l.text).join(""),display,id);
      for(const link of links.filter(l=>l.stepNumber)){
        assert.ok(model.steps.some(s=>s.number===link.stepNumber),id);
        assert.ok((link.atomIds??[]).every(a=>graph.atoms.some(b=>a===b.id)),id);
        assert.ok((link.bondIds??[]).every(([a,b])=>graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)),id);
        linked++;
      }
      if(model.coverage?.coverage==="complete")
        assert.deepEqual(model.coverage.primaryCompleteness?.missing??[],[],id);
      lessons++;
    }
  }
  assert.ok(lessons>=30);
  assert.ok(linked>=30);
});


test("secondary alkyl ester names require the oxygen-bound middle carbon",()=>{
  for(const [name,language] of [["propan-2-yl acetate","en"],["acetato de propan-2-ilo","es"]]){
    const graph=moleculeFromSmiles("CC(=O)OC(C)C").molecule;
    const steps=[{number:"01",title:"Function",explanation:"Function",fragmentTargets:{},source:"local",componentIds:[]},
      {number:"02",title:"Parent",semanticRole:"parent",explanation:"Parent",fragmentTargets:{},source:"local",componentIds:[]}];
    integrateLocalCoverage(steps,graph,graph.atoms.map(a=>a.id),new Map(),name,language);
    const result=projectNameConstruction({steps,links:[],name,graph,language,allowEster:true});
    assert.match(result.steps.find(s=>s.number==="ester-organyl")?.explanation??"",/middle carbon|carbono central/);
    assert.equal(result.links.map(l=>l.text).join(""),name);
  }
});
