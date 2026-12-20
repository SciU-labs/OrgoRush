import test from 'node:test'; import assert from 'node:assert/strict';
import {moleculeFromSmiles} from '../app/openchemlib-adapter.ts';
import {reconcileSystematicName} from '../app/validated-name-derivation.ts';
import {buildValidatedPriorityReasoning} from '../app/reasoning-derivation-adapter.ts';
import {reasoningFragmentId} from '../app/reasoning-visual-targets.ts';
for(const [smiles,name] of [['CC(=O)Nc1ccc(O)cc1','N-(4-hydroxyphenyl)acetamide'],['CC(C)Cc1ccc(cc1)C(C)C(=O)O','2-[4-(2-methylpropyl)phenyl]propanoic acid']]) test(`${name}: nested composition precedes its enclosing branch and targets remain exact`,()=>{
 const graph=moleculeFromSmiles(smiles).molecule;const derivation=reconcileSystematicName(graph,name);assert.equal(derivation?.status,'FULL');
 for(const language of ['en','es']) {const model=buildValidatedPriorityReasoning({graph,derivation,language,profile:'blue-book-2013'});
  const positions=new Map(model.steps.flatMap((s,i)=>(s.decisionIds??[]).map(id=>[id,i])));
  assert.ok(positions.get('substituent-composition:aryl-prefix')<=positions.get('substituent-composition:aryl'));
  if(positions.has('name.complete-assembly')) {
   assert.ok(positions.get('substituent-composition:aryl')<positions.get('name.complete-assembly'));
   assert.equal(model.steps.at(-1).decisionIds.includes('name.complete-assembly'),true);
  }
  for(const [i,step] of model.steps.entries()){assert.equal(Number(step.number),i+1);if(step.target)assert.equal(step.target.stepNumber,step.number);
   for(const [key,target] of Object.entries(step.fragmentTargets)){assert.equal(target.stepNumber,step.number);assert.equal(target.fragmentId,key);assert.equal(JSON.parse(key)[0],step.number);
    assert.ok(target.atomIds.every(id=>graph.atoms.some(a=>a.id===id)));assert.ok(target.bondIds.every(([a,b])=>graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)));}
   for(const fragment of [step.fragments,...step.fragments?.additionalFragments??[]].filter(Boolean)) {const id=reasoningFragmentId(step.number,fragment);if(step.fragmentTargets[id])assert.equal(step.fragmentTargets[id].fragmentId,id);}
  }
 }
});

test('cycles and unremappable visual identifiers are reported without silently changing selections', async()=>{
 const {orderCompositionStages}=await import('../app/reasoning-derivation-adapter.ts');
 const stage=(number,id,fragmentTargets={})=>({number,title:id,explanation:id,fragmentTargets,componentIds:[],source:'FULL',decisionIds:[id]});
 const decision=(id,dependsOn)=>({id,dependsOn});
 const duplicate={name:'fixture',steps:[stage('1','a'),stage('2','a'),stage('3','b')],pedagogicalDecisions:[decision('a',[]),decision('b',['a'])]};
 const ambiguous=orderCompositionStages(duplicate);assert.equal(ambiguous.orderingLimitation,'ambiguous-stage-dependencies');assert.deepEqual(ambiguous.steps,[]);
 const cycle={name:'fixture',steps:[stage('1','a'),stage('2','b')],pedagogicalDecisions:[decision('a',['b']),decision('b',['a'])]};
 const rejected=orderCompositionStages(cycle);assert.equal(rejected.orderingLimitation,'cyclic-stage-dependencies');assert.deepEqual(rejected.steps,[]);
 const targets={bad:{stepNumber:'1',fragmentId:'bad',atomIds:[1],bondIds:[],locants:[]}};
 const broken={name:'fixture',steps:[stage('1','b',targets),stage('2','a')],pedagogicalDecisions:[decision('a',[]),decision('b',['a'])]};
 const unremapped=orderCompositionStages(broken);assert.equal(unremapped.orderingLimitation,'unremappable-visual-targets');assert.deepEqual(unremapped.steps,[]);
});
