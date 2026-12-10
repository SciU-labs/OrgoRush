import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { loadExerciseChemistry } from "./helpers/exercise-chemistry.mjs";
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { numberingDecision } from "../app/numbering-pedagogy.ts";
import { buildValidatedPriorityReasoning } from "../app/reasoning-derivation-adapter.ts";
import { reconcileSystematicName } from "../app/validated-name-derivation.ts";

let chemistry;
before(async()=>{chemistry=await loadExerciseChemistry();});
after(async()=>{await chemistry?.close();});
const profile="blue-book-2013";
const inputGraph=smiles=>{
  const parsed=moleculeFromSmiles(smiles);
  assert.ok(parsed.ok,smiles);
  return parsed.molecule;
};

for (const [smiles,selected,alternative,first] of [
  ["CCC(C)(C)CC(CC)CC",[3,3,5],[3,5,5],2],
  ["C[C@](F)(Cl)Br",[1,1,1],[2,2,2],1],
  ["CC(C)(C)CCC",[2,2],[4,4],1],
  ["CC(C)(C)CC(C)C",[2,2,4],[2,4,4],2],
  ["CC(C)(C)C(C)C",[2,2,3],[2,3,3],2],
])test(`parent numbering compares every prefix occurrence in ${smiles}`,()=>{
  const graph=inputGraph(smiles), analysis=chemistry.engine.analyzeMolecule(graph);
  const reversedGraph={...graph,bonds:graph.bonds.map(([a,b,...rest])=>[b,a,...rest])};
  for(const structure of [graph,reversedGraph]){
    const steps=chemistry.engine.buildIupacReasoningSteps(structure,analysis);
    const [comparison]=steps.find(s=>s.nameRole==="numbering").numberingCriterionComparisons;
    assert.deepEqual(comparison.selectedLocants,selected);
    assert.deepEqual(comparison.alternativeLocants,alternative);
    assert.equal(comparison.attachmentBonds.length,analysis.substituents.length);
    const numberingMap=[...analysis.numberedAtoms];
    const evidence={...comparison,scope:"parent",numberingMap,scopeAtomIds:analysis.mainChain,
      locantAtoms:selected.map(n=>numberingMap.find(([,locant])=>locant===n))};
    const decision=numberingDecision({graph:structure,evidence,profile});
    assert.equal(decision?.result,"criterion-decisive");
    assert.deepEqual(decision.locants,selected);
    assert.equal(decision.bondIds.length,selected.length);
    assert.match(decision.explanation.es,new RegExp(`posición ${first}, ${selected[first-1]} es menor que ${alternative[first-1]}`));
    assert.match(decision.explanation.en,new RegExp(`position ${first}, ${selected[first-1]} is lower than ${alternative[first-1]}`));
    const [a]=comparison.attachmentBonds;
    assert.equal(numberingDecision({graph:structure,profile,evidence:{...evidence,
      attachmentBonds:[a,a,...comparison.attachmentBonds.slice(2)]}}),undefined);
    assert.equal(numberingDecision({graph:structure,profile,evidence:{...evidence,
      alternativeLocants:[...new Set(alternative)]}}),undefined);
  }
});

for (const [smiles,criteria,tie] of [
  ["CCC(C)O",[["principal-function",-1]]],
  ["CCC(O)CC",[["principal-function",0]],"equivalent"],
  ["CCC(O)CCCl",[["principal-function",0],["substituent-groups",-1]]],
  ["CCC(CC)CC(C)CC",[["substituent-groups",0],["prefix-citation",-1]]],
])test(`the evaluated criterion agrees with the narrative for ${smiles}`,()=>{
  const graph=inputGraph(smiles), analysis=chemistry.engine.analyzeMolecule(graph);
  const model=language=>chemistry.engine.buildActiveIupacReasoning({molecule:graph,analyses:{current:analysis,legacy:analysis},
    convention:"current",language,displayedName:analysis.name,generatedNames:[analysis.name],canHighlight:true});
  for(const language of ["es","en"]){
    const steps=model(language).steps, numbered=steps.find(s=>s.nameRole==="numbering");
    assert.deepEqual(numbered.numberingCriterionComparisons.map(c=>[c.criterion,c.comparison]),criteria);
    assert.equal(numbered.orientationTie,tie);
    if(tie)assert.match(numbered.explanation,language==="en"?/reversal preserves bonds/:/inversión conserva enlaces/);
    if(criteria.at(-1)[0]==="prefix-citation")assert.match(numbered.explanation,language==="en"?/citation.*ethyl/is:/cita.*etil/is);
    if(smiles==="CCC(O)CCCl"){
      assert.doesNotMatch(steps.find(s=>s.nameRole==="substituent").explanation,/principal group.*(?:decide|fix)|función principal.*(?:fija|decid)/i);
      assert.doesNotMatch(numbered.explanation,/orientations are equivalent|orientaciones son equivalentes/);
    }
  }
});

test("FULL ring citation decides from evaluated alternatives and TNT preserves three nitro occurrences",()=>{
  const bromochloro=inputGraph("Brc1ccc(Cl)cc1");
  for(const [language,name] of [["en","1-bromo-4-chlorobenzene"],["es","1-bromo-4-clorobenceno"]]){
    const proof=reconcileSystematicName(bromochloro,name);
    const comparison=proof.evidence.numbering.citationTieBreak;
    assert.deepEqual([comparison.selected,comparison.alternative],[[1],[4]]);
    const model=buildValidatedPriorityReasoning({graph:bromochloro,derivation:proof,language,profile,activeName:name});
    const step=model.steps.find(s=>s.semanticRole==="numbering");
    assert.equal(step.numberingDecisions[0].id,"numbering.ring.prefix-citation");
    assert.ok(step.numberingDecisions[0].atomIds.some(id=>bromochloro.atoms.find(a=>a.id===id)?.element==="Br"));
    assert.match(step.advancedExplanation,/P-14\.4\(g\)/);
  }
  const tnt=inputGraph("Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]");
  const proof=reconcileSystematicName(tnt,"2-methyl-1,3,5-trinitrobenzene");
  const nitro=proof.components.find(c=>c.externalMultiplier==="tri");
  const occurrences=proof.components.filter(c=>c.parentId===nitro.id);
  assert.deepEqual(occurrences.map(c=>c.locant),[1,3,5]);
  assert.equal(new Set(occurrences.flatMap(c=>c.atomIds)).size,9);
});
