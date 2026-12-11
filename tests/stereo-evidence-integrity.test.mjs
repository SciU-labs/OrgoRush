import assert from "node:assert/strict";
import {after,before,test} from "node:test";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {createCompoundContextResolver} from "../app/compound-context.ts";
import {addDoubleBondEvidence,addTetrahedralStereoEvidence,buildValidatedPriorityReasoning} from "../app/reasoning-derivation-adapter.ts";
import {analyzeStructuralEquivalence,hasStereochemicalCorrespondence} from "../app/structural-derivation.ts";
import {presentValidatedSystematicName,reconcileGeometricNameAlternative,reconcileSystematicName} from "../app/validated-name-derivation.ts";
import {loadExerciseChemistry} from "./helpers/exercise-chemistry.mjs";

const profile="blue-book-2013";
const graph=smiles=>{
  const parsed=moleculeFromSmiles(smiles);
  assert.ok(parsed.ok,parsed.error);
  return parsed.molecule;
};
const edge=([a,b])=>[Math.min(a,b),Math.max(a,b)].join(":");
let chemistry;
before(async()=>{chemistry=await loadExerciseChemistry();});
after(async()=>{await chemistry?.close();});

for (const [smiles,formula,count] of [
  ["CC/C=C/C=C\\CC","–CH=CH–CH₂–CH₃",2],
  ["CC/C=C\\C=C\\CC","–CH=CH–CH₂–CH₃",2],
  ["C/C=C/CC=CC","–CH₂–CH=CH–CH₃",2],
  ["C/C=C/CC#CC","–CH₂–C≡C–CH₃",1],
  ["C/C=C/C(C)CC","–CH(CH₃)–CH₂–CH₃",1],
  ["C/C=C/CC(C)(C)C","–CH₂–C(CH₃)(CH₃)–CH₃",1],
  ["C/C=C/CC(=O)N","–CH₂–C(=O)–NH₂",1],
  ["C/C=C/CC","–CH₂–CH₃",1],
  ["C/C=C/c1ccccc1",null,1],
]) test("complete ligand representation for "+smiles,()=>{
  const g=graph(smiles);
  const keys=new Set(g.bonds.map(edge));
  for (const language of ["en","es"]) {
    const steps=[];
    addDoubleBondEvidence({steps,graph:g,language,profile,source:"local"});
    const [stage]=steps;
    if(formula)assert.equal(stage.explanation.split(formula).length-1,count);
    else assert.match(stage.explanation,language==="en"?/aromatic ring/:/anillo aromático/);
    for (const unit of stage.doubleBondUnits)for(const end of unit.unit.ends)for(const ligand of end.ligands) {
      if(ligand.atomId===null)continue;
      const ids=new Set(ligand.branchAtomIds);
      const physical=g.bonds.filter(([a,b])=>ids.has(a)&&ids.has(b)
        || edge([a,b])===edge([end.atomId,ligand.atomId]));
      assert.deepEqual(ligand.branchBondIds.map(edge).sort(),physical.map(edge).sort());
      assert.ok(ligand.branchBondIds.every(bond=>keys.has(edge(bond))));
      const [a,b]=unit.unit.atomIds;
      const semanticId=`stereo:ez:${Math.min(a,b)}:${Math.max(a,b)}:ligand:${end.atomId}:${ligand.atomId}`;
      const fragments=[stage.fragments,...stage.fragments.additionalFragments];
      const fragment=fragments.find(item=>item.semanticId===semanticId);
      assert.ok(fragment,semanticId);
      assert.deepEqual([...fragment.atomIds].sort((x,y)=>x-y),[end.atomId,...ligand.branchAtomIds].sort((x,y)=>x-y));
      assert.deepEqual(fragment.bondIds.map(edge).sort(),physical.map(edge).sort());
    }
  }
});

test("tetrahedral evidence uses the same unsaturated tree and preserves its configuration",()=>{
  const g=graph("C[C@H](O)C/C=C/C");
  for(const language of ["en","es"]) {
    const steps=[];
    addDoubleBondEvidence({steps,graph:g,language,profile,source:"local"});
    addTetrahedralStereoEvidence({steps,graph:g,language,profile,source:"local"});
    assert.equal(steps.length,1);
    const [tetrahedral]=steps[0].tetrahedralDecisions;
    assert.match(tetrahedral.explanation[language],/–CH₂–CH=CH–CH₃/);
    assert.equal(tetrahedral.result,g.atoms.find(atom=>atom.tetrahedralParity).tetrahedralParity);
  }
});

function reverseParent(g) {
  const path=chemistry.engine.analyzeMolecule(g).mainChain;
  return new Map(path.map((id,i)=>[id,path[path.length-1-i]]));
}
test("parent reversal compares explicitly specified geometry and preserves unknown geometry",()=>{
  const [e,z,unknown,diene,partial]=["C/C=C/C","C/C=C\\C","CC=CC","CC/C=C/C=C\\CC","C/C=C/CC=CC"].map(graph);
  for(const g of [e,z,unknown])assert.equal(hasStereochemicalCorrespondence(g,g,reverseParent(g)),true);
  assert.equal(analyzeStructuralEquivalence(e,e),null,"the historical correspondence contract remains conservative");
  assert.equal(hasStereochemicalCorrespondence(e,z),false);
  assert.equal(hasStereochemicalCorrespondence(e,unknown),false);
  assert.equal(hasStereochemicalCorrespondence(diene,diene,reverseParent(diene)),false);
  assert.equal(hasStereochemicalCorrespondence(partial,partial,reverseParent(partial)),false);
  const reflected={...e,atoms:e.atoms.toReversed().map(atom=>({...atom,x:-atom.x})),
    bonds:e.bonds.toReversed().map(([a,b,...rest])=>[b,a,...rest])};
  assert.equal(hasStereochemicalCorrespondence(e,reflected),true);
});

test("an E/Z-preserving reversal still compares the absolute states of both stereocentres",()=>{
  const g=graph("C[C@H](O)C/C=C/C[C@H](O)C");
  const atoms=g.atoms.filter(a=>a.tetrahedralParity);
  assert.equal(atoms.length,2);
  const reversal=reverseParent(g);
  assert.equal(reversal.get(atoms[0].id),atoms[1].id);
  const same={...g,atoms:g.atoms.map(atom=>atom.id===atoms[1].id?{...atom,tetrahedralParity:atoms[0].tetrahedralParity}:atom)};
  const opposite={...g,atoms:g.atoms.map(atom=>atom.id===atoms[1].id?{...atom,tetrahedralParity:atoms[0].tetrahedralParity==="R"?"S":"R"}:atom)};
  assert.equal(hasStereochemicalCorrespondence(same,same,reversal),true);
  assert.equal(hasStereochemicalCorrespondence(opposite,opposite,reversal),false);
});

for(const [smiles,configuration] of [["c1ccccc1/C=C/c1ccccc1","E"],["c1ccccc1/C=C\\c1ccccc1","Z"]])
test("verified external name alternatives require the actual "+configuration+" geometry",()=>{
  const g=graph(smiles);
  const opposite=configuration==="E"?"Z":"E";
  assert.equal(reconcileSystematicName(g,"("+configuration+")-stilbene"),null);
  assert.equal(reconcileGeometricNameAlternative(g,["("+opposite+")-1,2-Diphenylethene"]),null);
  const model=reconcileGeometricNameAlternative(g,
    ["("+configuration+")-stilbene","("+opposite+")-1,2-Diphenylethene","("+configuration+")-1,2-Diphenylethene"]);
  assert.equal(model.status,"FULL");
  for(const language of ["en","es"]) {
    const name=presentValidatedSystematicName(model,language).name;
    assert.equal(name,language==="en"?"("+configuration+")-1,2-diphenylethene":"("+configuration+")-1,2-difenileteno");
    const stereo=buildValidatedPriorityReasoning({derivation:model,graph:g,activeName:name,language,profile})
      .steps.find(step=>step.semanticRole==="stereo");
    assert.equal(stereo.doubleBondUnits[0].decision.result,configuration);
    assert.equal(stereo.doubleBondUnits[0].scope.written.text,configuration);
  }
});

test("PubChem lookup carries the full isomeric SMILES and rejects the opposite configuration",async()=>{
  const smiles="c1ccccc1/C=C/c1ccccc1";
  const queryPath="/rest/pug/compound/smiles/cids/JSON";
  for(const [provided,expected] of [
    ["C(\\c1ccccc1)=C/c1ccccc1","verified"],
    ["C(\\c1ccccc1)=C\\c1ccccc1","identity-mismatch"],
  ]) {
    const lookups=[];
    const resolver=createCompoundContextResolver({fetchImpl:async input=>{
      const url=new URL(String(input));
      if(url.hostname!=="pubchem.ncbi.nlm.nih.gov")return new Response(null,{status:404});
      if(url.pathname.endsWith("/cids/JSON")){
        lookups.push([url.pathname,url.searchParams.get("smiles")]);
        return Response.json({IdentifierList:{CID:[638088]}});
      }
      if(url.pathname.includes("/property/")){
        return Response.json({PropertyTable:{Properties:[{CID:638088,SMILES:provided,IUPACName:"(E)-stilbene"}]}});
      }
      return Response.json({});
    }});
    const result=await resolver.resolve({canonicalSmiles:smiles},"es");
    assert.deepEqual(lookups,[[queryPath,smiles]]);
    assert.equal(result.pubchemStatus,expected);
    assert.equal(result.pubchem?.iupacName,expected==="verified"?"(E)-stilbene":undefined);
  }
});

test("FULL R/S retains the validated internal scope of a substituent",()=>{
  const g=graph("CNC[C@H](O)c1ccc(O)c(O)c1");
  const actual=chemistry.engine.analyzeMolecule(g);
  assert.ok(actual);
  const proof=reconcileSystematicName(g,"4-[(1R)-1-hydroxy-2-(methylamino)ethyl]benzene-1,2-diol")
    ??reconcileSystematicName(g,"4-[(1S)-1-hydroxy-2-(methylamino)ethyl]benzene-1,2-diol");
  assert.equal(proof.status,"FULL");
  const reasoning=buildValidatedPriorityReasoning({derivation:proof,graph:g,profile,language:"en"});
  const decisions=reasoning.steps.find(step=>step.semanticRole==="stereo").tetrahedralDecisions;
  assert.equal(decisions.length,1);
  assert.deepEqual(decisions[0].locants,[1]);
  assert.ok(decisions[0].numberingScope && decisions[0].numberingScope!=="parent");
  assert.equal(decisions[0].result,g.atoms.find(atom=>atom.tetrahedralParity).tetrahedralParity);
});
