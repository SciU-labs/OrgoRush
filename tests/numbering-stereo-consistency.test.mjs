import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { loadExerciseChemistry } from "./helpers/exercise-chemistry.mjs";
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { numberingDecision } from "../app/numbering-pedagogy.ts";
import { addTetrahedralStereoEvidence, buildValidatedPriorityReasoning } from "../app/reasoning-derivation-adapter.ts";
import { getTetrahedralStereoCenters } from "../app/tetrahedral-stereochemistry.ts";
import { formatStereochemicalName } from "../app/double-bond-stereochemistry.ts";
import { analyzeStructuralEquivalence } from "../app/structural-derivation.ts";
import { buildReasoningVisualReferences, reasoningFragmentId } from "../app/reasoning-visual-targets.ts";
import { alcohols } from "./fixtures/multifunctional-reconciliation.mjs";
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
    if(criteria.at(-1)[0]==="prefix-citation") {
      assert.match(numbered.explanation,language==="en"?/citation.*ethyl/is:/cita.*etil/is);
      assert.doesNotMatch(steps.find(s=>s.nameRole==="substituent").explanation,
        /both directions are equivalent|ambos sentidos de numeración son equivalentes/i);
    }
    if(smiles==="CCC(O)CCCl"){
      assert.doesNotMatch(steps.find(s=>s.nameRole==="substituent").explanation,/principal group.*(?:decide|fix)|función principal.*(?:fija|decid)/i);
      assert.doesNotMatch(numbered.explanation,/orientations are equivalent|orientaciones son equivalentes/);
    }
  }
});

test("a suffix-anchored ring compares every geminal occurrence in either direction",()=>{
  const graph=inputGraph("O=C1C(C)(C)CCCC1C"),analysis=chemistry.engine.analyzeMolecule(graph);
  assert.deepEqual(analysis.substituents.map(s=>s.locant).sort((a,b)=>a-b),[2,2,6]);
  for(const language of ["es","en"]){
    const model=chemistry.engine.buildActiveIupacReasoning({molecule:graph,analyses:{current:analysis,legacy:analysis},
      convention:"current",language,displayedName:analysis.name,generatedNames:[analysis.name],canHighlight:true});
    const step=model.steps.find(s=>s.nameRole==="numbering");
    assert.match(step.explanation,/2, 2, 6.*2, 6, 6/);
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

test("equivalent meso inputs and distinct enantiomers retain the atom configurations in every descriptor control",()=>{
  const fixtures=[
    ["C[C@H](O)[C@H](O)C",["R","S"]],
    ["C[C@@H](O)[C@@H](O)C",["R","S"]],
    ["C[C@H](O)[C@@H](O)C",["S","S"]],
    ["C[C@@H](O)[C@H](O)C",["R","R"]],
  ];
  const graphs=fixtures.map(([smiles])=>inputGraph(smiles));
  assert.ok(analyzeStructuralEquivalence(graphs[0],graphs[1])?.mappings.length);
  assert.ok(!analyzeStructuralEquivalence(graphs[2],graphs[3])?.mappings.length);
  assert.ok(!analyzeStructuralEquivalence(graphs[0],graphs[2])?.mappings.length);
  for(const [index,g] of graphs.entries()){
    const before=structuredClone(g), expected=fixtures[index][1];
    const centers=getTetrahedralStereoCenters(g);
    assert.deepEqual(centers.map(c=>c.configuration).sort(),[...expected].sort());
    const current=chemistry.engine.analyzeMolecule(g);
    const name=formatStereochemicalName(g,current.mainChain,current.name);
    const prefix=expected.map((c,i)=>`${i+2}${c}`);
    assert.ok(name.startsWith(`(${prefix.join(",")})-`));
    assert.equal(Boolean(current.tetrahedralNumbering),index<2);
    const other=chemistry.engine.analyzeMolecule(g,[],"iupac-1979-legacy");
    assert.equal(other.tetrahedralNumbering,undefined);
    for(const language of ["es","en"]){
      const model=chemistry.engine.buildActiveIupacReasoning({molecule:g,analyses:{current,legacy:other},language,
        convention:"current",displayedName:name,generatedNames:[name],canHighlight:true});
      const numbering=model.steps.find(s=>s.nameRole==="numbering");
      assert.equal(Boolean(numbering.tetrahedralNumberingDecision),index<2);
      if(index<2){
        assert.equal(numbering.numberingComparison.comparison,0);
        assert.equal(numbering.tetrahedralNumberingDecision.rule,"P-14.4(j)");
        assert.deepEqual(numbering.tetrahedralNumberingDecision.nameFragments,prefix);
      }else assert.equal(numbering.orientationTie,"equivalent");
      const stage=model.steps.find(s=>s.nameRole==="stereo");
      const refs=buildReasoningVisualReferences({molecule:g,analysis:current,steps:model.steps,fragments:model.fragments,displayedName:name,enabled:true});
      const fragments=model.fragments[stage.number];
      const rs=[fragments,...fragments.additionalFragments].filter(part=>part.semanticId.startsWith("stereo:rs:"));
      assert.equal(rs.length,2);
      for(const part of rs){
        const target=refs.fragments[reasoningFragmentId(stage.number,part)], atomId=target.atomIds[0];
        const config=centers.find(c=>c.atomId===atomId).configuration;
        assert.equal(part.text,`${current.numberedAtoms.get(atomId)}${config}`);
        assert.equal(name.slice(part.start,part.start+part.text.length),part.text);
        assert.deepEqual(target.locants,[[atomId,current.numberedAtoms.get(atomId)]]);
      }
      const steps=[];
      addTetrahedralStereoEvidence({steps,graph:g,source:"local",language,profile,numberedAtoms:current.numberedAtoms});
      assert.deepEqual(steps[0].tetrahedralDecisions.map(d=>`${d.locants[0]}${d.result}`),prefix);
    }
    assert.deepEqual(g,before,"choosing a numbering does not edit the graph or its parities");
  }
});

test("a prior suffix comparison wins even with two opposite configurations",()=>{
  for(const mark of ["@","@@"]){
    const g=inputGraph(`CC[C${mark}H](O)[C${mark}H](O)C`), current=chemistry.engine.analyzeMolecule(g);
    assert.deepEqual(getTetrahedralStereoCenters(g).map(c=>c.configuration).sort(),["R","S"]);
    assert.equal(current.tetrahedralNumbering,undefined);
    const numbering=chemistry.engine.buildIupacReasoningSteps(g,current).find(s=>s.nameRole==="numbering");
    assert.deepEqual(numbering.numberingComparison.selectedLocants,[2,3]);
    assert.deepEqual(numbering.numberingComparison.reverseLocants,[3,4]);
    assert.equal(numbering.numberingComparison.comparison,-1);
  }
});

test("FULL nested stereo keeps the descriptor's scope and graph-backed target",()=>{
  const [,name,smiles]=alcohols[0], g=inputGraph(smiles), proof=reconcileSystematicName(g,name);
  const configured=getTetrahedralStereoCenters(g)[0];
  const parent=proof.components.find(c=>c.id==="parent");
  assert.ok(!parent.atomIds.includes(configured.atomId));
  for(const language of ["es","en"]){
    const model=buildValidatedPriorityReasoning({graph:g,derivation:proof,profile,activeName:name,language});
    const stage=model.steps.find(s=>s.semanticRole==="stereo"), [decision]=stage.tetrahedralDecisions;
    assert.notEqual(decision.numberingScope,"parent");
    assert.deepEqual(decision.locants,[1]);
    assert.deepEqual(decision.nameFragments,[`1${configured.configuration}`]);
    const descriptor=stage.fragments.additionalFragments.find(f=>f.semanticId.startsWith("stereo-descriptor:"));
    assert.deepEqual(descriptor.atomIds,[configured.atomId]);
    assert.equal(descriptor.text,`1${configured.configuration}`);
  }
});
