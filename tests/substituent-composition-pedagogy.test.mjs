import assert from "node:assert/strict";
import test from "node:test";
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { reconcileSystematicName, presentValidatedSystematicName } from "../app/validated-name-derivation.ts";
import { buildPedagogicalNameInventory } from "../app/pedagogical-name-inventory.ts";
import { deriveSubstituentCompositionDecisions, retainedSimpleAlkoxy } from "../app/substituent-composition-pedagogy.ts";
import { buildValidatedPriorityReasoning, buildStructuralPriorityReasoning } from "../app/reasoning-derivation-adapter.ts";
import { deriveStructuralComponents } from "../app/structural-derivation.ts";

const cases = [
  ["ibuprofen", "CC(C)Cc1ccc(C(C)C(=O)O)cc1", "2-[4-(2-methylpropyl)phenyl]propanoic acid"],
  ["lidocaine", "CCN(CC)CC(=O)Nc1c(C)cccc1C", "2-(diethylamino)-N-(2,6-dimethylphenyl)acetamide"],
  ["fluoxetine", "CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F", "N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine"],
  ["transfer", "NCCCOc1ccc(C(F)(F)F)cc1", "3-[4-(trifluoromethyl)phenoxy]propan-1-amine"],
  ["halophenoxy-transfer", "NCCCOc1ccc(Cl)cc1", "3-(4-chlorophenoxy)propan-1-amine"],
];
const key = ([a,b]) => `${Math.min(a,b)}:${Math.max(a,b)}`;

test("retained alkoxy names require their corresponding molecular structure",()=>{
  for(const [smiles,name] of [["COc1ccccc1","methoxy"],["CCOc1ccccc1","ethoxy"],
    ["CCCOc1ccccc1","propoxy"],["CCCCOc1ccccc1","butoxy"],["CC(C)(C)Oc1ccccc1","tert-butoxy"],
    ["c1ccccc1Oc1ccccc1","phenoxy"]]){
    const graph=moleculeFromSmiles(smiles).molecule;
    const oxygen=graph.atoms.find(atom=>atom.element==="O").id;
    const ring=(graph.rings??[]).find(r=>r.atomIds.some(id=>graph.bonds.some(([a,b])=>a===oxygen&&b===id||b===oxygen&&a===id)));
    const boundary=graph.bonds.find(([a,b])=>a===oxygen&&ring.atomIds.includes(b)||b===oxygen&&ring.atomIds.includes(a));
    const stop=new Set(ring.atomIds),ids=new Set([oxygen]),queue=[oxygen];
    while(queue.length){const id=queue.pop();for(const [a,b] of graph.bonds){const next=a===id?b:b===id?a:undefined;
      if(next!==undefined&&!stop.has(next)&&!ids.has(next)){ids.add(next);queue.push(next);}}}
    assert.ok(retainedSimpleAlkoxy(graph,[...ids],[boundary],name),name);
    assert.equal(retainedSimpleAlkoxy(graph,[...ids],[],name),false);
  }
});

test("methoxy in 4-methoxyphenol uses the retained simple-prefix rule",()=>{
  const graph=moleculeFromSmiles('Oc1ccc(OC)cc1').molecule,derivation=reconcileSystematicName(graph,'4-metoxifenol');
  const model=buildValidatedPriorityReasoning({graph,derivation,language:'es',profile:'blue-book-2013'});
  const decision=model.pedagogicalDecisions.find(item=>item.result==='4-metoxi');
  assert.equal(decision.rule,'P-63.2.2.2');
});

function analyze([id, smiles, name], language = "en", profile = "blue-book-2013") {
  const parsed = moleculeFromSmiles(smiles);
  assert.ok(parsed.ok, `${id} parses through the application chemistry adapter`);
  const derivation = reconcileSystematicName(parsed.molecule, name);
  assert.ok(derivation, `${id} is reconciled by the real name derivation engine`);
  const activeName=language==="es"?presentValidatedSystematicName(derivation,"es").name:name;
  const reasoning = buildValidatedPriorityReasoning({ graph: parsed.molecule, derivation, language, activeName, profile });
  return { graph: parsed.molecule, derivation, reasoning };
}

for (const fixture of cases) test(`${fixture[0]} derives recursive prefix decisions from real molecular analysis`, () => {
  const { graph, derivation, reasoning } = analyze(fixture);
  assert.equal(derivation.status, "FULL");
  const decisions = reasoning.pedagogicalDecisions ?? [];
  assert.ok(decisions.length, "validated composition decisions are consumed by the FULL pedagogy");
  const inventory = buildPedagogicalNameInventory(derivation, graph, fixture[2]);
  const graphEdges = new Set(graph.bonds.map(key));
  const componentIds = new Set(derivation.components.map(component => component.id));
  for (const decision of decisions) {
    const componentId = decision.id.replace("substituent-composition:", "");
    const component = derivation.components.find(item => item.id === componentId);
    assert.ok(component && componentIds.has(componentId));
    assert.ok(decision.rule.startsWith("P-29."));
    assert.equal(decision.verification, "verified");
    assert.ok(decision.explanation.en.length && decision.explanation.es.length);
    assert.ok(decision.why.en.includes("P-29.") && decision.why.es.includes("P-29."));
    if(decision.rule.includes("P-29.1.3")){
      assert.equal(decision.rule,"P-29.1.3; P-29.5.1");
      assert.ok(decision.why.en.includes("P-29.5.1")&&decision.why.es.includes("P-29.5.1"));
    }
    assert.deepEqual([...new Set(decision.atomIds)].length, decision.atomIds.length);
    assert.ok(decision.atomIds.length && decision.atomIds.every(id => graph.atoms.some(atom => atom.id === id)));
    assert.ok(decision.bondIds.length && decision.bondIds.every(bond => graphEdges.has(key(bond))));
    assert.equal(decision.result, component.text);
    assert.ok(inventory.components.some(item => item.id === component.id && item.aspect === "identity"
      && fixture[2].slice(item.start, item.end) === item.text), "each decision maps to an exact name fragment");
    assert.ok(reasoning.steps.some(step => step.decisionIds?.includes(decision.id)), "each decision is presented in an existing step");
    for (const dependency of decision.dependsOn) assert.ok(decisions.some(item => item.id === dependency));
  }
});

test("fluoxetine and the untrained CF3 transfer share recursive rules; a second group transfers the compound rule", () => {
  for (const fixture of [cases[2], cases[3]]) {
    const { reasoning } = analyze(fixture);
    const phenoxy = reasoning.pedagogicalDecisions.find(item => item.id === "substituent-composition:phenoxy");
    const trifluoromethyl = reasoning.pedagogicalDecisions.find(item => item.id === "substituent-composition:phenoxy-ring-substituent");
    assert.ok(phenoxy && trifluoromethyl);
    assert.equal(phenoxy.rule,"P-29.1.3; P-29.5.1");
    assert.ok(phenoxy.dependsOn.includes(trifluoromethyl.id));
    assert.equal(trifluoromethyl.rule,"P-29.1.2; P-29.4.1");
  }
  const halophenoxy=analyze(cases[4]).reasoning.pedagogicalDecisions.find(item=>item.id==="substituent-composition:phenoxy");
  assert.ok(halophenoxy);
  assert.equal(halophenoxy.rule,"P-29.1.2; P-29.4.1");
});

test("chemical parent units and their modifying groups determine the P-29 class",()=>{
  const controls=[
    [cases[0],[["2-methylpropyl","P-29.1.2"],["4-(2-methylpropyl)phenyl","P-29.1.3"]]],
    [cases[1],[["2-(diethylamino)","P-29.1.2"],["N-(2,6-dimethylphenyl)","P-29.1.2"]]],
    [cases[2],[["N-methyl","P-29.1.1"],["3-phenyl","P-29.1.1"],["trifluoromethyl","P-29.1.2"],["3-[4-(trifluoromethyl)phenoxy]","P-29.1.3"]]],
    [cases[4],[["3-(4-chlorophenoxy)","P-29.1.2"]]],
    [["paracetamol","CC(=O)Nc1ccc(O)cc1","N-(4-hydroxyphenyl)acetamide"],[["4-hydroxyphenyl","P-29.1.2"]]],
  ];
  for(const [fixture,expected] of controls){
    const decisions=analyze(fixture).reasoning.pedagogicalDecisions??[];
    for(const [name,rule] of expected){const decision=decisions.find(item=>item.result===name);
      assert.ok(decision,`${fixture[0]}: ${name}`);assert.equal(decision.rule.split(";")[0],rule,name);}
    assert.ok(!decisions.some(item=>/^\d+(?:,\d+)*$/.test(item.result)),"locant tokens are not substituents");
  }
});

test("Spanish presentation uses the active localized name and chemical vocabulary",()=>{
  const {reasoning}=analyze(cases[1],"es");
  const decisions=reasoning.pedagogicalDecisions??[];
  assert.ok(decisions.length,"the active Spanish display does not invalidate canonical component spans");
  assert.ok(decisions.some(item=>/dietil|dimetil/.test(item.explanation.es)));
  assert.ok(decisions.every(item=>!/diethyl|dimethyl|phenoxy|trifluoromethyl/.test(item.explanation.es)));
});

test("atom traversal order does not change the compositional rule or named prefix",()=>{
  const first=analyze(cases[4]);
  const second=analyze(["halophenoxy-reordered","Clc1ccc(OCCCN)cc1",cases[4][2]]);
  assert.equal(second.derivation.status,"FULL");
  const normalize=reasoning=>reasoning.pedagogicalDecisions.map(item=>[item.result,item.rule,item.nameFragments]);
  assert.deepEqual(normalize(second.reasoning),normalize(first.reasoning));
});

test("1979 remains isolated from unverified 2013 substituent composition rules", () => {
  const { reasoning } = analyze(cases[1], "en", "iupac-1979-legacy");
  assert.equal(reasoning.pedagogicalDecisions, undefined);
  assert.ok(reasoning.steps.every(step => !(step.advancedExplanation ?? "").includes("P-29.")));
});

test("structural local composition stays PARTIAL while using graph-backed substituent evidence", () => {
  const smiles = cases[2][1], name = cases[2][2], graph = moleculeFromSmiles(smiles).molecule;
  const derivation = deriveStructuralComponents(graph, name);
  assert.equal(derivation.status, "PARTIAL");
  const reasoning = buildStructuralPriorityReasoning({ graph, derivation, language: "en", profile: "blue-book-2013" });
  assert.equal(derivation.status, "PARTIAL", "pedagogical evidence never promotes chemical validation");
  const local = reasoning.pedagogicalDecisions ?? [];
  assert.ok(local.some(item => item.result === "4-(trifluoromethyl)phenoxy"));
  for (const decision of local) {
    assert.ok(decision.atomIds.length && decision.atomIds.every(id => graph.atoms.some(atom => atom.id === id)));
    assert.ok(decision.bondIds.every(bond => graph.bonds.some(([a,b]) => key([a,b]) === key(bond))));
    assert.ok(reasoning.steps.some(step => step.decisionIds?.includes(decision.id)));
  }
});

test("inconsistent graph evidence fails closed", () => {
  const { graph, derivation } = analyze(cases[2]);
  const inventory = buildPedagogicalNameInventory(derivation, graph);
  const target=derivation.components.find(item=>item.id==="phenoxy-ring-substituent");
  const missing=target.attachmentBonds[0];
  const wrongGraph = { ...graph, bonds: graph.bonds.filter(([a,b])=>key([a,b])!==key(missing)) };
  const decisions = deriveSubstituentCompositionDecisions({ graph: wrongGraph, derivation, inventory,
    profile: "blue-book-2013", language: "en" });
  assert.ok(!decisions.some(item=>item.id==="substituent-composition:phenoxy-ring-substituent"),
    "the component whose explicit attachment bond is absent is omitted");
  assert.ok(decisions.every(item => item.bondIds.every(([a,b]) => wrongGraph.bonds.some(([x,y]) => key([a,b]) === key([x,y])))));
});
