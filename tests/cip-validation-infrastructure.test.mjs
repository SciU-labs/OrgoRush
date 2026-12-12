import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { evaluate, evaluateFixtures, matchesTopology, verdict } from "../scripts/cip-validation/diagnostic.mjs";
import { externalRows } from "../scripts/cip-validation/external.mjs";

const data = name => JSON.parse(readFileSync(new URL("./fixtures/cip-advanced/"+name,import.meta.url)));
const fixtures = data("oracle.json");
const byId = id => fixtures.find(f=>f.id===id);

test("frozen independent oracles correspond to every authored case and comparison",()=>{
  const inputs=data("cases.json");
  assert.equal(new Set(fixtures.map(f=>f.id)).size,inputs.length);
  for(const input of inputs) {
    const f=byId(input.id);
    for(const key of ["smiles","witness","rule","depth","gate","equivalentTo","tags"]) assert.deepEqual(f[key],input[key]);
    assert.equal(f.oracle,"RDKit 2025.09.6");
    if(f.equivalentTo) assert.equal(f.expected,byId(f.equivalentTo).expected);
    for(const [i,side] of (f.priorities ?? []).entries()){
      assert.equal(new Set(side).size,side.length);
      for(const atom of side.filter(Number.isInteger)) assert.ok(f.topology.bonds.some(([a,b])=>
        a===atom && b===f.unit[i] || b===atom && a===f.unit[i]));
    }
  }
  assert.deepEqual(byId("isotope").priorities,[[3,2,"2H@1",null]]);
  assert.notEqual(byId("alcohol").expected,byId("enantiomer").expected);
  assert.notEqual(byId("ez-one").expected,byId("ez-opposite").expected);
});

test("consolidated priorities, certified depths and descriptors survive representation changes",()=>{
  const rows=evaluateFixtures(fixtures);
  for(const f of fixtures.filter(f=>f.gate || f.equivalentTo)) {
    const row=rows.find(r=>r.id===f.id);
    if(f.gate) assert.equal(row.status,"correct-sufficient",f.id);
    assert.equal(row.obtained,f.expected,f.id);
    assert.deepEqual(row.priorities,f.priorities,f.id);
    assert.ok(Object.values(row.invariance).every(Boolean),f.id);
    if(f.gate && f.depth) {
      assert.equal(row.depth,f.depth);
      assert.deepEqual(row.pedagogicalPriorities,f.priorities);
    }
  }
});

test("deep correct assignment needs an actual complete priority decision to count as explained",()=>{
  const row=evaluate(byId("ez-deep"));
  assert.equal(row.expectedDepth,3);
  assert.equal(row.obtained,"Z");
  assert.deepEqual(row.priorities,[[4,2],[8,null]]);
  if(!row.proof) {
    assert.equal(row.status,"correct-incomplete");
    assert.deepEqual(row.endpointDepths,[null,1]);
    assert.equal(row.depth,null);
  } else {
    assert.equal(row.depth,3);
    assert.equal(row.status,"correct-sufficient");
  }
});

test("a wrong label, incorrect ranked roots, absent oracle and exhausted evidence remain distinct",()=>{
  const f=byId("halogens"), correct=evaluate(f);
  assert.equal(verdict(f,{...correct,obtained:"S"}),"incorrect-configuration");
  assert.equal(verdict(f,{...correct,priorities:[[1,2,3,4]]}),"correct-incomplete");
  assert.equal(verdict(f,{...correct,proof:null}),"correct-incomplete");
  assert.equal(verdict(f,{...correct,obtained:null}),"unresolved");
  assert.equal(verdict({...f,expected:null},correct),"unverifiable");
  assert.equal(verdict({...f,unsupported:"axial"},correct),"out-of-scope");
  assert.equal(evaluate(byId("equivalent")).equivalence,true);
  assert.equal(evaluate(byId("ez-long-tie")).equivalence,false);
  const isotope=evaluate(byId("isotope"));
  assert.equal(isotope.status,"import-error");
  assert.equal(isotope.depth,null);
});

test("unverified source topology or a disconnected unit never supplies a locant or assignment",()=>{
  const f=byId("ez-one"), graph=moleculeFromSmiles(f.smiles).molecule;
  assert.equal(matchesTopology(graph,f.topology),true);
  assert.equal(evaluate({...f,topology:{...f.topology,elements:["C","N","C","C"]}}).status,"unverifiable");
  assert.equal(evaluate({...f,unit:[1,4]}).status,"unverifiable");
  assert.equal(evaluate({...f,unit:[27]}).status,"unverifiable");
});

test("external rows join both alkene labels once, preserving source and editor numbering",()=>{
  const f=byId("ez-one"), source={id:"example",smiles:f.smiles,labels:["2E","3E"],reference:"",
    types:["CT"],rules:["1a"],graph:{...f.topology,rings:[],indices:{1:1,2:2,3:3,4:4},codes:{"2-3":"E"}}};
  const [row,...rest]=externalRows(source);
  assert.equal(rest.length,0);
  assert.equal(row.sourceUnit,"2-3");
  assert.deepEqual(row.unit,[2,3]);
  assert.equal(row.rdkit,"E");
  assert.equal(row.status,"correct-sufficient");
  assert.notEqual(externalRows({...source,labels:["2E"]})[0].status,"correct-sufficient");
  assert.equal(externalRows({...source,labels:[]})[0].status,"unverifiable");
  assert.equal(externalRows({...source,rules:["1a","5"]})[0].requiredRule,null);
});
