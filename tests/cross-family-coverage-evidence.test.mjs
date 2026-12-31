import assert from "node:assert/strict";
import {test} from "node:test";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {reconcileSystematicName,presentValidatedSystematicName} from "../app/validated-name-derivation.ts";
import {buildValidatedPriorityReasoning} from "../app/reasoning-derivation-adapter.ts";
import {auditPedagogicalCoverage} from "../app/pedagogical-decision-model.ts";

function lesson(smiles,name,language="en"){
  const graph=moleculeFromSmiles(smiles).molecule;
  const derivation=reconcileSystematicName(graph,name);
  assert.equal(derivation?.status,"FULL",name);
  const activeName=presentValidatedSystematicName(derivation,language).name;
  const localized=reconcileSystematicName(graph,activeName)??derivation;
  return {graph,derivation,model:buildValidatedPriorityReasoning({
    graph,derivation:localized,activeName,language,profile:"blue-book-2013"
  })};
}

test("scoped written locants and integrated composition support the final audit",()=>{
  const {graph,model}=lesson("CC(C)Cc1ccc(C(C)C(=O)O)cc1",
    "2-[4-(2-methylpropyl)phenyl]propanoic acid");
  assert.equal(model.coverage.coverage,"complete");
  const units=model.coverage.inventory.components;
  for(const [id,scope,locant] of [["aryl.attachment-locant","parent",2],
    ["aryl.written.0","aryl",4],["aryl-prefix.written.0","aryl-prefix",2]]){
    const unit=units.find(c=>c.id===id);
    assert.equal(unit?.numberingScope,scope);
    assert.deepEqual(unit.locants,[locant]);
    assert.ok(graph.atoms.some(a=>a.id===unit.atomIds[0]));
    assert.equal(model.coverage.componentCoverage.find(c=>c.componentId===id)?.status,"explained");
  }
});

test("related rooted branches keep parent, ring and branch locants separate",()=>{
  for(const [smiles,name] of [
    ["CC(C)Cc1ccc(C(CC)C(=O)O)cc1","2-[4-(2-methylpropyl)phenyl]butanoic acid"],
    ["CC(C)Cc1cccc(C(C)C(=O)O)c1","2-[3-(2-methylpropyl)phenyl]propanoic acid"],
  ]) for(const language of ["en","es"]){
    const {model}=lesson(smiles,name,language);
    assert.equal(model.coverage.coverage,"complete",name+":"+model.coverage.causes);
    assert.ok(model.coverage.inventory.components.some(c=>c.numberingScope==="aryl-prefix"&&c.aspect==="locants"));
  }
});

test("Spanish acid spans are parsed independently and retain graph identities",()=>{
  const smiles="CC(C)Cc1ccc(C(C)C(=O)O)cc1";
  const name="2-[4-(2-methylpropyl)phenyl]propanoic acid";
  const {graph,derivation,model}=lesson(smiles,name,"es");
  assert.equal(model.coverage.coverage,"complete");
  const localized=reconcileSystematicName(graph,presentValidatedSystematicName(derivation,"es").name);
  assert.ok(localized);
  for(const source of derivation.components){
    const target=localized.components.find(c=>c.id===source.id);
    assert.deepEqual(target.atomIds,source.atomIds);
    assert.deepEqual(target.bondIds,source.bondIds);
    assert.equal(target.parentId,source.parentId);
    assert.equal(localized.name.slice(target.start,target.end),target.text);
    for(const locant of target.scopedWrittenLocants??[])
      assert.equal(localized.name.slice(locant.start,locant.end),String(locant.locant));
  }
  const units=model.coverage.inventory.components;
  assert.equal(units.find(c=>c.id==="suffix.identity.0").text,"ácido");
  assert.equal(units.find(c=>c.id==="parent").text,"propanoico");
  assert.equal(units.find(c=>c.id==="suffix").text,"oico");
  assert.equal(units.find(c=>c.id==="aryl.attachment-locant").start,6);
  assert.equal(units.find(c=>c.id==="aryl.written.0").start,9);
  assert.equal(units.find(c=>c.id==="aryl-prefix.written.0").start,12);
  const branch=localized.components.find(c=>c.id==="aryl-prefix");
  const backbone=branch.scopedInternalNumbering;
  assert.equal(backbone.length,3,"propil backbone");
  const methyl=branch.atomIds.filter(id=>!backbone.some(([atom])=>atom===id));
  assert.equal(methyl.length,1,"metil branch");
  const c2=backbone.find(([,locant])=>locant===2)[0];
  assert.ok(graph.bonds.some(([a,b])=>a===c2&&b===methyl[0]||b===c2&&a===methyl[0]));
  const ring=localized.components.find(c=>c.id==="aryl").atomIds.filter(id=>!branch.atomIds.includes(id));
  assert.equal(ring.length,6,"fenil ring");
  assert.ok(graph.rings.some(r=>r.kind==="aromatic"&&r.atomIds.every(id=>ring.includes(id))));
  for(const broken of [
    "ácido 3-[4-(2-metilpropil)fenil]propanoico",
    "ácido 2-[3-(2-metilpropil)fenil]propanoico",
    "ácido 2-[4-(1-metilpropil)fenil]propanoico",
    "ácido 2-[4-(2-metilpropil)fenil)propanoico",
    "ácido 2-[4-(2-metilpropil]fenil]propanoico",
    "acido 2-[4-(2-metilpropil)fenil]propanoico",
  ]) assert.equal(reconcileSystematicName(graph,broken),null,broken);
  assert.doesNotMatch(localized.name,/\([RS]\)/);
});

test("composition evidence reaches the final bilingual audit",()=>{
  const smiles="COCCc1ccc(OCC(O)CNC(C)C)cc1";
  const name="1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol";
  for(const language of ["en","es"]){
    const {model}=lesson(smiles,name,language);
    assert.equal(model.coverage.coverage,"complete",language+":"+model.coverage.causes);
    assert.ok(model.coverage.explainedDecisions.includes("substituent-composition:group-6"));
    assert.ok(model.coverage.explainedDecisions.includes("name.complete-assembly"));
  }
});

test("wrong written locants and missing graph evidence cannot establish coverage",()=>{
  const graph=moleculeFromSmiles("CC(C)Cc1ccc(C(C)C(=O)O)cc1").molecule;
  assert.notEqual(reconcileSystematicName(graph,"2-[3-(2-methylpropyl)phenyl]propanoic acid")?.status,"FULL");
  const inventory={name:"2",sourceName:"2",syntax:[],limitations:[],components:[{
    id:"x",role:"locant",aspect:"locants",text:"2",start:0,end:1,numberingScope:"ring",
    locants:[2],dependsOn:[],atomIds:[],bondIds:[],evidence:"insufficient"
  }]};
  const audit=auditPedagogicalCoverage({name:"2",chemicalStatus:"FULL",inventory,
    decisions:[],plan:[],steps:[],componentIds:[]});
  assert.notEqual(audit.coverage,"complete");
  assert.equal(audit.componentCoverage[0].status,"insufficient-evidence");
});
