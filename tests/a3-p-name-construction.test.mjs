import assert from "node:assert/strict";
import test from "node:test";
import { integrateLocalCoverage } from "../app/local-coverage-pedagogy.ts";
import { projectNameConstruction } from "../app/name-centered-reasoning.ts";
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { reasoningFragmentId } from "../app/reasoning-visual-targets.ts";
import { deriveStructuralComponents } from "../app/structural-derivation.ts";
import { buildStructuralPriorityReasoning } from "../app/reasoning-derivation-adapter.ts";

const step = (number, overrides = {}) => ({
  number, title: "Evidence", explanation: "Verified evidence.", fragmentTargets: {},
  source: "local", componentIds: [], ...overrides,
});

test("only verified unlinked equivalent numbering can move to supporting evidence",()=>{
  const graph=moleculeFromSmiles("CC(O)C").molecule;
  const parent=step("02",{semanticRole:"parent"});
  const base=step("03",{semanticRole:"numbering",orientationTie:"equivalent",numberingComparisonComplete:true,
    explanation:"Both ends give C2.",numberingDecisions:[{
      id:"numbering.principal-function",kind:"numbering-orientation",result:"criterion-tie",
      numberingScope:"parent",locants:[2],atomIds:[2],bondIds:[],nameFragments:[],verification:"verified"}]});
  const project=(numbering,links,enabled=true)=>projectNameConstruction({
    steps:[parent,numbering,step("01")],links,name:"propan-2-ol",graph,language:"en",
    allowEster:false,foldEquivalentNumbering:enabled});
  const link=[{text:"2-ol",stepNumber:"01",relatedStepNumbers:["03"],atomIds:[2,3],
    contributions:[{role:"suffix",group:"alcohol",atomIds:[2,3]}]}];
  assert.equal(project(base,link).steps[1].purpose,"chemical-evidence");
  assert.match(project(base,link).steps[0].explanation,/Both ends/);
  assert.notEqual(project({...base,orientationTie:"unresolved"},link).steps[1].purpose,"chemical-evidence");
  assert.notEqual(project({...base,orientationTie:"unresolved"},[]).steps[1].purpose,"chemical-evidence");
  assert.notEqual(project(base,[]).steps[1].purpose,"chemical-evidence");
  assert.notEqual(project({...base,numberingComparisonComplete:false},link).steps[1].purpose,"chemical-evidence");
  assert.notEqual(project(base,[{text:"2-methyl",stepNumber:"01",relatedStepNumbers:["03"],atomIds:[2]}]).steps[1].purpose,"chemical-evidence");
  assert.notEqual(project(base,[{text:"2",stepNumber:"03"}]).steps[1].purpose,"chemical-evidence");
  assert.notEqual(project({...base,numberingDecisions:[{result:"criterion-decisive"}]},link).steps[1].purpose,"chemical-evidence");
  assert.notEqual(project(base,link,false).steps[1].purpose,"chemical-evidence");
  // The older projection is retained when the active profile does not
  // enable equivalent-numbering folding.
  assert.equal(project({...base,orientationTie:"unresolved"},[],false).steps[1].purpose,"chemical-evidence");
});

test("an unrelated numbered name fragment cannot justify folding a different numbering scope",()=>{
  const graph=moleculeFromSmiles("CC(O)C").molecule;
  const parent=step("02",{semanticRole:"parent"});
  const numbering=step("03",{semanticRole:"numbering",orientationTie:"equivalent",numberingComparisonComplete:true,
    numberingDecisions:[{id:"numbering.principal-function",kind:"numbering-orientation",
      result:"criterion-tie",numberingScope:"parent",locants:[2],atomIds:[2],bondIds:[],verification:"verified"}]});
  const other=step("04");
  const result=projectNameConstruction({steps:[parent,numbering,other],
    links:[{text:"4-methyl",stepNumber:"04",atomIds:[1]}],name:"4-methylpropan-2-ol",
    graph,language:"en",allowEster:false,foldEquivalentNumbering:true});
  assert.notEqual(result.steps[1].purpose,"chemical-evidence");
});

test("numbering folds only when each tied criterion has a matching graph-backed written locant",()=>{
  const graph=moleculeFromSmiles("C/C=C/C").molecule;
  const d={id:"numbering.multiple-bonds",kind:"numbering-orientation",result:"criterion-tie",
    numberingScope:"parent",locants:[2],atomIds:[2,3],bondIds:[[2,3]],nameFragments:[],verification:"verified"};
  const parent=step("02",{semanticRole:"parent"});
  const numbering=step("03",{semanticRole:"numbering",orientationTie:"equivalent",numberingComparisonComplete:true,numberingDecisions:[d]});
  const written=step("07");
  const link={text:"2-ene",stepNumber:"07",atomIds:[2,3],bondIds:[[2,3]],locant:2,semanticId:"unsaturation:double:2"};
  const project=(decision,part)=>projectNameConstruction({steps:[parent,{...numbering,numberingDecisions:[decision]},written],
    links:[part],name:"but-2-ene",graph,language:"en",allowEster:false,foldEquivalentNumbering:true}).steps[1].purpose;
  assert.equal(project(d,link),"chemical-evidence");
  assert.notEqual(project(d,{...link,atomIds:[1],bondIds:[[1,2]]}),"chemical-evidence");
  assert.notEqual(project(d,{...link,bondIds:[[1,2]]}),"chemical-evidence");
  assert.notEqual(project({...d,numberingScope:"branch"},link),"chemical-evidence");
  assert.notEqual(project({...d,result:"criterion-decisive"},link),"chemical-evidence");
  assert.notEqual(project({...d,nameFragments:["2"]},link),"chemical-evidence");
  assert.notEqual(project(d,{...link,locant:3}),"chemical-evidence");
});

test("coincident targets with different stereochemical meanings remain selectable", () => {
  const { molecule: graph } = moleculeFromSmiles("CC(O)C");
  const descriptor = { text: "2R", kind: "stereo", label: "R", semanticId: "descriptor", atomIds: [3] };
  const center = { text: "C2", kind: "stereo", label: "center", semanticId: "stereo-center:3",
    structuralReference: "stereogenic-center", atomIds: [3] };
  const target = { stepNumber: "04", atomIds: [3], bondIds: [], locants: [] };
  const input = step("04", { semanticRole: "stereo", fragments: { ...descriptor, additionalFragments: [center] },
    fragmentTargets: { [reasoningFragmentId("04", descriptor)]: target, [reasoningFragmentId("04", center)]: target } });
  const result = projectNameConstruction({ steps: [input], links: [], name: "(2R)-propan-2-ol", graph,
    language: "en", allowEster: false });
  assert.deepEqual([result.steps[0].fragments, ...result.steps[0].fragments.additionalFragments]
    .map(part => part.semanticId), ["descriptor", "stereo-center:3"]);
});

test("the decision to omit an unambiguous locant stays in the name lesson", () => {
  const { molecule: graph } = moleculeFromSmiles("CCO");
  for (const [language, explanation] of [
    ["es", "El localizador 1 se omite porque su posición es inequívoca."],
    ["en", "Locant 1 is omitted because its position is unambiguous."],
  ]) {
    const input = step("03", { semanticRole: "numbering", explanation });
    const result = projectNameConstruction({ steps: [input], links: [], name: "ethanol", graph, language, allowEster: false });
    assert.equal(result.steps[0].purpose, "naming-decision");
  }
});

test("name projection isolates ambiguous step anchors and keeps valid structural evidence", () => {
  const { molecule: graph } = moleculeFromSmiles("CC(O)C");
  const steps = [step("03"), step("03"), step("02")];
  const result = projectNameConstruction({ steps, graph, name: "propan-2-ol", language: "en", allowEster: false,
    links: [{ text: "propan", stepNumber: "02", relatedStepNumbers: ["03"] }, { text: "-2-ol", stepNumber: "03" }] });
  assert.equal(new Set(result.steps.map(item => item.number)).size, 3);
  assert.deepEqual(result.links, [{ text: "propan", stepNumber: "02", relatedStepNumbers: [] }, { text: "-2-ol" }]);
  assert.equal(result.steps[0].purpose, "unresolved");
  assert.equal(result.steps[1].purpose, "unresolved");
  assert.deepEqual(steps.map(item => item.number), ["03", "03", "02"]);
});

test("name construction uses evidence for simple ester components without reclassifying the route", () => {
  const cases = [
    ["CC(=O)OC", "acetato de metilo", "es", /retenido/],
    ["CC(=O)OCC", "ethyl acetate", "en", /retained/],
    ["CCC(=O)OC", "methyl propanoate", "en", /propan-/],
    ["CCC(=O)OCC", "propanoato de etilo", "es", /propan-/],
    ["CCCC(=O)OCCC", "butanoato de propilo", "es", /butan-/],
    ["COC(=O)c1ccccc1", "methyl benzoate", "en", /benzoic acid/],
  ];
  for (const [smiles, name, language, acid] of cases) {
    const { molecule: graph } = moleculeFromSmiles(smiles);
    const stages = [step("01", { title: language === "en" ? "Principal functional group" : "Grupo funcional principal" }),
      step("02", { semanticRole: "numbering", advancedExplanation: "Rule reference." }),
      step("03", { semanticRole: "parent", explanation: "Parent source explanation." })];
    integrateLocalCoverage(stages, graph, graph.atoms.map(atom => atom.id), new Map(), name, language);
    const projected = projectNameConstruction({ steps: stages, graph, name, language, links: [], allowEster: true });
    assert.match(projected.steps.find(stage => stage.number === "ester-acid").explanation, acid);
    assert.equal(projected.steps.find(stage => stage.number === "ester-acid").title,
      language === "en" ? "Identify the acid-derived portion" : "Identificar la porción derivada del ácido");
    assert.equal(projected.steps.find(stage => stage.number === "ester-organyl").title,
      language === "en" ? "Identify the group attached to oxygen" : "Identificar el grupo unido al oxígeno");
    assert.equal(projected.links.map(part => part.text).join(""), name);
    assert.equal(projected.steps.find(stage => stage.number === "02").purpose, "chemical-evidence");
    assert.equal(projected.steps.find(stage => stage.number === "02").advancedExplanation, "Rule reference.");
    assert.equal(projected.steps.find(stage => stage.number === "ester-organyl").source, "local");
    assert.ok(projected.steps[0].chemicalFragments, "distinct oxygen controls are available");
    if (/\bacetat[eo]\b/.test(name)) {
      assert.match(projected.steps.find(stage => stage.number === "03").explanation, /systematic alternative|alternativa sistemática/);
    }
    const conflicting = projectNameConstruction({ steps: stages, graph, name: "benzyl pentanoate",
      language: "en", links: [], allowEster: true });
    assert.equal(conflicting.steps.some(stage => stage.number === "ester-acid"), false);
  }
});

test("an evidence-backed placement decision stays primary without its own dock link", () => {
  const { molecule: graph } = moleculeFromSmiles("CC(O)C");
  const placement = step("03", { source: "FULL", semanticRole: "numbering", decisionIds: ["placement"] });
  const result = projectNameConstruction({ steps: [placement], graph, name: "propan-2-ol", language: "en",
    links: [], allowEster: false, decisions: [{
      id: "placement", kind: "attachment-locants", nameFragments: ["2-ol"], rule: "mapped-attachment",
    }] });
  assert.equal(result.steps[0].purpose, "naming-decision");
});

test("ester operations retain their evidence route and do not invent an alkyl group",()=>{
  for(const source of ["local","FULL"]){
    const {molecule:graph}=moleculeFromSmiles("CC(=O)OCC");
    const stages=[step("01",{source,title:"Principal functional group"}),step("02",{source,semanticRole:"parent"})];
    integrateLocalCoverage(stages,graph,graph.atoms.map(atom=>atom.id),new Map(),"ethyl ethanoate","en");
    const projection=projectNameConstruction({steps:stages,graph,name:"ethyl ethanoate",language:"en",links:[],allowEster:true});
    assert.equal(projection.steps.find(item=>item.number==="ester-acid")?.source,source);
    assert.equal(projection.steps.find(item=>item.number==="ester-organyl")?.source,source);
    assert.equal(projection.links.map(link=>link.text).join(""),"ethyl ethanoate");
  }
  const {molecule:graph}=moleculeFromSmiles("CC(=O)Oc1ccccc1");
  const stages=[step("01",{source:"structural",title:"Principal functional group"})];
  integrateLocalCoverage(stages,graph,graph.atoms.map(atom=>atom.id),new Map(),"phenyl acetate","en");
  const projection=projectNameConstruction({steps:stages,graph,name:"phenyl acetate",language:"en",links:[],allowEster:true});
  assert.ok(!projection.steps.some(item=>item.number==="ester-organyl"),"an aromatic organyl group is not treated as alkyl");
  assert.ok(projection.steps.every(item=>item.source==="structural"),"structural-only evidence is not promoted to FULL");
});

test("structural aromatic name fragments remain controls, not step titles",()=>{
  const graph=moleculeFromSmiles("CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F").molecule;
  const derivation=deriveStructuralComponents(graph,"unverified");
  assert.equal(derivation.status,"PARTIAL");
  for(const language of ["es","en"]){
    const model=buildStructuralPriorityReasoning({graph,derivation,language});
    const named=derivation.components.filter(component=>component.nomenclature);
    assert.ok(named.length);
    let examined=0;
    for(const component of named){
      const stage=model.steps.find(step=>step.componentIds.includes(component.id));
      if(!stage)continue;
      examined++;
      assert.notEqual(stage.title,component.nomenclature[language==="en"?"name":"nameEs"]);
      assert.ok([stage.fragments,...stage.fragments?.additionalFragments??[]].some(part=>part?.semanticId===component.id));
      assert.ok(Object.values(stage.fragmentTargets).some(target=>component.atomIds.every(id=>target.atomIds.includes(id))));
    }
    assert.ok(examined>0);
  }
});
