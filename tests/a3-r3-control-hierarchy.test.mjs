import assert from 'node:assert/strict';
import test from 'node:test';
import {moleculeFromSmiles} from '../app/openchemlib-adapter.ts';
import {reconcileSystematicName,presentValidatedSystematicName} from '../app/validated-name-derivation.ts';
import {buildValidatedPriorityReasoning} from '../app/reasoning-derivation-adapter.ts';
import {reasoningFragmentId} from '../app/reasoning-visual-targets.ts';
import {classifyPedagogicalControl,equivalentRootedControlRegions} from '../app/pedagogical-control-hierarchy.ts';

test('independent numbering scopes retain every mapped target and distinct repeated locants in both languages',()=>{
 const graph=moleculeFromSmiles('CC(C)Cc1ccc(C(C)C(=O)O)cc1').molecule;
 const proof=reconcileSystematicName(graph,'2-[4-(2-methylpropyl)phenyl]propanoic acid');
 assert.equal(proof.status,'FULL');
 for(const language of ['es','en']){
  const model=buildValidatedPriorityReasoning({graph,derivation:proof,language,profile:'blue-book-2013',activeName:presentValidatedSystematicName(proof,language).name});
  const step=model.steps.find(s=>s.semanticRole==='numbering');assert.ok(step);
  const controls=[step.fragments,...step.fragments.additionalFragments];
  const scoped=controls.filter(c=>c.controlPresentation);assert.equal(scoped.length,8);
  assert.equal(new Set(scoped.map(c=>c.controlPresentation.scopeId)).size,3);
  assert.equal(scoped.filter(c=>c.controlPresentation.level==='primary').length,3);
  const repeated=scoped.filter(c=>c.text==='2');assert.equal(repeated.length,2);
  assert.notEqual(repeated[0].controlPresentation.scopeId,repeated[1].controlPresentation.scopeId);
  assert.notDeepEqual(repeated[0].atomIds,repeated[1].atomIds);
  for(const control of scoped){const target=step.fragmentTargets[reasoningFragmentId(step.number,control)];assert.ok(target);assert.deepEqual(target.atomIds,control.atomIds);
   assert.ok(target.bondIds.every(([a,b])=>graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)));}
 }
});
test('unclassified evidence remains primary and heteroatom locants are not rewritten',()=>{
 for(const [kind,category] of [['stereo','stereochemical-evidence'],['function','functional-group'],['numbering','numbering-evidence']]){
  const c={kind,text:'N',label:'N',semanticId:'example',atomIds:[1]};
  assert.deepEqual(classifyPedagogicalControl(c),{category,level:'primary'});assert.equal(c.text,'N');
 }
});
test('identical labels cannot make different rooted graph regions equivalent',()=>{
 const atom=(id,element)=>({id,element,x:0,y:0});
 const graph={atoms:[atom(1,'C'),atom(2,'C'),atom(3,'O'),atom(4,'N')],bonds:[[1,2,1],[1,3,1],[2,4,1]]};
 assert.equal(equivalentRootedControlRegions(graph,[[3],[4]],[1,2]),false);
 const equivalent={...graph,atoms:graph.atoms.map(atom=>atom.id===4?{...atom,element:'O'}:atom)};
 assert.equal(equivalentRootedControlRegions(equivalent,[[3],[4]],[1,2]),true);
 const stereoBoundary={...equivalent,bonds:[[1,2,1],[1,3,1,true],[2,4,1]]};
 assert.equal(equivalentRootedControlRegions(stereoBoundary,[[3],[4]],[1,2]),false);
});
test('heteroatom locants retain their nitrogen target and primary classification',()=>{
 const graph=moleculeFromSmiles('CCN(CC)CC(=O)Nc1c(C)cccc1C').molecule;
 const proof=reconcileSystematicName(graph,'2-(diethylamino)-N-(2,6-dimethylphenyl)acetamide');assert.equal(proof.status,'FULL');
 for(const language of ['es','en']){
  const model=buildValidatedPriorityReasoning({graph,derivation:proof,language,profile:'blue-book-2013',activeName:presentValidatedSystematicName(proof,language).name});
  const step=model.steps.find(s=>[s.fragments,...s.fragments?.additionalFragments??[]].some(f=>f?.semanticId?.startsWith('amide-n-locant:')));
  const fragment=[step.fragments,...step.fragments.additionalFragments].find(f=>f.semanticId?.startsWith('amide-n-locant:'));
  assert.equal(fragment.text,'N');assert.equal(classifyPedagogicalControl(fragment).level,'primary');
  const target=step.fragmentTargets[reasoningFragmentId(step.number,fragment)];assert.equal(target.atomIds.length,1);assert.equal(graph.atoms.find(a=>a.id===target.atomIds[0]).element,'N');
 }
});
test('verified equivalent occurrences keep individual targets behind their collective control',()=>{
 const graph=moleculeFromSmiles('Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]').molecule;
 const proof=reconcileSystematicName(graph,'2-methyl-1,3,5-trinitrobenzene');assert.equal(proof.status,'FULL');
 for(const language of ['es','en']){
  const model=buildValidatedPriorityReasoning({graph,derivation:proof,language,profile:'blue-book-2013',activeName:presentValidatedSystematicName(proof,language).name});
  const step=model.steps.find(s=>s.decisionIds?.some(id=>id.startsWith('component-multiplier.')));assert.ok(step);
  const fragments=[step.fragments,...step.fragments.additionalFragments],collective=fragments.filter(c=>c.controlPresentation?.category==='multiplicity'),individual=fragments.filter(c=>c.controlPresentation?.category==='equivalent-occurrence');
  assert.equal(collective.length,1);assert.equal(individual.length,3);
  const union=new Set(individual.flatMap(c=>c.atomIds));assert.deepEqual([...union].sort((a,b)=>a-b),[...collective[0].atomIds].sort((a,b)=>a-b));
  for(const c of [...collective,...individual])assert.ok(step.fragmentTargets[reasoningFragmentId(step.number,c)]);
 }
});

// Hold-outs selected after the hierarchy was implemented: N-locant, nested
// substituent, multiple halogens, and conventional fused-ring numbering.
for(const [name,smiles] of [
 ['N-(3-hydroxy-4-methylphenyl)acetamide','CC(=O)Nc1cc(O)c(C)cc1'],
 ['2-methoxy-4-phenylbutan-1-amine','NCC(OC)CCc1ccccc1'],
 ['1,3,5-trichloro-2-ethyl-4-methoxybenzene','Clc1c(CC)c(Cl)c(OC)c(Cl)c1'],
 ['naphthalen-2-ol','Oc1ccc2ccccc2c1'],
])test(`hold-out retains mapped decisions and targets: ${name}`,()=>{
 const graph=moleculeFromSmiles(smiles).molecule,proof=reconcileSystematicName(graph,name);assert.equal(proof.status,'FULL');
 for(const language of ['es','en']){
  const model=buildValidatedPriorityReasoning({graph,derivation:proof,language,profile:'blue-book-2013',activeName:presentValidatedSystematicName(proof,language).name});
  assert.ok(model.steps.length);assert.equal(model.orderingLimitation,undefined);
  for(const step of model.steps)for(const target of Object.values(step.fragmentTargets)){
   assert.ok(target.atomIds.every(id=>graph.atoms.some(atom=>atom.id===id)));
   assert.ok(target.bondIds.every(([a,b])=>graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)));
  }
 }
});
