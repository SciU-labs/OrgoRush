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
test("branched locant and incomplete alkanyl bond evidence fail closed",()=>{
  for(const [smiles,english,componentId] of [
    ["CC(C)Cc1ccc(C(C)C(=O)O)cc1","2-[4-(2-methylpropyl)phenyl]propanoic acid","aryl-prefix"],
    ["COCCc1ccc(OCC(O)CNC(C)C)cc1","1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol",null],
  ]){
    const graph=moleculeFromSmiles(smiles).molecule, proof=reconcileSystematicName(graph,english);
    for(const language of ["en","es"]){
      const activeName=presentValidatedSystematicName(proof,language).name;
      const original=reconcileSystematicName(graph,activeName);
      const coverage=derivation=>buildValidatedPriorityReasoning({graph,derivation,activeName,language,profile:"blue-book-2013"}).coverage?.coverage;
      assert.equal(coverage(original),"complete");
      const changed=structuredClone(original);
      const c=componentId?changed.components.find(x=>x.id===componentId):changed.components.find(x=>x.equivalentInternalNumberings?.length&&x.scopedWrittenLocants?.length);
      if(componentId){c.scopedInternalNumbering=[[2,1],[4,2],[1,3]];c.scopedWrittenLocants[0].atomId=4;}
      else c.bondIds=c.bondIds.filter(([a,b])=>!(a===15&&b===16||a===16&&b===15));
      assert.notEqual(coverage(changed),"complete",language+" "+english);
      if(componentId){
        c.numbering=[[4,2]];
        c.writtenLocants=c.scopedWrittenLocants;
        delete c.scopedWrittenLocants;
        assert.notEqual(coverage(changed),"complete",language+" altered numbering fields");
        const alternative=structuredClone(original);
        alternative.components.find(x=>x.id===componentId).equivalentInternalNumberings=[[[4,2],[2,1],[1,3]]];
        assert.notEqual(coverage(alternative),"complete",language+" false equivalent path");
      }
    }
  }
});
test("complete component evidence rejects lost internal and attachment bonds across families",()=>{
  for(const [smiles,name,id] of [
    ["CC(C)Cc1ccc(C(C)C(=O)O)cc1","2-[4-(2-methylpropyl)phenyl]propanoic acid","aryl"],
    ["CC(=O)Nc1ccc(O)cc1","N-(4-hydroxyphenyl)acetamide","aryl"],
    ["COCCc1ccc(OCC(O)CNC(C)C)cc1","1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol","group-0"],
    ["COCCc1ccc(OCC(O)CNC(C)C)cc1","1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol","group-30"],
  ]){
    const graph=moleculeFromSmiles(smiles).molecule, source=reconcileSystematicName(graph,name);
    for(const language of ["en","es"]){
      const localized=presentValidatedSystematicName(source,language).name;
      const original=reconcileSystematicName(graph,localized)??source;
      const activeName=original.name;
      const coverage=derivation=>buildValidatedPriorityReasoning({graph,derivation,activeName,language,profile:"blue-book-2013"}).coverage?.coverage;
      assert.equal(coverage(original),"complete",name+" "+language);
      const target=original.components.find(c=>c.id===id)||original.components.find(c=>c.role==="substituent"&&c.atomIds.length===(id==="group-0"?11:4));
      assert.ok(target,name+" "+id);
      const owner=original.components.find(c=>c.id===target.parentId), atoms=new Set(target.atomIds), ownerAtoms=new Set(owner.atomIds);
      const internal=graph.bonds.find(([a,b])=>atoms.has(a)&&atoms.has(b));
      const boundary=graph.bonds.find(([a,b])=>atoms.has(a)&&ownerAtoms.has(b)&&!atoms.has(b)||atoms.has(b)&&ownerAtoms.has(a)&&!atoms.has(a));
      for(const [kind,edge] of [["internal",internal],["boundary",boundary]]){
        assert.ok(edge,name+" "+kind);
        const d=structuredClone(original),c=d.components.find(c=>c.id===target.id);
        c.bondIds=c.bondIds.filter(([a,b])=>!(a===edge[0]&&b===edge[1]||a===edge[1]&&b===edge[0]));
        assert.notEqual(coverage(d),"complete",name+" "+language+" "+kind);
      }
    }
  }
});
test("substituted alkanyl numbering reconstructs distinct branch paths",async()=>{
  const {verifiedSubstitutedAlkanylLocant}=await import("../app/named-alkanyl-evidence.ts");
  for(const [smiles,en,es,numbering,branch] of [
    ["FC(C)CC","1-methylpropyl","1-metilpropil",[[2,1],[4,2],[5,3]],2],
    ["FCC(C)CC","2-methylbutyl","2-metilbutil",[[2,1],[3,2],[5,3],[6,4]],3],
  ]) for(const text of [en,es]){
    const graph=moleculeFromSmiles(smiles).molecule;
    const component={id:"branch",role:"prefix",text,start:0,end:text.length,
      atomIds:graph.atoms.filter(a=>a.element==="C").map(a=>a.id),
      bondIds:graph.bonds.map(([a,b])=>[a,b]),numbering:[],scopedInternalNumbering:numbering,
      scopedWrittenLocants:[{start:0,end:1,atomId:branch,locant:Number(text[0])}]};
    assert.equal(verifiedSubstitutedAlkanylLocant(graph,component,component.scopedWrittenLocants[0],text),true,text);
    const bad=structuredClone(component);bad.scopedWrittenLocants[0].atomId=bad.atomIds.find(id=>id!==branch);
    assert.equal(verifiedSubstitutedAlkanylLocant(graph,bad,bad.scopedWrittenLocants[0],text),false,text);
    const missing=structuredClone(component);missing.bondIds.pop();
    assert.equal(verifiedSubstitutedAlkanylLocant(graph,missing,missing.scopedWrittenLocants[0],text),false,text);
  }
});
test("overlapping nested regions cannot omit internal bonds from coverage",()=>{
  const graph=moleculeFromSmiles("COCCc1ccc(OCC(O)CNC(C)C)cc1").molecule;
  const source=reconcileSystematicName(graph,"1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol");
  for(const language of ["en","es"]){
    const activeName=presentValidatedSystematicName(source,language).name;
    const original=reconcileSystematicName(graph,activeName);
    const coverage=derivation=>buildValidatedPriorityReasoning({graph,derivation,activeName,language,profile:"blue-book-2013"}).coverage?.coverage;
    assert.equal(coverage(original),"complete");
    for(const [text,edge] of [[language==="en"?"2-methoxy":"2-metoxi",[2,1]],[language==="en"?"phenoxy":"fenoxi",[8,7]]]){
      const copy=structuredClone(original), component=copy.components.find(c=>c.text===text);
      assert.ok(component,text);
      component.bondIds=component.bondIds.filter(([a,b])=>!(a===edge[0]&&b===edge[1]||a===edge[1]&&b===edge[0]));
      assert.notEqual(coverage(copy),"complete",language+" "+text);
    }
    const boundary=structuredClone(original);
    const methoxy=boundary.components.find(c=>c.text===(language==="en"?"2-methoxy":"2-metoxi"));
    methoxy.bondIds=methoxy.bondIds.filter(([a,b])=>!(a===2&&b===3||a===3&&b===2));
    assert.notEqual(coverage(boundary),"complete",language+" nested attachment");
  }
});
test("reconciled hierarchy and attachment evidence survive partial highlight regions",()=>{
  for(const [smiles,name] of [
    ["COCCc1ccc(OCC(O)CNC(C)C)cc1","1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol"],
    ["CC(C)Cc1ccc(C(C)C(=O)O)cc1","2-[4-(2-methylpropyl)phenyl]propanoic acid"],
  ]){
    const graph=moleculeFromSmiles(smiles).molecule, source=reconcileSystematicName(graph,name);
    for(const language of ["en","es"]){
      const activeName=presentValidatedSystematicName(source,language).name;
      const original=reconcileSystematicName(graph,activeName);
      const coverage=derivation=>buildValidatedPriorityReasoning({graph,derivation,activeName,language,profile:"blue-book-2013"}).coverage?.coverage;
      assert.equal(coverage(original),"complete",language+" "+name);
      if(smiles.startsWith("CO")){
        const copy=structuredClone(original);
        const parent=copy.components.find(c=>c.text===(language==="en"?"2-methoxy":"2-metoxi"));
        assert.ok(parent);
        copy.components=copy.components.filter(c=>c.parentId!==parent.id);
        assert.notEqual(coverage(copy),"complete",language+" missing oxygen children");
        delete copy.evidence;
        assert.notEqual(coverage(copy),"complete",language+" missing construction evidence and children");
        const leaf=structuredClone(original).components.find(c=>c.text===(language==="en"?"phenoxy":"fenoxi"));
        const altered=structuredClone(original), target=altered.components.find(c=>c.id===leaf.id);
        target.bondIds=target.bondIds.filter(([a,b])=>!(a===8&&b===9||a===9&&b===8));
        assert.notEqual(coverage(altered),"complete",language+" missing phenoxy attachment");
        const nitrogen=structuredClone(original);
        const group=nitrogen.components.find(c=>c.text.includes(language==="en"?"ylamino":"ilamino"));
        assert.ok(group);
        nitrogen.components=nitrogen.components.filter(c=>c.parentId!==group.id);
        assert.notEqual(coverage(nitrogen),"complete",language+" missing nitrogen children");
      }else{
        const copy=structuredClone(original);
        copy.components=copy.components.filter(c=>c.id!=="aryl-prefix");
        assert.notEqual(coverage(copy),"complete",language+" missing carbon child");
      }
    }
  }
});
