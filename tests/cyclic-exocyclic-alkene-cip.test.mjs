import assert from "node:assert/strict";
import { test } from "node:test";
import { moleculeFromSmiles, moleculeToSmiles } from "../app/openchemlib-adapter.ts";
import { exocyclicCarbocyclicAlkene } from "../app/acyclic-cip-comparison.ts";
import { inspectDoubleBondStereochemistry as inspect, inspectDoubleBondUnit as unit,
  inspectDoubleBondCipPriorities } from "../app/double-bond-stereochemistry.ts";
import { doubleBondDecision } from "../app/double-bond-pedagogy.ts";
import { getTetrahedralStereoCenters } from "../app/tetrahedral-stereochemistry.ts";
import { hasStereochemicalCorrespondence } from "../app/structural-derivation.ts";
import { addDoubleBondEvidence } from "../app/reasoning-derivation-adapter.ts";
import { reasoningFragmentId } from "../app/reasoning-visual-targets.ts";

function graph(smiles) {
  const parsed=moleculeFromSmiles(smiles);
  assert.ok(parsed.ok,smiles);
  return parsed.molecule;
}
const original=String.raw`C/C=C/1\C/C(/CC1)=C/C`;
const edge=([a,b])=>[Math.min(a,b),Math.max(a,b)].join(":");

for (const [smiles,expected] of [[original,["Z","E"]],
  [String.raw`C/C=C/1\C/C(/CC1)=C\C`,["Z","Z"]]]) {
  test("exocyclic priorities and geometry: "+smiles,()=>{
    const g=graph(smiles);
    for (const [i,[a,b,high]] of [[2,3,[1,4]],[5,8,[4,9]]].entries()) {
      const result=inspect(g,a,b), evidence=unit(g,a,b);
      assert.deepEqual(result.priorityAtomIds,high);
      assert.equal(result.configuration,expected[i]);
      assert.equal(evidence.state,"specified");
      const ringEnd=evidence.ends.find(end=>end.comparison?.ringPaths);
      assert.equal(ringEnd.comparison.sphere,3);
      const proof=ringEnd.comparison.deep;
      assert.equal(proof.kind,"priority");
      assert.equal(proof.rule,"P-92.2.1");
      assert.deepEqual(proof.layers[proof.higher][2][proof.block].map(n=>n.z),[6,6,6]);
      assert.deepEqual(proof.layers[1-proof.higher][2][proof.block].map(n=>n.z),[6,1,1]);
      const physical=new Set(g.bonds.map(edge));
      for (const side of evidence.ends) for (const ligand of side.ligands)
        assert.ok(ligand.branchBondIds.every(bond=>physical.has(edge(bond))));
      const decision=doubleBondDecision(evidence,()=> "ligand");
      assert.match(decision.rule,/P-92\.1\.4\.3/);
      assert.match(decision.why.es,/esfera 3.*copia terminal/);
      assert.match(decision.why.en,/sphere 3.*terminal copy/);
      assert.ok(inspectDoubleBondCipPriorities(g,a,b));
      assert.equal(inspect(g,b,a).configuration,expected[i]);
    }
  });
}

test("renumbering, insertion order and reflection preserve the exocyclic assignment",()=>{
  const g=graph(original), id=n=>n*7+31;
  const changed={...g,rings:undefined,atoms:g.atoms.toReversed().map(a=>({...a,id:id(a.id),x:-a.x})),
    bonds:g.bonds.toReversed().map(([a,b,...rest])=>[id(b),id(a),...rest])};
  for (const [a,b] of [[2,3],[5,8]]) {
    const before=inspect(g,a,b), after=inspect(changed,id(a),id(b));
    assert.equal(after.configuration,before.configuration);
    assert.deepEqual(after.priorityAtomIds,before.priorityAtomIds.map(id));
  }
});

test("other exocyclic structures distinguish priority, equivalence and unspecified geometry",()=>{
  const specified=graph("C/C=C1/CC(C)CC1"), unspecified=graph("CC=C1CC(C)CC1"), equal=graph("CC=C1CCCC1");
  assert.equal(unit(specified,2,3).state,"specified");
  assert.equal(unit(unspecified,2,3).state,"unspecified");
  assert.equal(inspect(unspecified,2,3).configuration,null);
  assert.equal(unit(equal,2,3).state,"nonstereogenic");
  assert.equal(inspect(equal,2,3).configuration,null);
  const bridged={...specified,bonds:[...specified.bonds,[4,7,1]]};
  assert.equal(exocyclicCarbocyclicAlkene(bridged,2,3),undefined);
  assert.equal(inspect(bridged,2,3).configuration,null);
});

test("acyclic and mixed controls retain their assignments",()=>{
  assert.equal(inspect(graph("C/C=C/C"),2,3).configuration,"E");
  const mixed=graph("F/C=C/[C@H](Cl)Br");
  assert.equal(inspect(mixed,2,3).configuration,"E");
  assert.equal(getTetrahedralStereoCenters(mixed)[0].configuration,"R");
  assert.deepEqual(getTetrahedralStereoCenters(graph("C[C@H]1[C@H](CCCC1)C"))
    .map(c=>c.configuration),["R","S"]);
});

test("single exocyclic alkene survives SMILES round trip",()=>{
  const g=graph("C/C=C1/CC(C)CC1"), exported=moleculeToSmiles(g);
  assert.ok(exported.ok);
  const next=graph(exported.smiles), bond=next.bonds.find(b=>b[2]===2);
  assert.equal(inspect(next,bond[0],bond[1]).configuration,inspect(g,2,3).configuration);
  assert.equal(unit(next,bond[0],bond[1]).state,"specified");
});

test("two exocyclic configurations survive round trip under a single graph correspondence",()=>{
  const g=graph(original), exported=moleculeToSmiles(g);
  assert.ok(exported.ok);
  assert.ok(hasStereochemicalCorrespondence(g,graph(exported.smiles)));
});

test("both exocyclic decisions retain bilingual explanations and physical visual targets",()=>{
  const g=graph(original);
  for (const language of ["es","en"]) {
    const steps=[];
    const decisions=addDoubleBondEvidence({steps,graph:g,language,profile:"blue-book-2013",source:"local"});
    assert.deepEqual(decisions.map(d=>d.result),["Z","E"]);
    const step=steps.find(s=>s.semanticRole==="stereo");
    const fragments=[step.fragments,...step.fragments.additionalFragments];
    for (const {unit:evidence} of step.doubleBondUnits) {
      for (const end of evidence.ends) for (const ligand of end.ligands) {
        if (ligand.atomId===null) continue;
        const [a,b]=evidence.atomIds;
        const id=`stereo:ez:${Math.min(a,b)}:${Math.max(a,b)}:ligand:${end.atomId}:${ligand.atomId}`;
        const fragment=fragments.find(f=>f.semanticId===id);
        assert.ok(fragment,id);
        const target=step.fragmentTargets[reasoningFragmentId(step.number,fragment)];
        assert.deepEqual(target.atomIds,[end.atomId,...ligand.branchAtomIds]);
        assert.deepEqual(target.bondIds,ligand.branchBondIds);
      }
    }
  }
});
