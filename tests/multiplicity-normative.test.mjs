import test from "node:test";
import assert from "node:assert/strict";
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { reconcileSystematicName } from "../app/validated-name-derivation.ts";
import { buildPedagogicalNameInventory } from "../app/pedagogical-name-inventory.ts";
import { presentedComponentDecisions, applyLocalDerivedMultiplicity } from "../app/component-pedagogy-evidence.ts";
import { buildValidatedPriorityReasoning, buildStructuralPriorityReasoning } from "../app/reasoning-derivation-adapter.ts";
import { deriveStructuralComponents } from "../app/structural-derivation.ts";

const cases=[
  ["Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]","2-methyl-1,3,5-trinitrobenzene",["prefix-1"]],
  ["CCN(CC)CC(=O)Nc1c(C)cccc1C","2-(diethylamino)-N-(2,6-dimethylphenyl)acetamide",["branch-0-amino-alkyl","branch-17-ring-alkyl"]],
  ["CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F","N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine",["phenoxy-ring-substituent-halogens"]],
];
for(const [smiles,name,ids] of cases)test(`verified multiplicity in ${name}`,()=>{
  const graph=moleculeFromSmiles(smiles).molecule,derivation=reconcileSystematicName(graph,name);
  assert.ok(derivation);const inventory=buildPedagogicalNameInventory(derivation,graph);
  for(const language of ["en","es"]){
    const steps=buildValidatedPriorityReasoning({graph,derivation,language,profile:"blue-book-2013",activeName:name}).steps;
    const fresh=steps.map(s=>({...s,decisionIds:[],advancedExplanation:""}));
    const decisions=presentedComponentDecisions(derivation,inventory,fresh,language,graph,"blue-book-2013");
    for(const id of ids){const decision=decisions.find(d=>d.id===`component-multiplier.${id}`);
      assert.ok(decision,id);assert.equal(decision.rule,"P-14.2.1");
      assert.ok(decision.bondIds.every(([a,b])=>graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)));
      assert.ok(fresh.some(step=>step.decisionIds.includes(decision.id)&&step.advancedExplanation.includes("P-14.2.1")));
    }
    assert.ok(fresh.every(step=>(step.advancedExplanation.match(/P-14\.2\.1/g)??[]).length<=1));
    const legacy=fresh.map(s=>({...s,decisionIds:[],advancedExplanation:""}));
    assert.ok(presentedComponentDecisions(derivation,inventory,legacy,language,graph,"iupac-1979-legacy").every(d=>d.rule!=="P-14.2.1"));
  }
});

test("derived multiplier counts complete equivalent branched groups in a PARTIAL structure",()=>{
  const graph=moleculeFromSmiles("CCCCOc1c(CC(C)C)cc(CC(C)C)cc1").molecule;
  const derivation=deriveStructuralComponents(graph,"unverified");assert.equal(derivation.status,"PARTIAL");
  const model=buildStructuralPriorityReasoning({graph,derivation,language:"en",profile:"blue-book-2013"});
  const decision=model.pedagogicalDecisions.find(d=>d.rule==="P-14.2.2");
  assert.ok(decision);assert.equal(decision.result,"bis");assert.equal(decision.nameFragments[1],"2-methylpropyl");
  assert.deepEqual(decision.locants,[2,4]);assert.equal(derivation.status,"PARTIAL");
  const legacy=buildStructuralPriorityReasoning({graph,derivation,language:"en",profile:"iupac-1979-legacy"});
  assert.ok(!legacy.pedagogicalDecisions?.some(d=>d.rule==="P-14.2.2"));
  const broken={...graph,bonds:graph.bonds.filter(([a,b])=>!(a===7&&b===8||a===8&&b===7))};
  const rejected=buildStructuralPriorityReasoning({graph:broken,derivation,language:"en",profile:"blue-book-2013"});
  assert.ok(!rejected.pedagogicalDecisions?.some(d=>d.rule==="P-14.2.2"));
});

test("a missing nitro attachment cannot justify a count of three groups",()=>{
  const [smiles,name]=cases[0],graph=moleculeFromSmiles(smiles).molecule,derivation=reconcileSystematicName(graph,name);
  const inventory=buildPedagogicalNameInventory(derivation,graph);
  const occurrence=derivation.components.find(c=>c.id==="prefix-1-occurrence-0");
  const parent=derivation.components.find(c=>c.id==="parent");
  const [a,b]=occurrence.bondIds.find(([x,y])=>parent.atomIds.includes(x)||parent.atomIds.includes(y));
  const broken={...graph,bonds:graph.bonds.filter(([x,y])=>!(a===x&&b===y||a===y&&b===x))};
  const steps=buildValidatedPriorityReasoning({graph,derivation,language:"en",profile:"blue-book-2013"}).steps
    .map(step=>({...step,decisionIds:[],advancedExplanation:""}));
  const decisions=presentedComponentDecisions(derivation,inventory,steps,"en",broken,"blue-book-2013");
  assert.ok(!decisions.some(d=>d.id==="component-multiplier.prefix-1"));
});

test("local bis rationale requires matching substituent atoms and parent locants",()=>{
  const graph=moleculeFromSmiles("CCCCOc1c(CC(C)C)cc(CC(C)C)cc1").molecule;
  const derivation=deriveStructuralComponents(graph,"unverified");
  const local=derivation.components.find(c=>c.nomenclature?.name.includes("bis(" )).nomenclature;
  const substituents=local.substituents.map(item=>({locant:item.position,atomIds:item.atomIds}));
  const numberedAtoms=new Map(local.numbering);
  const makeStep=()=>({number:"04",title:"Substituents",explanation:"existing",componentIds:[],source:"local",fragmentTargets:{}});
  const step=makeStep(),base={graph,derivation,step,substituents,numberedAtoms,language:"en",profile:"blue-book-2013"};
  assert.equal(applyLocalDerivedMultiplicity(base).length,1);
  assert.match(step.advancedExplanation,/P-14\.2\.2/);assert.deepEqual(step.componentIds,[]);
  assert.deepEqual(applyLocalDerivedMultiplicity({...base,step:makeStep(),numberedAtoms:new Map()}),[]);
  assert.deepEqual(applyLocalDerivedMultiplicity({...base,step:makeStep(),substituents:substituents.slice(0,1)}),[]);
  assert.deepEqual(applyLocalDerivedMultiplicity({...base,step:makeStep(),profile:"iupac-1979-legacy"}),[]);
});
