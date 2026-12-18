import assert from "node:assert/strict";
import { test } from "node:test";
import { monocyclicTetrahedralLigands } from "../app/acyclic-cip-comparison.ts";
import { inspectTetrahedralCipPriorities } from "../app/double-bond-stereochemistry.ts";
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { addTetrahedralStereoEvidence } from "../app/reasoning-derivation-adapter.ts";
import { reasoningFragmentId } from "../app/reasoning-visual-targets.ts";
import { configurationForTetrahedralPriorityOrder, getPotentialTetrahedralStereoCenterIds,
  getTetrahedralStereoCenters } from "../app/tetrahedral-stereochemistry.ts";

const profile="blue-book-2013";
const edge=([a,b])=>[Math.min(a,b),Math.max(a,b)].join(":");

function parse(smiles) {
  const parsed=moleculeFromSmiles(smiles);
  assert.ok(parsed.ok,smiles);
  return parsed.molecule;
}

// VS080, VS116 and VS213 use the pinned Hanson ValidationSuite labels, independently
// reproduced by rdCIPLabeler 2025.09.6 in the external A3.6c.1 corpus.
const distinct=[
  ["VS080 / P-92.2.1.3", "C[C@H]1[C@H](CCCC1)C", [
    [2,1,"R",2,[3,7,1,null]],[3,2,"S",2,[2,4,8,null]],
  ]],
  ["VS116", "Br[C@]1(C[C@@](CCC1)(CC)C)Cl", [
    [2,1,"R",3,[1,11,3,7]],[4,3,"R",3,[3,5,8,10]],
  ]],
  ["mirror of VS116", "Br[C@@]1(C[C@](CCC1)(CC)C)Cl", [
    [2,1,"S",3,[1,11,3,7]],[4,3,"S",3,[3,5,8,10]],
  ]],
  ["unconfigured cyclooctanol", "OC1CCC(Cl)(Cl)CCCC1", [
    [2,1,"unspecified",4,[1,3,11,null]],
  ]],
];

for (const [label,smiles,centers] of distinct) test(label+" verifies the ring order and the bilingual projection",()=>{
  const graph=parse(smiles);
  assert.deepEqual(getTetrahedralStereoCenters(graph),centers.flatMap(([atomId,,configuration])=>
    configuration==="unspecified"?[]:[{atomId,configuration}]));
  const ringAtoms=label==="unconfigured cyclooctanol"?[2,3,4,5,8,9,10,11]:[2,3,4,5,6,7];
  const numberedAtoms=new Map(ringAtoms.map((id,i)=>[id,i+1]));
  for (const [center,locant,configuration,depth,ranks] of centers) {
    const scope=monocyclicTetrahedralLigands(graph,center);
    const proof=scope.compare(scope.ringRoots);
    assert.equal(proof.kind,"priority");
    assert.equal(proof.depth,depth);
    assert.deepEqual(proof.ringClosurePaths.map(paths=>paths.length),[1,1]);
    for (const [i,[path]] of proof.ringClosurePaths.entries()) {
      assert.deepEqual([path[0],path[1],path.at(-1)],[center,scope.ringRoots[i],center]);
      assert.equal(new Set(path.slice(0,-1)).size,ringAtoms.length);
      assert.ok(path.slice(1).every((id,j)=>graph.bonds.some(b=>edge(b)===edge([path[j],id]))));
    }
    const priorities=inspectTetrahedralCipPriorities(graph,center,true).priorities;
    assert.deepEqual(priorities.map(p=>p.atomId),ranks);
    const reversed={...graph,atoms:graph.atoms.toReversed(),bonds:graph.bonds.toReversed(),rings:undefined};
    assert.deepEqual(inspectTetrahedralCipPriorities(reversed,center,true).priorities.map(p=>p.atomId),ranks);
    if (configuration!=="unspecified") {
      assert.equal(configurationForTetrahedralPriorityOrder(reversed,center,ranks),configuration);
      assert.equal(configurationForTetrahedralPriorityOrder(graph,center,[ranks[1],ranks[0],...ranks.slice(2)]),
        configuration==="R"?"S":"R");
    }
    for (const language of ["es","en"]) {
      const steps=[];
      addTetrahedralStereoEvidence({steps,graph,numberedAtoms,profile,language,source:"local"});
      const step=steps.find(s=>s.semanticRole==="stereo");
      const decision=step.tetrahedralDecisions.find(d=>d.id==="tetrahedral."+center);
      assert.equal(decision.result,configuration);
      assert.deepEqual(decision.locants,[locant]);
      assert.match(decision.rule,/P-92\.1\.4\.3/);
      assert.match(decision.why[language],new RegExp((language==="es"?"esfera ":"sphere ")+depth));
      assert.match(decision.why[language],language==="es"?/Ambas rutas del anillo empiezan en carbono.*primera diferencia.*copia terminal/
        :/Both ring paths start with carbon.*first difference.*terminal copy/);
      const fragments=[step.fragments,...step.fragments.additionalFragments];
      const centerControl=fragments.find(f=>f.semanticId==="stereo-center:"+center);
      const centerTarget=step.fragmentTargets[reasoningFragmentId(step.number,centerControl)];
      assert.deepEqual(centerTarget.atomIds,[center]);
      assert.deepEqual(centerTarget.locants,[[center,locant]]);
      for (const p of priorities.filter(p=>p.ringPath)) {
        const fragment=fragments.find(f=>f.semanticId==="stereo-ligand:"+center+":"+p.rank);
        const target=step.fragmentTargets[reasoningFragmentId(step.number,fragment)];
        assert.match(fragment.text,language==="es"?/ruta del anillo/:/ring path/);
        assert.deepEqual(target.atomIds,p.branchAtomIds);
        assert.deepEqual(target.bondIds,p.branchBondIds);
        assert.ok(!target.atomIds.includes(center));
        assert.ok(target.bondIds.some(b=>edge(b)===edge([center,p.atomId])));
        assert.ok(target.bondIds.every(b=>graph.bonds.some(g=>edge(g)===edge(b))));
      }
    }
  }
  if (label==="VS116") {
    const paths=inspectTetrahedralCipPriorities(graph,2,true).priorities.filter(p=>p.ringPath);
    assert.deepEqual(paths.map(p=>p.branchBondIds.map(edge).sort()),[
      ["2:3","3:4","4:10","4:5","4:8"].sort(),["2:7","6:7","5:6"].sort(),
    ]);
  }
});

for (const [label,smiles] of [["symmetric cyclohexanol","OC1CCC(F)(F)CC1"],
  ["VS213 / remote pseudoasymmetry","O[C@H]1CC[C@@](CC1)(Cl)C"]]) test(label+" has no certified uppercase descriptor",()=>{
  const graph=parse(smiles), scope=monocyclicTetrahedralLigands(graph,2);
  assert.equal(scope.compare(scope.ringRoots).kind,"equal");
  assert.equal(scope.compare(scope.ringRoots,{depth:2,occurrences:1024}).kind,"resource-limit");
  assert.equal(inspectTetrahedralCipPriorities(graph,2,true),null);
  assert.ok(!getPotentialTetrahedralStereoCenterIds(graph).includes(2));
  const steps=[];
  addTetrahedralStereoEvidence({steps,graph,profile,language:"en",source:"local"});
  assert.deepEqual(steps,[]);
});
