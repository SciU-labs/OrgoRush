import assert from "node:assert/strict";
import {after,before,test} from "node:test";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {formatStereochemicalName, inspectDoubleBondUnit, setCisTransGeometry} from "../app/double-bond-stereochemistry.ts";
import {addDoubleBondEvidence, addTetrahedralStereoEvidence, buildStructuralPriorityReasoning, buildValidatedPriorityReasoning} from "../app/reasoning-derivation-adapter.ts";
import {deriveStructuralComponents} from "../app/structural-derivation.ts";
import {presentValidatedSystematicName, reconcileSystematicName} from "../app/validated-name-derivation.ts";
import {reasoningFragmentId} from "../app/reasoning-visual-targets.ts";
import {loadExerciseChemistry} from "./helpers/exercise-chemistry.mjs";

const profile="blue-book-2013";
const edge=([a,b])=>[Math.min(a,b),Math.max(a,b)].join(":");
const stereo=steps=>steps.find(step=>step.semanticRole==="stereo");
let chemistry;
before(async()=>{chemistry=await loadExerciseChemistry();});
after(async()=>{await chemistry?.close();});

function graph(smiles) {
  const result=moleculeFromSmiles(smiles);
  assert.ok(result.ok,result.error);
  return result.molecule;
}
function units(g) {
  return g.bonds.filter(b=>b[2]===2).map(([a,b])=>inspectDoubleBondUnit(g,a,b)).filter(Boolean);
}
function local(g,language="en") {
  const analysis=chemistry.engine.analyzeMolecule(g);
  const name=formatStereochemicalName(g,analysis.mainChain,analysis.name,{explicitDoubleBonds:true});
  const steps=[];
  const decisions=addDoubleBondEvidence({steps,graph:g,language,profile,source:"local",numberedAtoms:analysis.numberedAtoms,activeName:name});
  addTetrahedralStereoEvidence({steps,graph:g,language,profile,source:"local",numberedAtoms:analysis.numberedAtoms});
  return {analysis,name,steps,decisions};
}

for (const [smiles,state,descriptor] of [
  ["C/C=C/C","specified","E"],["C/C=C\\C","specified","Z"],["CC=CC","unspecified",null],
  ["C=CCC","nonstereogenic",null],["CC(C)=CC","nonstereogenic",null],
  ["C=C","nonstereogenic",null],["CC=C","nonstereogenic",null],
]) test(`${smiles} identifies configuration independently of the automatic layout`,()=>{
  const g=graph(smiles),[unit]=units(g);
  assert.equal(unit.state,state);
  assert.equal(unit.configuration,descriptor);
  assert.equal(unit.configurationSpecified,state==="specified");
  assert.equal(unit.ends.length,2);
  if(state==="nonstereogenic")assert.ok(unit.ends.some(end=>end.equivalent));
  else assert.ok(unit.ends.every(end=>end.comparison?.sphere===1));
  const reflected={...g,atoms:g.atoms.toReversed().map(atom=>({...atom,x:-atom.x})),
    bonds:g.bonds.toReversed().map(([a,b,...rest])=>[b,a,...rest])};
  const reverse=inspectDoubleBondUnit(reflected,...unit.atomIds.toReversed());
  assert.equal(reverse.state,state);
  assert.equal(reverse.configuration,descriptor);
  assert.equal(reverse.relationship,unit.relationship);
  const explanation=stereo(local(g).steps);
  if(state==="unspecified"){
    assert.match(explanation.explanation,/unspecified/);
    assert.match(explanation.advancedExplanation,/Ξ/);
    assert.ok(!explanation.doubleBondUnits[0].scope.written);
  }
  if (state==="nonstereogenic")assert.equal(explanation.advancedExplanation,undefined);
});

// Slash pairs give the relative relationship of the explicitly written roots.
// For the halogen cases, the left preferred branch is opposite the written
// slash root, while the right preferred branch is the slash root.
for(const [smiles,configuration,spheres,higher] of [
  ["C/C=C/CC","E",[1,1],[6,6]],
  ["C/C=C(C)/CC","E",[1,2],[6,6]],
  ["C/C(Cl)=C/C","Z",[1,1],[17,6]],
  ["F/C(Cl)=C(Br)/I","Z",[1,1],[17,53]],
  ["C/C=C/C(=O)O","E",[1,1],[6,6]],
  ["C/C=C(C)/C(=O)O","E",[1,2],[6,8]],
])test(`${smiles} explains the first difference of each independent comparison`,()=>{
  const g=graph(smiles),[unit]=units(g);
  assert.equal(unit.configuration,configuration);
  assert.deepEqual(unit.ends.map(end=>end.comparison.sphere),spheres);
  assert.deepEqual(unit.ends.map(end=>end.comparison.higherAtomicNumber),higher);
  for (const language of ["es","en"]){
    const [decision]=local(g,language).decisions;
    assert.equal(decision.result,configuration);
    assert.deepEqual(decision.bondIds[0],unit.atomIds[0]===decision.bondIds[0][0]?unit.atomIds:unit.atomIds.toReversed());
    assert.equal(decision.rule.includes("P-92.1.4.2"),higher.includes(8));
    if(spheres.includes(2))assert.match(decision.why[language],higher.includes(8)?/\[O, O, O\].*\[H, H, H\]/:/\[C, H, H\].*\[H, H, H\]/);
    const actual=new Set(g.bonds.map(edge));
    assert.ok(decision.bondIds.every(bond=>actual.has(edge(bond))));
  }
});

test("the editor's reference pair and the normative hydrogen pair are distinguished",()=>{
  const g=graph("F/C(Cl)=C(Cl)/Br");
  const cis=setCisTransGeometry(g,"cis");
  assert.ok(cis.ok);
  const [unit]=units(cis.molecule);
  assert.equal(unit.configuration,"E");
  const rationale=local(cis.molecule).decisions[0].why.en;
  assert.match(rationale,/one end has two non-hydrogen ligands/);
  assert.match(local(graph("C/C=C\\C")).decisions[0].why.en,/two hydrogens as cis/);
});

test("more distant ligands, cumulenes, rings, aromatic bonds and carbonyls have no unearned decision",()=>{
  const deep=graph("CC/C(CCC)=C/C"),[unit]=units(deep);
  assert.equal(unit.state,"specified");
  assert.equal(unit.configuration,"Z");
  assert.deepEqual(unit.ends.map(end=>end.comparison.sphere),[3,1]);
  for(const language of ["en","es"]) {
    const model=local(deep,language);
    assert.ok(stereo(model.steps).decisionIds.includes(model.decisions[0].id));
    assert.match(model.decisions[0].why[language], /\[C, H, H\].*\[H, H, H\]/);
  }
  for(const smiles of ["CC=C=CC","C1=CCCCC1","c1ccccc1","CC(=O)C"])assert.deepEqual(units(graph(smiles)),[],smiles);
  const steps=[];
  assert.deepEqual(addDoubleBondEvidence({steps,graph:graph("C/C=C/C"),language:"en",source:"local",profile:"iupac-1979-legacy"}),[]);
  assert.deepEqual(steps,[]);
});

test("all parent double bonds retain their own configurations through symmetry and partial specification",()=>{
  for(const [smiles,descriptors] of [["C/C=C/C=C/C",["E","E"]],["C/C=C\\C=C/C",["Z","Z"]],
    ["C/C=C/C=C\\C",["Z","E"]],["C/C=C/CC=C",[null,"E"]]]){
    const {steps}=local(graph(smiles));
    assert.deepEqual(stereo(steps).doubleBondUnits.map(item=>item.unit.configuration),descriptors);
  }
  {
    const g=graph("C/C=C/CC=CC");
    const {analysis,steps}=local(g);
    assert.equal(analysis.geometricNumbering,undefined);
    const marked=g.bonds.find(bond=>bond[3]);
    const found=stereo(steps).doubleBondUnits;
    assert.equal(found.find(item=>edge(item.unit.atomIds)===edge(marked)).unit.configuration,"E");
    assert.equal(found.find(item=>edge(item.unit.atomIds)!==edge(marked)).unit.state,"unspecified");
  }
  for (const smiles of ["CC/C=C/C=C\\CC","CC/C=C\\C=C\\CC"]) {
    const g=graph(smiles),{analysis,name,steps}=local(g);
    assert.equal(name,"(3Z,5E)-octa-3,5-dieno");
    assert.deepEqual(analysis.geometricNumbering.selected.map(d=>d.configuration),["Z","E"]);
    const numbered=chemistry.engine.buildActiveIupacReasoning({molecule:g,analyses:{current:analysis,legacy:analysis},
      convention:"current",language:"es",displayedName:name,generatedNames:[name],canHighlight:true}).steps.find(s=>s.nameRole==="numbering");
    assert.match(numbered.geometricNumberingDecision.rule,/P-14\.4\(j\)/);
    assert.deepEqual(stereo(steps).doubleBondUnits.map(item=>item.scope.written.text),["3Z","5E"]);
    assert.equal((stereo(steps).advancedExplanation.match(/P-93\.4\.2\.1\.2/g)??[]).length,1);
  }
  const acid=local(graph("C/C=C/C=C\\C(=O)O"));
  assert.equal(acid.analysis.geometricNumbering,undefined);
  assert.equal(acid.analysis.numberedAtoms.get(6),1);
});

test("local and structural routes preserve R/S alongside the E/Z explanation",()=>{
  const g=graph("C[C@H](O)C/C=C/C");
  for (const language of ["es","en"]) {
    const partial=deriveStructuralComponents(g,"unverified");
    assert.equal(partial.status,"PARTIAL");
    const model=buildStructuralPriorityReasoning({derivation:partial,graph:g,language,profile});
    const localModel=local(g,language);
    for(const item of [model,localModel]){
      const stage=stereo(item.steps);
      assert.equal(item.steps.filter(s=>s.semanticRole==="stereo").length,1);
      assert.equal(stage.doubleBondUnits[0].unit.configuration,"E");
      assert.ok(stage.tetrahedralDecisions.length);
      assert.equal((stage.advancedExplanation.match(/P-92\.2\.1\b/g)??[]).length,1);
    }
    assert.equal(stereo(model.steps).doubleBondUnits[0].scope,undefined);
    assert.equal(stereo(model.steps).doubleBondUnits[0].decision.nameFragments.length,0);
  }
});

test("inconsistent locants and name tokens preserve only the graph-backed evidence",()=>{
  for(const numberedAtoms of [new Map([[2,2.5],[3,3.5]]),new Map([[2,2],[3,3],[4,3]])]){
    const steps=[];
    addDoubleBondEvidence({steps,graph:graph("C/C=C/C"),language:"en",profile,source:"local",
      numberedAtoms,activeName:"(2E)-but-2-ene"});
    const [item]=stereo(steps).doubleBondUnits;
    assert.equal(item.unit.configuration,"E");
    assert.equal(item.scope,undefined);
    assert.deepEqual(item.decision.nameFragments,[]);
  }
  const steps=[];
  addDoubleBondEvidence({steps,graph:graph("C/C=C/C"),language:"en",profile,source:"local",
    numberedAtoms:new Map([[2,2],[3,3]]),activeName:"(2Z)-but-2-ene"});
  const [item]=stereo(steps).doubleBondUnits;
  assert.equal(item.unit.configuration,"E");
  assert.deepEqual(item.decision.nameFragments,[]);
});

test("alkylidene visual locants stay in their verified scope when bond endpoints reverse",()=>{
  const g=graph("CCC/C(CCCCC)=C/C");
  const analysis=chemistry.engine.analyzeMolecule(g);
  const substituent=analysis.substituents.find(item=>item.attachment);
  assert.ok(substituent);
  const {parentAtomId,rootAtomId}=substituent.attachment;
  const locant=substituent.locant;
  const attachment={parentAtomId,rootAtomId,locant,substituentName:substituent.name};
  for(const graph of [g,{...g,bonds:g.bonds.map(([a,b,...rest])=>[b,a,...rest])}]) {
    const steps=[];
    addDoubleBondEvidence({steps,graph,language:"es",profile,source:"local",activeName:analysis.name,
      numberedAtoms:analysis.numberedAtoms,substituentAttachments:[attachment]});
    const stage=stereo(steps);
    const fragments=[stage.fragments,...stage.fragments.additionalFragments];
    const target=key=>{
      const fragment=fragments.find(item=>item.semanticId.endsWith(key));
      assert.ok(fragment,key);
      return stage.fragmentTargets[reasoningFragmentId(stage.number,fragment)];
    };
    assert.deepEqual(target(":bond").locants,[[parentAtomId,locant]]);
    assert.deepEqual(target(":descriptor").bondIds,[[parentAtomId,rootAtomId]]);
    assert.deepEqual(target(":descriptor:locant").atomIds,[parentAtomId]);
    assert.deepEqual(target(`:end:${rootAtomId}`).locants,[[rootAtomId,1]]);
  }
  const model=local(graph("C/C=C/C"));
  const stage=stereo(model.steps);
  const written=[stage.fragments,...stage.fragments.additionalFragments].find(item=>item.semanticId==="stereo:ez:2");
  const [left,right]=stage.doubleBondUnits[0].unit.atomIds;
  assert.deepEqual(stage.fragmentTargets[reasoningFragmentId(stage.number,written)].bondIds,[[left,right]]);
  const bond=[stage.fragments,...stage.fragments.additionalFragments].find(item=>item.semanticId.endsWith(":bond"));
  assert.deepEqual(stage.fragmentTargets[reasoningFragmentId(stage.number,bond)].locants,[[left,2],[right,3]]);
});

test("FULL scope, written descriptor and visual selection identify the same bond",()=>{
  for(const [smiles,descriptor] of [["c1ccccc1/C=C/c1ccccc1","E"],["c1ccccc1/C=C\\c1ccccc1","Z"]]){
    const name=`(${descriptor})-1,2-diphenylethene`;
    const g=graph(smiles);
    const proof=reconcileSystematicName(g,name);
    assert.equal(proof?.status,"FULL",name);
    for(const language of ["es","en"]){
      const activeName=presentValidatedSystematicName(proof,language).name;
      const model=buildValidatedPriorityReasoning({derivation:proof,graph:g,language,profile,activeName});
      const step=stereo(model.steps),[item]=step.doubleBondUnits;
      const geometry=proof.components.find(c=>c.id.startsWith("geometry-"));
      assert.equal(item.scope.locant,1);
      assert.equal(item.scope.written.text,descriptor);
      assert.deepEqual(item.unit.atomIds,geometry.atomIds);
      assert.equal(activeName.slice(item.scope.written.start,item.scope.written.start+1),descriptor);
      assert.ok(model.pedagogicalDecisions.some(d=>d.id===item.decision.id));
      const fragments=[step.fragments,...step.fragments.additionalFragments];
      const written=fragments.find(f=>f.semanticId==="stereo:ez:1");
      const target=step.fragmentTargets[reasoningFragmentId(step.number,written)];
      assert.deepEqual(target.atomIds,geometry.atomIds);
      assert.deepEqual(target.bondIds,geometry.bondIds);
      assert.equal(fragments.filter(f=>f.structuralReference==="cip-priority-branch").length,
        item.unit.ends.flatMap(end=>end.ligands).filter(ligand=>ligand.atomId!==null).length);
    }
  }
});
