import assert from "node:assert/strict";
import { test } from "node:test";
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { parentSkeletonExplanation } from "../app/name-construction-pedagogy.ts";
import { renderPedagogicalDecisionPlan } from "../app/pedagogical-decision-model.ts";

test("parent explanations follow mapped skeletons across graph relabeling",()=>{
  for(const [smiles,kind,count] of [
    ["O=C(O)CCC(=O)O","chain",4],["CC=CCCC","chain",6],
    ["OC1CCCCC1","cycle",6],["Oc1ccccc1","aromatic",6],["O1CCNCC1","hetero",6],
  ]){
    const graph=moleculeFromSmiles(smiles).molecule;
    const ids=kind==="chain"?graph.atoms.filter(a=>a.element==="C").map(a=>a.id):graph.rings[0].atomIds;
    const original=parentSkeletonExplanation(graph,ids);
    assert.ok(original?.en.includes(String(count)),smiles);
    assert.ok(original.es.includes(String(count)));
    const rename=id=>1000-id;
    const permuted={atoms:graph.atoms.map(a=>({...a,id:rename(a.id)})).reverse(),
      bonds:graph.bonds.map(([a,b,...rest])=>[rename(b),rename(a),...rest]).reverse(),
      rings:graph.rings?.map(r=>({...r,atomIds:r.atomIds.map(rename)}))};
    assert.deepEqual(parentSkeletonExplanation(permuted,ids.map(rename)),original);
    if(kind==="hetero")assert.doesNotMatch(original.en,/alkane root/);
  }
});

test("numbering ties remain available as evidence while decisive comparisons stay primary",()=>{
  const make=(id,kind,result)=>({id,kind,result,family:"test",rule:"test",evidenceSource:"graph",
    atomIds:[],bondIds:[],locants:[],nameFragments:[],dependsOn:[],verification:"verified",
    explanation:{en:id,es:id}});
  const decisions=[make("parent","parent-selection","parent"),
    make("tie","numbering-orientation","criterion-tie"),
    make("choice","numbering-orientation","criterion-decisive")];
  const plan=decisions.map(d=>({id:d.id,title:{en:d.id,es:d.id},decisionIds:[d.id],componentIds:[]}));
  const rendered=renderPedagogicalDecisionPlan(decisions,plan,"en");
  assert.equal(rendered.length,2);
  assert.match(rendered[0].advancedExplanation,/tie/);
  assert.equal(rendered[1].explanation,"choice");
});
