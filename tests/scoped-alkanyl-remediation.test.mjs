import assert from "node:assert/strict";
import test from "node:test";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {reconcileSystematicName,presentValidatedSystematicName} from "../app/validated-name-derivation.ts";
import {withNamedAlkanylEvidence,verifiedScopedAlkanylLocant,retainedSimpleAlkanyl} from "../app/named-alkanyl-evidence.ts";
import {buildValidatedPriorityReasoning} from "../app/reasoning-derivation-adapter.ts";

test("rooted alkanyl proofs reconstruct all numberings and reject corrupted evidence",()=>{
  for(const [smiles,en,es] of [
    ["NCCC","propan-1-yl","propan-1-il"],["NC(C)C","propan-2-yl","propan-2-il"],
    ["NCCCC","butan-1-yl","butan-1-il"],["NC(C)CC","butan-2-yl","butan-2-il"],
    ["NC(CC)CC","pentan-3-yl","pentan-3-il"]
  ]) for(const name of [en,es]){
    const graph=moleculeFromSmiles(smiles).molecule;
    const atomIds=graph.atoms.filter(a=>a.element==="C").map(a=>a.id);
    const bondIds=graph.bonds.map(([a,b])=>[a,b]);
    const component=withNamedAlkanylEvidence(graph,[{id:"alkyl",role:"prefix",text:name,start:0,end:name.length,
      atomIds,bondIds,numbering:[]}])[0];
    const written=component.scopedWrittenLocants[0];
    assert.ok(verifiedScopedAlkanylLocant(graph,component,written,name),name);
    for(const mutate of [
      c=>delete c.equivalentInternalNumberings,
      c=>c.scopedWrittenLocants[0].atomId=atomIds.find(id=>id!==written.atomId),
      c=>c.internalNumbering[0][1]=99,
      c=>c.equivalentInternalNumberings[0][0][1]=99,
      c=>c.bondIds=[],
      c=>c.bondIds=[[atomIds[0],999]],
      c=>c.scopedWrittenLocants[0].start++,
    ]){
      const copy=structuredClone(component);mutate(copy);
      assert.equal(verifiedScopedAlkanylLocant(graph,copy,copy.scopedWrittenLocants[0],name),false,name);
    }
  }
});

test("a correct parent alcohol locant cannot cover corrupted nested alkanyl evidence",()=>{
  const graph=moleculeFromSmiles("COCCc1ccc(OCC(O)CNC(C)C)cc1").molecule;
  const base="1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol";
  const proof=reconcileSystematicName(graph,base);
  for(const language of ["en","es"]){
    const name=presentValidatedSystematicName(proof,language).name;
    const original=reconcileSystematicName(graph,name);
    const coverage=d=>buildValidatedPriorityReasoning({graph,derivation:d,activeName:name,language,profile:"blue-book-2013"}).coverage?.coverage;
    assert.equal(coverage(original),"complete",language);
    for(const mutate of [
      c=>delete c.equivalentInternalNumberings,
      c=>{c.scopedWrittenLocants[0].atomId=16;c.internalNumbering=[[16,2],[15,1],[17,3]];},
      c=>c.internalNumbering[0][1]=99,
      c=>c.bondIds=[],
      c=>c.bondIds=[[10,11]],
      c=>c.scopedWrittenLocants[0].end++,
    ]){
      const copy=structuredClone(original);
      const component=copy.components.find(c=>c.equivalentInternalNumberings?.length&&c.scopedWrittenLocants?.length);
      mutate(component);
      assert.notEqual(coverage(copy),"complete",language);
    }
  }
});

test("retained alkyl and amino constructions are classified independently",()=>{
  const graph=moleculeFromSmiles("CC(C)(C)NCC(O)c1ccc(O)c(CO)c1").molecule;
  const proof=reconcileSystematicName(graph,"4-[2-(tert-butylamino)-1-hydroxyethyl]-2-(hydroxymethyl)phenol");
  assert.ok(proof);
  for(const language of ["en","es"]){
    const name=presentValidatedSystematicName(proof,language).name;
    const derivation=reconcileSystematicName(graph,name)??proof;
    const model=buildValidatedPriorityReasoning({graph,derivation,language,activeName:name,profile:"blue-book-2013"});
    const decisions=model.pedagogicalDecisions;
    const alkyl=decisions.find(d=>d.result==="tert-butyl"||d.result==="terc-butil");
    assert.match(alkyl.rule,/P-29.1.1; P-29.6.1/);
    const amino=decisions.find(d=>d.result.includes("butylamino")||d.result.includes("butilamino"));
    assert.match(amino.rule,/P-29.1.2; P-29.4.1/);
  }
  const alkyl=proof.components.find(c=>c.text==="tert-butyl");
  assert.equal(retainedSimpleAlkanyl(graph,{...alkyl,atomIds:alkyl.atomIds.slice(1)}),undefined);
  assert.equal(retainedSimpleAlkanyl(graph,{...alkyl,bondIds:[]}),undefined);
});

test("amino substitution uses the named child and the actual N attachment",async()=>{
  const {namedSubstitutedAmino}=await import("../app/substituent-composition-pedagogy.ts");
  for(const [smiles,alkyl] of [["CNC","methyl"],["CNCC","ethyl"],["CNC(C)C","propan-2-yl"],["CNC(C)CC","butan-2-yl"],["CNC(C)(C)C","tert-butyl"]]){
    const graph=moleculeFromSmiles(smiles).molecule;
    const nitrogen=graph.atoms.find(a=>a.element==="N").id;
    const attached=graph.bonds.find(([a,b])=>a===nitrogen||b===nitrogen);
    const outside=attached[0]===nitrogen?attached[1]:attached[0];
    const ids=graph.atoms.map(a=>a.id).filter(id=>id!==nitrogen&&id!==outside);
    const child={id:"alkyl",parentId:"amino-group",role:"prefix",text:alkyl,start:0,end:alkyl.length,
      atomIds:ids,bondIds:graph.bonds.filter(([a,b])=>ids.includes(a)||ids.includes(b)).map(([a,b])=>[a,b]),numbering:[]};
    const amino={...child,id:"amino",text:"amino",atomIds:[nitrogen]};
    const group={...child,id:"amino-group",text:alkyl+"amino",atomIds:[nitrogen,...ids]};
    assert.ok(namedSubstitutedAmino(graph,group,[child,amino]),alkyl);
    assert.equal(namedSubstitutedAmino(graph,{...group,text:"hydroxy"+group.text},[child,amino]),false);
    assert.equal(namedSubstitutedAmino(graph,group,[{...child,bondIds:[]},amino]),false);
  }
});

test("localized acid summaries retain the complete verified parent name",async()=>{
  const {mappedSinglePrefixSummary}=await import("../app/name-construction-pedagogy.ts");
  const graph=moleculeFromSmiles("CC(C)Cc1ccc(C(C)C(=O)O)cc1").molecule;
  const derivation=reconcileSystematicName(graph,"2-[4-(2-methylpropyl)phenyl]propanoic acid");
  const activeName=presentValidatedSystematicName(derivation,"es").name;
  const root=derivation.components.find(c=>c.role==="substituent"&&c.parentId==="parent");
  const localizedNames=new Map([["parent","propan"],[root.id,"4-(2-metilpropil)fenil"]]);
  const explanation=mappedSinglePrefixSummary({graph,derivation,language:"es",activeName,localizedNames});
  assert.match(explanation,/ácido propanoico/);
});
