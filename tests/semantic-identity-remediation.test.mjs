import test from "node:test";
import assert from "node:assert/strict";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {reconcileSystematicName,presentValidatedSystematicName} from "../app/validated-name-derivation.ts";
import {verifyChemicalNameEvidence} from "../app/pedagogical-name-inventory.ts";
import {buildValidatedPriorityReasoning} from "../app/reasoning-derivation-adapter.ts";
import {hasStereochemicalCorrespondence} from "../app/structural-derivation.ts";

const fixtures=[
  ["CC(C)Cc1ccc(C(C)C(=O)O)cc1","2-[4-(2-methylpropyl)phenyl]propanoic acid"],
  ["COCCc1ccc(OCC(O)CNC(C)C)cc1","1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol"],
  ["CCN(CC)CC(=O)Nc1c(C)cccc1C","2-(diethylamino)-N-(2,6-dimethylphenyl)acetamide"],
  ["CC(=O)Nc1ccc(O)cc1","N-(4-hydroxyphenyl)acetamide"],
];
function remap(d,map) {
  const copy=structuredClone(d), id=x=>map.get(x);
  const edges=xs=>xs.map(([a,b])=>[id(a),id(b)]);
  const numbers=xs=>xs.map(([a,n])=>[id(a),n]);
  copy.parentAtomIds=copy.parentAtomIds.map(id);
  for(const c of copy.components){
    c.atomIds=c.atomIds.map(id);
    for(const key of ["bondIds","attachmentBonds"])if(c[key])c[key]=edges(c[key]);
    for(const key of ["numbering","internalNumbering","scopedInternalNumbering"])if(c[key])c[key]=numbers(c[key]);
    for(const key of ["writtenLocants","scopedWrittenLocants"])for(const w of c[key]??[])w.atomId=id(w.atomId);
    if(c.equivalentInternalNumberings)c.equivalentInternalNumberings=c.equivalentInternalNumberings.map(numbers);
  }
  if(copy.evidence)copy.evidence.atomMapping=copy.evidence.atomMapping.map(([a,b])=>[a,id(b)]);
  return copy;
}
for(const language of ["en","es"])test("localized identities and coverage "+language,()=>{
  for(const [smiles,name] of fixtures){
    const graph=moleculeFromSmiles(smiles).molecule,canonical=reconcileSystematicName(graph,name);
    const activeName=presentValidatedSystematicName(canonical,language).name;
    const localized=reconcileSystematicName(graph,activeName);
    const derivation=localized??canonical;
    assert.deepEqual(verifyChemicalNameEvidence(derivation,graph),[]);
    const lesson=buildValidatedPriorityReasoning({graph,derivation,activeName,language,profile:"blue-book-2013"});
    if(name.includes("diethylamino"))assert.ok(lesson.pedagogicalDecisions?.length>=4);
    if(!localized){
      assert.notEqual(lesson.coverage.coverage,"complete");
      assert.ok(!lesson.coverageDecisions.some(d=>["name.scoped-assembly","name.complete-assembly"].includes(d.id)));
    }
    const corrupt=structuredClone(derivation);corrupt.components[0].start++;
    assert.ok(verifyChemicalNameEvidence(corrupt,graph).length);
  }
});
for(const language of ["en","es"])test("rooted symmetry and full graph assignment "+language,()=>{
  const [smiles,name]=fixtures[0],graph=moleculeFromSmiles(smiles).molecule;
  const canonical=reconcileSystematicName(graph,name);
  const active=presentValidatedSystematicName(canonical,language).name;
  const d=reconcileSystematicName(graph,active);
  const c=d.components.find(c=>c.scopedInternalNumbering?.length);
  const branch=c.scopedInternalNumbering.find(([,n])=>n===2)[0];
  const termini=graph.bonds.flatMap(([a,b])=>a===branch?[b]:b===branch?[a]:[])
    .filter(id=>graph.bonds.filter(([a,b])=>a===id||b===id).length===1);
  assert.equal(termini.length,2);
  const alternate=structuredClone(d),ac=alternate.components.find(x=>x.id===c.id);
  ac.scopedInternalNumbering=ac.scopedInternalNumbering.map(([a,n])=>[n===3?termini.find(id=>id!==a):a,n]);
  assert.deepEqual(verifyChemicalNameEvidence(alternate,graph),[]);
  assert.equal(buildValidatedPriorityReasoning({graph,derivation:alternate,activeName:active,language,profile:"blue-book-2013"}).coverage.coverage,"complete");
  for(const mutate of [
    x=>x.scopedInternalNumbering=x.scopedInternalNumbering.map(([a,n])=>[n===2?termini[0]:a,n]),
    x=>x.scopedWrittenLocants[0].atomId=termini[0],
    x=>x.scopedWrittenLocants[0].start++,
  ]){
    const bad=structuredClone(d);mutate(bad.components.find(x=>x.id===c.id));
    assert.ok(verifyChemicalNameEvidence(bad,graph).length);
  }
  const map=new Map(graph.atoms.map((a,i)=>[a.id,1000+17*(graph.atoms.length-i)]));
  const id=x=>map.get(x),other=structuredClone(graph);
  other.atoms=other.atoms.reverse().map(a=>({...a,id:id(a.id)}));
  other.bonds=other.bonds.reverse().map(([a,b,...rest])=>[id(b),id(a),...rest]);
  other.rings=other.rings.map(r=>({...r,atomIds:r.atomIds.map(id)}));
  assert.deepEqual(verifyChemicalNameEvidence(remap(d,map),other),[]);
});
test("graph-wide correspondence rejects inequivalent stereocentres",()=>{
  const graph=moleculeFromSmiles("C[C@H](O)C/C=C/C[C@H](O)C").molecule;
  const centers=graph.atoms.filter(a=>a.tetrahedralParity);
  assert.equal(centers.length,2);
  const opposite=structuredClone(graph);
  const atom=opposite.atoms.find(a=>a.id===centers[0].id);
  atom.tetrahedralParity=atom.tetrahedralParity==="R"?"S":"R";
  assert.equal(hasStereochemicalCorrespondence(graph,opposite),false);
});
