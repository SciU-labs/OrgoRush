import assert from 'node:assert/strict';
import test from 'node:test';
import {equivalentPedagogicalControls,consolidateSemanticControls,refineRepeatedControlExplanations} from '../app/semantic-control-deduplication.ts';
import {reasoningFragmentId} from '../app/reasoning-visual-targets.ts';
import {moleculeFromSmiles} from '../app/openchemlib-adapter.ts';
import {reconcileSystematicName,presentValidatedSystematicName} from '../app/validated-name-derivation.ts';
import {deriveStructuralComponents} from '../app/structural-derivation.ts';
import {buildValidatedPriorityReasoning} from '../app/reasoning-derivation-adapter.ts';
import {buildStructuralPriorityReasoning} from '../app/reasoning-derivation-adapter.ts';
import {TESTOSTERONE_REFERENCE_SMILES} from '../app/testosterone-stereo-structure.ts';
import {TESTOSTERONE_NAMES} from '../app/testosterone-stereo-grammar.ts';

const presentation={category:'internal-component',level:'secondary',scopeId:'ring',scopeLabel:'Ring',positionLabel:'4'};
const control={text:'4',label:'Position 4',kind:'numbering',semanticId:'ring-position-4',numberingScope:'ring',controlPresentation:presentation};
const target={stepNumber:'05',atomIds:[4],bondIds:[],locants:[[4,4]]};

test('SCD-001: equivalence requires the same decision, purpose, scope and exact target',()=>{
 assert.equal(equivalentPedagogicalControls(control,{...control},target,{...target}),true);
 for(const other of [
  {...control,semanticId:'attachment'}, {...control,kind:'substituent'},
  {...control,numberingScope:'parent'}, {...control,controlPresentation:{...presentation,scopeId:'other-ring'}},
  {...control,controlPresentation:{...presentation,category:'written-locant'}},
  {...control,explanation:'A different chemical explanation'},
 ])assert.equal(equivalentPedagogicalControls(control,other,target,target),false);
 for(const other of [{...target,atomIds:[5]},{...target,bondIds:[[4,5]]},{...target,locants:[[4,'N']]},undefined])
  assert.equal(equivalentPedagogicalControls(control,control,target,other),false);
});
test('SCD-003/004: consolidate proven aliases and retain original target and distinct explanations',()=>{
 const duplicate={...control,text:'4',start:20}, distinct={...control,semanticId:'ring-attachment',explanation:'Attachment'};
 const parts=[control,duplicate,distinct],ids=parts.map(p=>reasoningFragmentId('05',p));
 const step={number:'05',explanation:'Step',fragments:{...control,additionalFragments:[duplicate,distinct]},
  fragmentTargets:Object.fromEntries(ids.map(id=>[id,{...target,fragmentId:id}]))};
 assert.equal(consolidateSemanticControls(step).length,1);
 assert.equal(step.controlAliases[ids[1]],ids[0]);
 assert.ok(step.fragmentTargets[ids[1]]);
 assert.equal(step.fragments.additionalFragments.length,1);
 const repeated={...control,explanation:'Step'};
 const same={number:'05',explanation:'Step',fragments:repeated,fragmentTargets:{}};
 refineRepeatedControlExplanations([same]);
 assert.equal(same.fragments.explanation,undefined);
});

const fixtures=[
 ['fluoxetine','CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F','N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine'],
 ['metoprolol','COCCc1ccc(OCC(O)CNC(C)C)cc1','1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol'],
 ['amide','CC(=O)Nc1cc(O)c(C)cc1','N-(3-hydroxy-4-methylphenyl)acetamide'],
 ['naphthol','Oc1ccc2ccccc2c1','naphthalen-2-ol'],
 ['paracetamol','CC(=O)Nc1ccc(O)cc1','N-(4-hydroxyphenyl)acetamide'],
 ['aspirin','CC(=O)Oc1ccccc1C(=O)O','2-acetyloxybenzoic acid'],
 ['ibuprofen','CC(C)Cc1ccc(C(C)C(=O)O)cc1','2-[4-(2-methylpropyl)phenyl]propanoic acid'],
 ['tnt','Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]','2-methyl-1,3,5-trinitrobenzene'],
 ['equivalent','Clc1c(CC)c(Cl)c(OC)c(Cl)c1','1,3,5-trichloro-2-ethyl-4-methoxybenzene'],
 ['propanol','CC(O)C','propan-2-ol'],
 ['butanol','C[C@@H](O)CC','(2R)-butan-2-ol'],
 ['reserve1','CCCO','propan-1-ol'],
 ['reserve2','CC(C)CO','2-methylpropan-1-ol'],
 ['reserve3','Cc1cccc(C(=O)O)c1','3-methylbenzoic acid'],
 ['reserve4','CC(=O)NCC','N-ethylacetamide'],
 ['testosterone',TESTOSTERONE_REFERENCE_SMILES,TESTOSTERONE_NAMES.en],
];
for(const [id,smiles,name] of fixtures)test('SCD matrix: '+id,()=>{
 const graph=moleculeFromSmiles(smiles).molecule,derivation=reconcileSystematicName(graph,name);
 const structuralEvidence=deriveStructuralComponents(graph,name);
 if(!derivation){
  assert.ok(structuralEvidence.components.length,id);
  for(const language of ['es','en']){
   const model=buildStructuralPriorityReasoning({derivation:structuralEvidence,graph,language,profile:'blue-book-2013'});
   assert.ok(model.steps.length,id);
   assert.notEqual(model.coverage?.coverage,'complete');
  }
  return;
 }
 for(const language of ['es','en']){
  const activeName=presentValidatedSystematicName(derivation,language).name;
  const model=buildValidatedPriorityReasoning({graph,derivation,structuralEvidence,language,activeName,profile:'blue-book-2013'});
  assert.ok(model.steps.length);
  for(const s of model.steps){
   for(const p of s.fragments?[s.fragments,...s.fragments.additionalFragments??[]]:[]){
    const t=s.fragmentTargets[reasoningFragmentId(s.number,p)];
    if(!t)continue;
    assert.ok(t.atomIds.every(id=>graph.atoms.some(a=>a.id===id)));
    assert.ok(t.bondIds.every(([a,b])=>graph.bonds.some(([x,y])=>x===a&&y===b||x===b&&y===a)));
   }
   if(s.controlAliases)for(const [original,canonical] of Object.entries(s.controlAliases)){
    assert.ok(s.fragmentTargets[original]);assert.ok(s.fragmentTargets[canonical]);
   }
  }
  if(id==='fluoxetine'){
   const step=model.steps.find(s=>[s.fragments,...s.fragments?.additionalFragments??[]].some(p=>p?.controlPresentation?.category==='complete-substituent'));
   const parts=[step.fragments,...step.fragments.additionalFragments??[]];
   assert.equal(parts.filter(p=>p.controlPresentation?.category==='complete-substituent').length,3);
   assert.ok(parts.some(p=>p.controlPresentation?.level==='secondary'));
   const n=parts.find(p=>p.semanticId==='n-alkyl');
   const ring=parts.find(p=>p.semanticId?.startsWith('locant:phenoxy:'));
   assert.ok(n&&ring);
   assert.equal(equivalentPedagogicalControls(n,ring,
    step.fragmentTargets[reasoningFragmentId(step.number,n)],step.fragmentTargets[reasoningFragmentId(step.number,ring)]),false);
   const target=p=>step.fragmentTargets[reasoningFragmentId(step.number,p)];
   const nitrogen=graph.atoms.find(a=>a.element==='N').id;
   const nGroup=parts.find(p=>p.semanticId?.startsWith('structural-')&&target(p)?.atomIds.includes(nitrogen));
   const ringGroup=parts.find(p=>p.semanticId?.startsWith('graph:aromatic ring locant:'));
   const phenoxy=parts.find(p=>p.semanticId==='phenoxy');
   const ringCore=parts.find(p=>p.semanticId?.startsWith('structural-')&&p!==nGroup
    &&target(p)?.atomIds.length===target(phenoxy).atomIds.length);
   assert.ok(nGroup&&ringGroup&&phenoxy&&ringCore);
   for(const [a,b] of [[n,nGroup],[ring,ringGroup],[phenoxy,ringCore]])
    assert.equal(equivalentPedagogicalControls(a,b,target(a),target(b)),false);
   assert.match(step.explanation,language==='es'?/nitrógeno de la estructura principal/:/parent nitrogen/);
   assert.match(step.explanation,/C3/);
   assert.doesNotMatch(step.explanation,/C1 interno|internal C1/);
  }
 }
});
