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

test('stage renumbering preserves the exact atom, bond and locant targets', async()=>{
 const {orderCompositionStages}=await import('../app/reasoning-derivation-adapter.ts');
 const originalId=JSON.stringify(['01','substituent',0,'branch','branch']);
 const target={stepNumber:'01',fragmentId:originalId,atomIds:[2,4],bondIds:[[2,4]],locants:[[2,3]]};
 const steps=[{number:'01',title:'branch',explanation:'branch',componentIds:['branch'],source:'FULL',decisionIds:['branch'],
   target:{...target,fragmentId:undefined},fragmentTargets:{[originalId]:target}},
  {number:'02',title:'inner',explanation:'inner',componentIds:['inner'],source:'FULL',decisionIds:['inner'],fragmentTargets:{}}];
 const model={name:'fixture',steps,pedagogicalDecisions:[{id:'branch',dependsOn:['inner']},{id:'inner',dependsOn:[]}]};
 const ordered=orderCompositionStages(model);
 assert.deepEqual(ordered.steps.map(s=>s.title),['inner','branch']);
 const branch=ordered.steps[1],newId=JSON.stringify(['02','substituent',0,'branch','branch']);
 assert.deepEqual(branch.fragmentTargets[newId],{...target,stepNumber:'02',fragmentId:newId});
 assert.deepEqual(branch.target,{...target,stepNumber:'02',fragmentId:undefined});
 assert.ok(!branch.fragmentTargets[originalId]);
});

test('reconciled decision dependencies order stages without exposing those decisions as composition output', async()=>{
 const {orderCompositionStages}=await import('../app/reasoning-derivation-adapter.ts');
 const stage=(number,id)=>({number,title:id,explanation:id,fragmentTargets:{},componentIds:[],source:'FULL',decisionIds:[id]});
 const model={name:'fixture',steps:[stage('01','suffix'),stage('02','parent')],orderingDecisions:[{id:'suffix',dependsOn:['parent']},{id:'parent',dependsOn:[]}],pedagogicalDecisions:[]};
 assert.deepEqual(orderCompositionStages(model).steps.map(step=>step.title),['parent','suffix']);
});

test('verified localized active names supply the same graph regions without English fragments in Spanish', async()=>{
 const {presentValidatedSystematicName}=await import('../app/validated-name-derivation.ts');
 const graph=moleculeFromSmiles('CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F').molecule;
 const source=reconcileSystematicName(graph,'N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine');
 const activeName=presentValidatedSystematicName(source,'es').name;
 const model=buildValidatedPriorityReasoning({graph,derivation:source,activeName,language:'es',profile:'blue-book-2013'});
 assert.ok(model.steps.length);
 assert.doesNotMatch(model.steps.map(s=>s.explanation).join(' '),/trifluoromethyl|phenoxy|phenyl|N-methyl|1 carbonos|La estructura identifica el grupo completo/);
 const explanations=model.steps.map(s=>s.explanation).join(' ');
 assert.match(explanations,/trifluorometil/);
 assert.match(explanations,/tres átomos de flúor/);
 assert.match(explanations,/nitrógeno de la amina/);
 assert.doesNotMatch(explanations,/El sustituyente «N-metil» es un grupo de 1 carbono/);
 assert.ok(model.steps.some(s=>s.advancedExplanation?.includes('P-29')));
 for(const step of model.steps) {assert.ok((step.target?.atomIds??[]).every(id=>graph.atoms.some(a=>a.id===id)));}
});

test('independent nested branches do not form a presentation cycle', async()=>{
 const {presentValidatedSystematicName}=await import('../app/validated-name-derivation.ts');
 for(const [smiles,name] of [['COCCc1ccc(OCC(O)CNC(C)C)cc1','1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol'],
  ['CCNCC(O)c1ccc(O)c(O)c1','4-[2-(ethylamino)-1-hydroxyethyl]benzene-1,2-diol']]) {
  const graph=moleculeFromSmiles(smiles).molecule,derivation=reconcileSystematicName(graph,name);assert.equal(derivation?.status,'FULL',name);
  for(const language of ['en','es']) {
   const activeName=presentValidatedSystematicName(derivation,language).name;
   const model=buildValidatedPriorityReasoning({graph,derivation,activeName,language,profile:'blue-book-2013'});
   assert.equal(model.orderingLimitation,undefined,`${name}/${language}`);
   assert.ok(model.steps.length>0);
   for(const step of model.steps) for(const [key,target] of Object.entries(step.fragmentTargets)) {
    assert.equal(JSON.parse(key)[0],step.number);assert.equal(target.stepNumber,step.number);
    assert.ok(target.atomIds.every(id=>graph.atoms.some(a=>a.id===id)));
    assert.ok(target.bondIds.every(([a,b])=>graph.bonds.some(([x,y])=>x===a&&y===b||x===b&&y===a)));
   }
  }
 }
});
