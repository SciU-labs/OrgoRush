import test from "node:test";
import assert from "node:assert/strict";
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { reconcileSystematicName, presentValidatedSystematicName } from "../app/validated-name-derivation.ts";
import { namedAlkanylEvidence, namedSubstitutedAlkanyl } from "../app/named-alkanyl-evidence.ts";
import { classifyRegion } from "../app/substituent-composition-pedagogy.ts";
import { buildValidatedPriorityReasoning } from "../app/reasoning-derivation-adapter.ts";
import { auditPedagogicalCoverage } from "../app/pedagogical-decision-model.ts";

function region(smiles,text,exclude=1) {
  const graph=moleculeFromSmiles(smiles).molecule;
  const atomIds=graph.atoms.filter(a=>a.id!==exclude).map(a=>a.id);
  const bondIds=graph.bonds.map(([a,b])=>[a,b]);
  return {graph,component:{text,start:0,end:text.length,atomIds,bondIds,numbering:[]},
    boundary:graph.bonds.filter(([a,b])=>atomIds.includes(a)!==atomIds.includes(b)).map(([a,b])=>[a,b])};
}

test("alkanyl naming and substitutive construction distinguish identical graphs",()=>{
  for(const [smiles,name,position] of [
    ["FC","methyl",1],["FCC","ethyl",1],["FCCC","propan-1-yl",1],
    ["FC(C)C","propan-2-yl",2],["FCCCC","butan-1-yl",1],["FC(C)CC","butan-2-yl",2],
    ["FC(C)C","propan-2-il",2],["FC(C)CC","butan-2-il",2],
  ]){
    const {graph,component,boundary}=region(smiles,name);
    const proof=namedAlkanylEvidence(graph,component);
    assert.ok(proof,name);assert.equal(proof.position,position);
    assert.ok(proof.paths.every(p=>p[position-1]===proof.root));
    assert.equal(classifyRegion(graph,component.atomIds,boundary),"simple");
    assert.equal(namedAlkanylEvidence(graph,{...component,bondIds:[]}),undefined);
  }
  for(const [smiles,name] of [["FCC(C)C","2-methylpropyl"],["FC(C)C","1-methylethyl"],["FCC(C)C","2-metilpropil"]]){
    const {graph,component,boundary}=region(smiles,name);
    assert.ok(namedSubstitutedAlkanyl(graph,component),name);
    assert.equal(classifyRegion(graph,component.atomIds,boundary,[],[{atomIds:component.atomIds,type:"compound"}]),"compound");
  }
  for(const [smiles,expected] of [["FNC(C)C","compound"],["FNCC(C)C","complex"]]){
    const {graph,component,boundary}=region(smiles,"");
    assert.equal(classifyRegion(graph,component.atomIds,boundary),expected);
  }
  const bad=region("FC(C)C","propan-1-yl");
  assert.equal(namedAlkanylEvidence(bad.graph,bad.component),undefined);
});

test("written locants require independent scoped graph evidence in both languages",()=>{
  const graph=moleculeFromSmiles("COCCc1ccc(OCC(O)CNC(C)C)cc1").molecule;
  const source=reconcileSystematicName(graph,"1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol");
  for(const language of ["en","es"]){
    const activeName=presentValidatedSystematicName(source,language).name;
    const derivation=reconcileSystematicName(graph,activeName);
    const model=buildValidatedPriorityReasoning({graph,derivation,activeName,language,profile:"blue-book-2013"});
    assert.equal(model.coverage.coverage,"complete");
    const alkyl=derivation.components.find(c=>c.internalNumbering?.length===3&&c.scopedWrittenLocants?.length);
    assert.ok(alkyl);
    const proof=namedAlkanylEvidence(graph,alkyl);
    assert.equal(proof.paths.length,2);
    const token=alkyl.scopedWrittenLocants[0];
    assert.equal(activeName.slice(token.start,token.end),"2");
    assert.equal(token.atomId,proof.root);
    assert.ok(model.coverage.writtenLocantAudit.some(t=>t.start===token.start&&t.verified&&t.scopes.includes(alkyl.id)));
    const altered=structuredClone(derivation);
    const target=altered.components.find(c=>c.id===alkyl.id);
    target.scopedWrittenLocants=[];target.internalNumbering=[];
    const incomplete=buildValidatedPriorityReasoning({graph,derivation:altered,activeName,language,profile:"blue-book-2013"});
    assert.notEqual(incomplete.coverage.coverage,"complete");
    assert.ok(incomplete.coverage.writtenLocantAudit.some(t=>t.start===token.start&&!t.verified));
    for(const change of [
      c=>{c.scopedWrittenLocants[0].locant=1;},
      c=>{c.scopedWrittenLocants[0].atomId=derivation.components[0].atomIds[0];},
      c=>{c.internalNumbering=[];},
      c=>{c.bondIds=[];},
      c=>{c.scopedWrittenLocants[0].start++;},
    ]){
      const copy=structuredClone(derivation);change(copy.components.find(c=>c.id===alkyl.id));
      const result=buildValidatedPriorityReasoning({graph,derivation:copy,activeName,language,profile:"blue-book-2013"});
      assert.notEqual(result.coverage.coverage,"complete");
    }
    const input={name:activeName,chemicalStatus:"FULL",inventory:structuredClone(model.coverage.inventory),
      decisions:model.coverageDecisions,plan:[],componentIds:[],
      steps:model.steps.map(s=>({...s,decisionIds:s.decisionIds??[]}))};
    const unit=input.inventory.components.find(c=>c.aspect==="locants"&&c.start===token.start);
    unit.numberingScope="parent";
    assert.notEqual(auditPedagogicalCoverage(input).coverage,"complete");
  }
});

test("primary acid lessons own each skeleton fact once",()=>{
  for(const [smiles,name] of [
    ["CC(C)Cc1ccc(C(C)C(=O)O)cc1","2-[4-(2-methylpropyl)phenyl]propanoic acid"],
    ["CC(C)C(=O)O","2-methylpropanoic acid"],
    ["O=C(O)c1ccccc1","benzoic acid"],
  ]){
    const graph=moleculeFromSmiles(smiles).molecule,source=reconcileSystematicName(graph,name);
    assert.ok(source,name);
    for(const language of ["en","es"]){
      const activeName=presentValidatedSystematicName(source,language).name;
      const derivation=reconcileSystematicName(graph,activeName);
      const model=buildValidatedPriorityReasoning({graph,derivation,activeName,language,profile:"blue-book-2013"});
      const lesson=model.steps.find(s=>s.semanticRole==="parent").explanation;
      for(const re of [/Its root is /g,/Its carbon bonds are single/g,/Su raíz es /g,/Sus enlaces carbono-carbono son simples/g])
        assert.ok([...lesson.matchAll(re)].length<=1,lesson);
      if(name.endsWith("propanoic acid")){
        const root=language==="en"?/Its root is prop-/g:/Su raíz es prop-/g;
        const saturation=language==="en"?/Its carbon bonds are single/g:/Sus enlaces carbono-carbono son simples/g;
        assert.equal([...lesson.matchAll(root)].length,1,lesson);
        assert.equal([...lesson.matchAll(saturation)].length,1,lesson);
      }
    }
  }
});

test("numeric syntax is distinguished from written locants",()=>{
  const result=auditPedagogicalCoverage({name:"(2R,3S)-[13CH2+]-iron(2+)-butan-2-ol",chemicalStatus:"PARTIAL",
    decisions:[],steps:[],plan:[],componentIds:[]});
  assert.deepEqual(result.writtenLocantAudit.map(t=>t.text),["2"]);
  assert.equal(result.writtenLocantAudit[0].verified,false);
});
