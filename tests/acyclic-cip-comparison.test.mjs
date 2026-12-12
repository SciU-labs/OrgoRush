import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {compareAcyclicLigands} from "../app/acyclic-cip-comparison.ts";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {evaluateFixtures} from "../scripts/cip-validation/diagnostic.mjs";

const oracle=JSON.parse(readFileSync(new URL("./fixtures/cip-advanced/oracle.json",import.meta.url)));
const graph = s => moleculeFromSmiles(s).molecule;
const rows=evaluateFixtures(oracle);

test("independent deep assignments have complete evidence with invariant rooted orders",()=>{
  for(const id of ["ez-deep","ez-reverse","ez-fourth","ez-fifth","th-third","th-fourth","hierarchy","ez-both-deep","th-distal-carbonyl"]){
    const row=rows.find(r=>r.id===id);
    assert.equal(row.status,"correct-sufficient",id);
    assert.equal(row.depth,row.expectedDepth,id);
    assert.deepEqual(row.expectedPriorities,row.pedagogicalPriorities,id);
    assert.ok(Object.values(row.invariance).every(Boolean),id);
  }
  assert.deepEqual(rows.find(r=>r.id==="ez-both-deep").endpointDepths,[3,3]);
});

test("ethyl and propyl tie at I and II and first differ on a real carbon path at III",()=>{
  const g=graph("CC/C(CCC)=C/C");
  const proof=compareAcyclicLigands(g,{center:3,otherEnd:7},[4,2]);
  assert.equal(proof.kind,"priority");
  assert.equal(proof.higher,0);
  const numbers=side=>proof.layers[side].map(layer=>layer.map(block=>block.map(n=>n.z)));
  assert.deepEqual(numbers(0).slice(0,2),[[[6]],[[6,1,1]]]);
  assert.deepEqual(numbers(1).slice(0,2),numbers(0).slice(0,2));
  assert.deepEqual(numbers(0)[2][proof.block],[6,1,1]);
  assert.deepEqual(numbers(1)[2][proof.block],[1,1,1]);
  assert.deepEqual(proof.layers[0][2][proof.block][0].path,[3,4,5,6]);
  assert.equal(proof.layers[1][2][proof.block][0].atom,null);
  assert.equal(compareAcyclicLigands(g,{center:7,otherEnd:3},[8,null]).depth,1);
});

test("earlier spheres precede subtrees; parent block precedence breaks a global multiset tie",()=>{
  for(const [id,higher,depth] of [["breadth",1,2],["hierarchy",0,3]]){
    const f=oracle.find(x=>x.id===id);
    const proof=compareAcyclicLigands(graph(f.smiles),{center:2},[3,7]);
    assert.equal(proof.higher,higher);
    assert.equal(proof.depth,depth);
    if(id==="hierarchy"){
      const multisets=proof.layers.map(layers=>layers[2].flat().map(n=>n.z).sort());
      assert.deepEqual(...multisets);
    }
  }
  assert.equal(rows.find(r=>r.id==="breadth").status,"correct-sufficient");
});

test("distal duplicate oxygen points back to the actual carbonyl bond",()=>{
  const f=oracle.find(x=>x.id==="th-distal-carbonyl");
  const proof=compareAcyclicLigands(graph(f.smiles),{center:2},[3,6]);
  assert.equal(proof.depth,3);
  assert.equal(proof.duplicates,true);
  const copy=proof.layers[0][2].flat().find(n=>n.origin==="duplicate");
  assert.deepEqual(copy.path,[2,3,4,5]);
  assert.equal(copy.atom,5);
});

test("equality, out-of-scope chemistry, invalid roots and resource exhaustion remain distinct",()=>{
  const g=graph("CC=C(C)C");
  const roots={center:3,otherEnd:2};
  assert.equal(compareAcyclicLigands(g,roots,[4,5]).kind,"equal");
  assert.equal(compareAcyclicLigands(g,roots,[2,4]).kind,"unresolved");
  const cycle=graph("O[C@H](C1CC1)C(C)C");
  assert.equal(compareAcyclicLigands(cycle,{center:2},[3,6]).kind,"unsupported-rule");
  for(const budget of [{depth:1,occurrences:100},{depth:20,occurrences:2}])
    assert.equal(compareAcyclicLigands(g,roots,[4,5],budget).kind,"resource-limit");
  const hGraph={atoms:[{id:1},{id:2,element:"H"}],bonds:[[1,2,1]]};
  assert.equal(compareAcyclicLigands(hGraph,{center:1},[2,null]).kind,"equal");
  hGraph.atoms[1].isotope=2;
  assert.equal(compareAcyclicLigands(hGraph,{center:1},[2,null]).kind,"unsupported-rule");
  const long=oracle.find(x=>x.id==="ez-long-tie");
  assert.equal(compareAcyclicLigands(graph(long.smiles),{center:12,otherEnd:25},[13,11]).depth,12);
  assert.equal(rows.find(r=>r.id===long.id).proof,null);
});
