import assert from "node:assert/strict";
import {test} from "node:test";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {reconcileSystematicName,presentValidatedSystematicName} from "../app/validated-name-derivation.ts";
import {verifyChemicalNameEvidence,buildPedagogicalNameInventory} from "../app/pedagogical-name-inventory.ts";
import {buildValidatedPriorityReasoning} from "../app/reasoning-derivation-adapter.ts";
import {auditPedagogicalCoverage} from "../app/pedagogical-decision-model.ts";

const fixtures=[
  ["CC(C)Cc1ccc(C(C)C(=O)O)cc1","2-[4-(2-methylpropyl)phenyl]propanoic acid"],
  ["COCCc1ccc(OCC(O)CNC(C)C)cc1","1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol"],
  ["CC(=O)Nc1ccc(O)cc1","N-(4-hydroxyphenyl)acetamide"],
  ["CN(C)CCc1ccccc1","N,N-dimethyl-2-phenylethan-1-amine"],
  ["CC(=O)Oc1ccccc1C(=O)O","2-(acetyloxy)benzoic acid"],
  ["COC(=O)c1cc(Br)c(OC)cc1","3-bromo-4-metoxibenzoato de metilo"],
  ["Cn1c(=O)c2c(ncn2C)n(C)c1=O","1,3,7-trimethylpurine-2,6-dione"],
];
function setup(index,language="en"){
  const [smiles,name]=fixtures[index], parsed=moleculeFromSmiles(smiles);
  assert.ok(parsed.ok);
  const graph=parsed.molecule, source=reconcileSystematicName(graph,name);
  assert.ok(source,name);
  const activeName=presentValidatedSystematicName(source,language).name;
  const derivation=reconcileSystematicName(graph,activeName)??source;
  const model=(d=derivation,g=graph,n=activeName)=>buildValidatedPriorityReasoning({
    graph:g,derivation:d,activeName:n,language,profile:"blue-book-2013"});
  return {graph,derivation,activeName,model};
}

test("fresh graph reconciliation is mandatory after edits and succeeds again after restoration",()=>{
  for(const index of [0,2,4,5,6]) for(const language of ["en","es"]){
    const {graph,derivation,activeName,model}=setup(index,language);
    assert.deepEqual(verifyChemicalNameEvidence(derivation,graph),[]);
    const bond=graph.bonds.find(([a,b,o])=>o===2&&[a,b].some(id=>graph.atoms.find(x=>x.id===id)?.element==="O"));
    assert.ok(bond);
    bond[2]=1;
    assert.equal(reconcileSystematicName(graph,derivation.name),null);
    assert.ok(verifyChemicalNameEvidence(derivation,graph).includes("contradictory-chemical-graph"));
    const failed=model();
    assert.equal(failed.coverage.coverage,"unverified",activeName);
    assert.deepEqual(failed.steps,[]);
    assert.ok(!failed.coverageDecisions.length);
    bond[2]=2;
    assert.deepEqual(verifyChemicalNameEvidence(derivation,graph),[]);
    assert.equal(reconcileSystematicName(graph,derivation.name)?.status,"FULL");
  }
});

test("parent, suffix and independent numbering cannot validate their own claims",()=>{
  for(const language of ["en","es"]){
    const {graph,derivation,model}=setup(1,language);
    assert.equal(model().coverage.coverage,"complete");
    const mutations=[
      d=>{d.components.find(c=>c.id==="parent").bondIds=[];},
      d=>{const c=d.components.find(c=>c.id==="suffix");c.atomIds=[14,15];c.bondIds=[[14,15]];},
      d=>{const p=d.components.find(c=>c.id==="parent");p.numbering=p.numbering.map(([id,n])=>[id,4-n]);
        for(const w of p.writtenLocants)w.atomId=w.locant===1?13:w.locant===3?10:11;},
      d=>{const c=d.components.find(c=>c.id==="parent");c.writtenLocants[0].start++;},
      d=>{const c=d.components.find(c=>c.id==="parent");c.numbering[1][0]=13;},
      d=>{d.components=d.components.filter(c=>c.id!=="suffix");},
      d=>{d.components.find(c=>c.id==="group-0").locant=3;},
      d=>{d.components.find(c=>c.scopedWrittenLocants?.length).scopedWrittenLocants[0].atomId=16;},
    ];
    for(const mutate of mutations){
      const copy=structuredClone(derivation);mutate(copy);
      assert.ok(verifyChemicalNameEvidence(copy,graph).length);
      const result=model(copy);
      assert.equal(result.coverage.coverage,"unverified");
      assert.deepEqual(result.steps,[]);
      assert.ok(!result.coverageDecisions.length);
    }
  }
});

test("chemical fingerprints detect graph, identity, stereo, name and evidence changes",()=>{
  const {graph,derivation,model}=setup(0);
  for(const mutate of [
    g=>{g.atoms[0].element="N";},
    g=>{g.bonds[0][0]=g.atoms.at(-1).id;},
    g=>{g.atoms[0].tetrahedralParity=1;},
  ]){
    const changed=structuredClone(graph);mutate(changed);
    assert.ok(verifyChemicalNameEvidence(derivation,changed).length);
    assert.equal(model(derivation,changed).coverage.coverage,"unverified");
  }
  const renamed=structuredClone(derivation);renamed.name+=" invalid";
  assert.ok(verifyChemicalNameEvidence(renamed,graph).length);
  const altered=structuredClone(derivation);delete altered.evidence;
  // Some supported names have no optional construction metadata.
  altered.components.find(c=>c.id==="aryl-prefix").scopedInternalNumbering=[[2,1],[4,2],[1,3]];
  altered.components.find(c=>c.id==="aryl-prefix").scopedWrittenLocants[0].atomId=4;
  assert.ok(buildPedagogicalNameInventory(altered,graph).limitations.length);
});

test("all supported family assignments and complete symmetry choices remain independently verifiable",()=>{
  for(let i=0;i<fixtures.length;i++)for(const language of ["en","es"]){
    const {graph,derivation}=setup(i,language);
    assert.deepEqual(verifyChemicalNameEvidence(derivation,graph),[],fixtures[i][1]);
    for(const assignment of derivation.symmetry?.assignments??[])
      assert.deepEqual(verifyChemicalNameEvidence({...derivation,...assignment},graph),[]);
    const broken=structuredClone(derivation);
    const parent=broken.components.find(c=>c.id==="parent");
    parent.bondIds=[];
    if(derivation.components.find(c=>c.id==="parent").bondIds.length)
      assert.ok(verifyChemicalNameEvidence(broken,graph).length);
  }
});

test("reconstructed graph claims and decision dependencies cannot be replaced",()=>{
  const {graph,derivation,activeName,model}=setup(1);
  for(const mutate of [
    d=>{d.evidence.atomMapping[0][1]=999;},
    d=>{d.evidence.reconstructedGraph.bonds[0][2]=3;},
    d=>{d.evidence.stereo="specified-tetrahedral";},
  ]){
    const copy=structuredClone(derivation);mutate(copy);
    assert.ok(verifyChemicalNameEvidence(copy,graph).length);
    assert.equal(model(copy).coverage.coverage,"unverified");
  }
  const lesson=model(),inventory=lesson.coverage.inventory;
  assert.equal(lesson.coverage.coverage,"complete");
  for(const dependency of ["missing-proof","self"]){
    const decisions=structuredClone(lesson.coverageDecisions);
    const target=decisions.find(d=>d.componentBindings?.some(b=>b.aspect==="identity"));
    target.dependsOn.push(dependency==="self"?target.id:dependency);
    const audit=auditPedagogicalCoverage({name:activeName,chemicalStatus:"FULL",inventory,decisions,
      plan:[],steps:lesson.steps,componentIds:[]});
    assert.notEqual(audit.coverage,"complete");
    assert.ok(audit.causes.some(c=>c.startsWith("unsatisfied-decision-dependencies:")));
  }
});
