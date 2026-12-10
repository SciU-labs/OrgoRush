import {after,before,test} from "node:test";
import assert from "node:assert/strict";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {localCitationPeers,citationOrderDecision} from "../app/citation-order-pedagogy.ts";
import {parentStructureSelectionEvidence} from "../app/reasoning-parent-selection.ts";
import {deriveStructuralComponents} from "../app/structural-derivation.ts";
import {buildStructuralPriorityReasoning,buildValidatedPriorityReasoning} from "../app/reasoning-derivation-adapter.ts";
import {reconcileSystematicName,presentValidatedSystematicName} from "../app/validated-name-derivation.ts";
import {loadExerciseChemistry} from "./helpers/exercise-chemistry.mjs";

const profile="blue-book-2013";
let chemistry;
before(async()=>{chemistry=await loadExerciseChemistry();});
after(async()=>{await chemistry?.close();});

function localSimple(){
  const graph=moleculeFromSmiles("CCC(C)(C)CC(CC)CC").molecule;
  const current=chemistry.engine.analyzeMolecule(graph,[],profile);
  const name=current.name;
  const model=chemistry.engine.buildActiveIupacReasoning({molecule:graph,analyses:{current,legacy:current},
    convention:"current",language:"es",displayedName:name,generatedNames:[name],canHighlight:true});
  const groups=model.steps.find(s=>s.alphabeticalOrder).alphabeticalOrder.groups;
  return {peers:localCitationPeers(groups,graph,current.numberedAtoms,current.substituents),
    ctx:{graph,scope:"parent",anchors:current.mainChain,name,profile,multiplicity:[]}};
}
test("local ethyl and two methyl branches support the basic external multiplier",()=>{
  const {peers,ctx}=localSimple();
  assert.equal(ctx.name,"5-etil-3,3-dimetilheptano");
  const decision=citationOrderDecision(peers,ctx);
  assert.equal(decision.result,"etil → metil");
  assert.deepEqual(decision.locants,[5,3,3]);
  assert.deepEqual(new Set(decision.bondIds.map(e=>e.toSorted((a,b)=>a-b).join(":"))),
    new Set(peers.flatMap(p=>p.occurrences.flatMap(o=>o.bondIds.map(e=>e.toSorted((a,b)=>a-b).join(":"))))));
  assert.match(decision.explanation.es,/externo di- cuenta 2 grupos completos.*e antes que m/s);
});

test("a pair requires both parent attachments, one scope, the written keys and a verified count",()=>{
  const {peers,ctx}=localSimple();
  for(const mutate of [
    ps=>ps[1].occurrences[0].bondIds.pop(),
    ps=>ps[1].scope="nested",
    ps=>ps[0].group.comparisonName="ethyl",
    ps=>ps[1].occurrences.pop(),
    ps=>{ps[1].group.multiplier="";ps[1].group.name="dimetil";ps[1].group.comparisonName="dimetil";},
  ]){
    const changed=structuredClone(peers);mutate(changed);
    assert.equal(citationOrderDecision(changed,ctx),undefined);
  }
  assert.equal(citationOrderDecision(peers,{...ctx,name:"3,3-dimetil-5-etilheptano"}),undefined);
  assert.equal(citationOrderDecision(peers,{...ctx,profile:"iupac-1979-legacy"}),undefined);
  const wrongLocant=structuredClone(peers);
  wrongLocant[0].group.name="2-"+wrongLocant[0].group.name;
  assert.equal(citationOrderDecision(wrongLocant,ctx),undefined,"identical alphabetical letters cannot validate a changed internal locant");
});

test("three independent amide prefixes transfer both adjacent comparisons and the embedded count",()=>{
  const graph=moleculeFromSmiles("CCC(C)C(N(CC)CC)C(=O)NCC").molecule;
  const derivation=reconcileSystematicName(graph,"2-(diethylamino)-N-ethyl-3-methylpentanamide");
  for(const language of ["es","en"]){
    const activeName=presentValidatedSystematicName(derivation,language).name;
    const model=buildValidatedPriorityReasoning({graph,derivation,language,activeName,profile});
    const step=model.steps.find(s=>s.alphabeticalOrder),decision=step.alphabeticalOrder.decision;
    assert.ok(step.decisionIds.includes(decision.id));
    assert.equal(decision.nameFragments.length,3);
    assert.match(decision.explanation[language],language==="es"?/conservando di-.*d antes que e.*e antes que m/s:
      /retaining internal di-.*d precedes e.*e precedes m/s);
  }
});

for(const smiles of ["CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F","CNCCC(c1ccccc1)Oc1cccc(C(F)(F)F)c1"])
test(`structural prefix sequence remains PARTIAL for ${smiles}`,()=>{
  const graph=moleculeFromSmiles(smiles).molecule;
  const analysis=chemistry.engine.analyzeMolecule(graph);
  const parentSelection=parentStructureSelectionEvidence(graph,analysis,"en");
  const derivation=deriveStructuralComponents(graph,analysis.name,analysis.mainChain,profile,parentSelection);
  for(const language of ["en","es"]){
    const model=buildStructuralPriorityReasoning({graph,derivation,parentSelection,language,profile});
    const decision=model.pedagogicalDecisions.find(d=>d.family==="citation-order");
    assert.equal(derivation.status,"PARTIAL");
    assert.equal(decision.nameFragments.length,3);
    assert.ok(model.steps.find(s=>s.alphabeticalOrder).decisionIds.includes(decision.id));
    assert.match(decision.rule,/P-14\.5\.2/);
    assert.equal(model.name,derivation.name.text);
    const legacy=buildStructuralPriorityReasoning({graph,derivation,parentSelection,language,profile:"iupac-1979-legacy"});
    assert.ok(!legacy.pedagogicalDecisions?.some(d=>d.family==="citation-order"));
    const halo=derivation.components.find(c=>c.nomenclature?.substituents.some(s=>s.name==="trifluoromethyl"));
    const damaged=structuredClone(derivation);
    damaged.components.find(c=>c.id===halo.id).nomenclature.substituents[0].bondIds=[];
    const partial=buildStructuralPriorityReasoning({graph,derivation:damaged,parentSelection,language,profile});
    const remaining=partial.pedagogicalDecisions.find(d=>d.family==="citation-order");
    assert.equal(remaining.nameFragments.length,2,"only the unsupported neighbouring comparison is omitted");
    assert.doesNotMatch(remaining.explanation[language],/tri-/);
  }
});
