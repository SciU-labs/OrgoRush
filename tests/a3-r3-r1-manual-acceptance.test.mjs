import assert from 'node:assert/strict';
import test from 'node:test';
import {moleculeFromSmiles} from '../app/openchemlib-adapter.ts';
import {reconcileSystematicName,presentValidatedSystematicName} from '../app/validated-name-derivation.ts';
import {buildValidatedPriorityReasoning} from '../app/reasoning-derivation-adapter.ts';
import {reasoningFragmentId} from '../app/reasoning-visual-targets.ts';
import {loadExerciseChemistry} from './helpers/exercise-chemistry.mjs';
import {deriveStructuralComponents} from '../app/structural-derivation.ts';

const fixtures=[
 ['amide','CC(=O)Nc1cc(O)c(C)cc1','N-(3-hydroxy-4-methylphenyl)acetamide'],
 ['naphthol','Oc1ccc2ccccc2c1','naphthalen-2-ol'],
 ['fluoxetine','CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F','N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine'],
 ['aspirin','CC(=O)Oc1ccccc1C(=O)O','2-acetyloxybenzoic acid'],
 ['metoprolol','COCCc1ccc(OCC(O)CNC(C)C)cc1','1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol'],
 ['ibuprofen','CC(C)Cc1ccc(C(C)C(=O)O)cc1','2-[4-(2-methylpropyl)phenyl]propanoic acid'],
 ['tnt','Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]','2-methyl-1,3,5-trinitrobenzene'],
 ['chlorinated','Clc1c(CC)c(Cl)c(OC)c(Cl)c1','1,3,5-trichloro-2-ethyl-4-methoxybenzene'],
 ['propanol','CC(O)C','propan-2-ol'],
 ['butanol','C[C@@H](O)CC','(2R)-butan-2-ol'],
 ['reserve-amide','CC(=O)Nc1ccc(O)cc1','N-(4-hydroxyphenyl)acetamide'],
 ['reserve-amine','CNCCc1ccccc1','N-methyl-2-phenylethan-1-amine'],
 ['reserve-fused','Oc1cccc2ccccc12','naphthalen-1-ol'],
 ['reserve-nested','NCC(OC)CCc1ccccc1','2-methoxy-4-phenylbutan-1-amine'],
];
function model(id,language='es',profile='blue-book-2013'){
 const [,smiles,name]=fixtures.find(f=>f[0]===id);
 const graph=moleculeFromSmiles(smiles).molecule,proof=reconcileSystematicName(graph,name);
 assert.equal(proof?.status,'FULL',id);
 const activeName=presentValidatedSystematicName(proof,language).name;
 return {graph,proof,activeName,...buildValidatedPriorityReasoning({graph,derivation:proof,language,profile,activeName})};
}
const parts=s=>s.fragments?[s.fragments,...s.fragments.additionalFragments??[]]:[];
const numbering=m=>m.steps.find(s=>s.semanticRole==='numbering');

test('MAC-001: N and aromatic locants have independent exact targets and full nested names',()=>{
 for(const language of ['es','en'])for(const profile of ['blue-book-2013','iupac-1979-legacy']){
  const m=model('amide',language,profile),s=numbering(m),controls=parts(s);
  const n=controls.find(p=>p.controlPresentation?.scopeId==='functional-nitrogen');
  assert.ok(n);assert.equal(m.graph.atoms.find(a=>a.id===n.atomIds[0]).element,'N');
  const ring=controls.filter(p=>p.controlPresentation?.scopeId==='aryl'&&p.kind==='numbering');
  assert.deepEqual(ring.filter(p=>p.controlPresentation.level==='primary').map(p=>p.text),['3','4']);
  for(const p of [n,...ring]){
   const t=s.fragmentTargets[reasoningFragmentId(s.number,p)];assert.deepEqual(t.atomIds,p.atomIds);
   assert.ok(t.atomIds.every(id=>m.graph.atoms.some(a=>a.id===id)));
  }
  assert.match(s.explanation,language==='es'?/3-hidroxi-4-metilfenil/:/3-hydroxy-4-methylphenyl/);
  assert.match(s.explanation,/C3/);assert.match(s.explanation,/C4/);
  assert.ok(controls.some(p=>p.text==='1'&&p.controlPresentation?.scopeId==='aryl'&&p.controlPresentation.level!=='primary'));
 }
});
test('MAC-002: shared ring explanation is presented once, individual fusion targets remain',()=>{
 const m=model('naphthol'),s=m.steps.find(s=>s.decisionIds?.includes('naphthalene.ring-system'));
 const controls=parts(s);assert.equal(controls.filter(p=>p.explanation===s.explanation).length,0);
 assert.equal(controls.filter(p=>p.explanation).length,0);
 assert.equal(controls.filter(p=>p.controlPresentation?.level==='secondary').length,4);
 for(const p of controls){const t=s.fragmentTargets[reasoningFragmentId(s.number,p)];assert.ok(t);assert.deepEqual(t.atomIds,p.atomIds);}
});
test('MAC-003: complete parent substituents precede internal targets',()=>{
 const m=model('fluoxetine'),s=m.steps.find(s=>parts(s).some(p=>p.controlPresentation?.category==='complete-substituent'));
 const c=parts(s);assert.equal(c.filter(p=>p.controlPresentation?.category==='complete-substituent').length,3);
 const inner=c.find(p=>p.controlPresentation?.category==='internal-component');assert.ok(inner);
 assert.ok(s.fragmentTargets[reasoningFragmentId(s.number,inner)]);
 for(const language of ['es','en']){
  const coverage=model('fluoxetine',language).coverage;
  assert.equal(coverage.coverage,'complete');
  assert.equal(coverage.componentCoverage.find(c=>c.componentId==='name.scopes')?.status,'explained');
 }
});
test('MAC-003: graph-backed supplementary controls stay available under their verified scope',()=>{
 const [,smiles,name]=fixtures.find(f=>f[0]==='fluoxetine');
 const graph=moleculeFromSmiles(smiles).molecule,proof=reconcileSystematicName(graph,name);
 const structuralEvidence=deriveStructuralComponents(graph,name);
 for(const language of ['es','en']){
  const m=buildValidatedPriorityReasoning({graph,derivation:proof,structuralEvidence,language,profile:'blue-book-2013',
   activeName:presentValidatedSystematicName(proof,language).name});
  const s=m.steps.find(s=>parts(s).some(p=>p.controlPresentation?.category==='complete-substituent'));
  const p=parts(s),extra=p.filter(c=>/^(graph:|structural-)/.test(c.semanticId??''));
  assert.ok(extra.length>0);assert.ok(extra.every(c=>c.controlPresentation?.level==='secondary'));
  assert.equal(p.filter(c=>c.controlPresentation?.category==='complete-substituent').length,3);
  for(const c of extra)assert.ok(s.fragmentTargets[reasoningFragmentId(s.number,c)]);
 }
});
test('MAC-004 and MAC-006: localized group descriptions and scoped assembly',()=>{
 const es=model('aspirin'),text=es.steps.map(s=>s.explanation+' '+(s.advancedExplanation??'')).join(' ');
 assert.doesNotMatch(text,/acetyloxy|función amine|Table 5\.1/);
 assert.match(text,/acetiloxi/);assert.match(text,/mediante un átomo de oxígeno/);
 const f=model('fluoxetine');assert.doesNotMatch(f.steps.map(s=>s.explanation+' '+s.advancedExplanation).join(' '),/función amine/);
});
test('MAC-005: visual position order preserves written name and independent targets',()=>{
 for(const id of ['tnt','chlorinated'])for(const language of ['es','en']){
  const m=model(id,language),s=numbering(m),p=parts(s).filter(p=>p.kind==='numbering'&&p.controlPresentation?.scopeId==='parent'&&/^\d+$/.test(p.text));
  assert.ok(p.length>=4);assert.deepEqual(p.map(x=>+x.text),p.map(x=>+x.text).sort((a,b)=>a-b));
  assert.equal(m.activeName,presentValidatedSystematicName(m.proof,language).name);
 }
});
test('acceptance matrix retains graph-valid targets and simple/stereo behavior',()=>{
 for(const [id] of fixtures)for(const language of ['es','en']){
  if(id==='propanol'||id==='butanol')continue;
  const m=model(id,language);
  for(const s of m.steps)for(const t of Object.values(s.fragmentTargets)){
   assert.ok(t.atomIds.every(id=>m.graph.atoms.some(a=>a.id===id)),id);
   assert.ok(t.bondIds.every(([a,b])=>m.graph.bonds.some(([x,y])=>x===a&&y===b||x===b&&y===a)),id);
  }
 }
});
test('simple alcohol and specified stereo retain the existing naming pipeline',async()=>{
 const chemistry=await loadExerciseChemistry();
 try{
  for(const [id,smiles] of fixtures.filter(f=>['propanol','butanol'].includes(f[0]))){
   const graph=moleculeFromSmiles(smiles).molecule,analysis=chemistry.engine.analyzeMolecule(graph,[],'blue-book-2013');
   const steps=chemistry.engine.buildIupacReasoningSteps(graph,analysis);
   assert.ok(steps.length,id);
   if(id==='propanol')assert.equal(steps.length,3);
   else assert.ok(steps.some(s=>s.title?.toLowerCase().includes('stereo')||s.stereoDescriptors?.length));
  }
 }finally{await chemistry.close();}
});
