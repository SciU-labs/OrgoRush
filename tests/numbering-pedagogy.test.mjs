import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {moleculeFromSmiles} from '../app/openchemlib-adapter.ts';
import {numberingDecision,numberingDecisionRationale,numberingDecisionSummary,structuralLocantAssignmentDecision} from '../app/numbering-pedagogy.ts';
import {deriveStructuralComponents} from '../app/structural-derivation.ts';
import {buildStructuralPriorityReasoning} from '../app/reasoning-derivation-adapter.ts';
import {loadExerciseChemistry} from './helpers/exercise-chemistry.mjs';
let chemistry;
before(async()=>{chemistry=await loadExerciseChemistry()});
after(async()=>{await chemistry?.close()});
for(const smiles of ['CCCO','CC(C)CCO','CC=CCO','CC(O)C']) test('real numbering comparison '+smiles,()=>{
  const result=moleculeFromSmiles(smiles);assert.ok(result.ok);const graph=result.molecule;
  const analysis=chemistry.engine.analyzeMolecule(graph,[],'blue-book-2013');
  const steps=chemistry.engine.buildIupacReasoningSteps(graph,analysis);
  const comparison=steps.find(s=>s.numberingComparison)?.numberingComparison;assert.ok(comparison);
  const locantAtoms=analysis.mainChain.flatMap(id=>{const n=analysis.numberedAtoms.get(id);return comparison.selectedLocants.includes(n)?[[id,n]]:[]});
  const evidence={scope:'parent',criterion:comparison.criterion,selectedLocants:comparison.selectedLocants,
    alternativeLocants:comparison.reverseLocants,comparison:comparison.comparison,locantAtoms,scopeAtomIds:analysis.mainChain,
    numberingMap:analysis.mainChain.map(id=>[id,analysis.numberedAtoms.get(id)])};
  const decision=numberingDecision({graph,evidence,profile:'blue-book-2013'});assert.ok(decision);
  assert.match(decision.rule,/P-14\.3\.5/);assert.ok(decision.why.es&&decision.why.en);
  assert.deepEqual(decision.atomIds,locantAtoms.map(([id])=>id));
  assert.equal(numberingDecision({graph,evidence,profile:'iupac-1979-legacy'}),undefined);
  assert.equal(numberingDecision({graph,evidence:{...evidence,locantAtoms:[[-1,1]]},profile:'blue-book-2013'}),undefined);
  const wrong=evidence.locantAtoms.map(([id,n])=>[id,n+1]);
  assert.equal(numberingDecision({graph,evidence:{...evidence,locantAtoms:wrong},profile:'blue-book-2013'}),undefined);
});
test('real analysis carries a tied diol criterion into the decisive multiple-bond comparison',()=>{
 const smiles='C=CC(O)CC(O)CC',graph=moleculeFromSmiles(smiles).molecule;
 const analysis=chemistry.engine.analyzeMolecule(graph,[],'blue-book-2013');
 const source=chemistry.engine.buildIupacReasoningSteps(graph,analysis).find(s=>s.numberingComparison);
 assert.equal(source.numberingComparison.comparison,0,'the principal-group criterion is tied');
 const selected=[...analysis.doubleBondLocants,...analysis.tripleBondLocants].sort((a,b)=>a-b);
 const alternative=selected.map(n=>analysis.mainChain.length-n).sort((a,b)=>a-b);
 const locantAtoms=selected.map(locant=>[...analysis.numberedAtoms].find(([,n])=>n===locant)).filter(Boolean);
 const locantBonds=selected.map(locant=>{
   const a=[...analysis.numberedAtoms].find(([,n])=>n===locant)?.[0];
   const b=[...analysis.numberedAtoms].find(([,n])=>n===locant+1)?.[0];
   const bond=graph.bonds.find(([x,y,order])=>(x===a&&y===b||x===b&&y===a)&&(order??1)>1);
   return bond&&[bond[0],bond[1],locant];
 }).filter(Boolean);
 const evidence={scope:'parent',criterion:'multiple-bonds',selectedLocants:selected,alternativeLocants:alternative,
   comparison:-1,locantAtoms,locantBonds,scopeAtomIds:analysis.mainChain,
   numberingMap:analysis.mainChain.map(id=>[id,analysis.numberedAtoms.get(id)])};
 const decision=numberingDecision({graph,evidence,profile:'blue-book-2013'});
 assert.ok(decision);assert.equal(decision.result,'criterion-decisive');assert.deepEqual(decision.locants,selected);
 assert.equal(numberingDecision({graph,evidence,profile:'iupac-1979-legacy'}),undefined);
});
test('substituent comparison requires the actual mapped attachment bond',()=>{
 const graph=moleculeFromSmiles('CC(C)CC').molecule,analysis=chemistry.engine.analyzeMolecule(graph,[],'blue-book-2013');
 const selected=analysis.substituents.map(item=>item.locant).sort((a,b)=>a-b);
 const alternative=selected.map(n=>analysis.mainChain.length+1-n).sort((a,b)=>a-b);
 const numberingMap=analysis.mainChain.map(id=>[id,analysis.numberedAtoms.get(id)]);
 const locantAtoms=selected.map(locant=>numberingMap.find(([,n])=>n===locant));
 const attachmentBonds=analysis.substituents.map(item=>{
   const parent=numberingMap.find(([,n])=>n===item.locant)?.[0],members=new Set(item.atomIds);
   const bond=graph.bonds.find(([a,b])=>a===parent&&members.has(b)||b===parent&&members.has(a));
   return bond&&[bond[0],bond[1],item.locant];
 }).filter(Boolean);
 const evidence={scope:'parent',criterion:'substituent-groups',selectedLocants:selected,alternativeLocants:alternative,
   comparison:-1,locantAtoms,attachmentBonds,scopeAtomIds:analysis.mainChain,numberingMap};
 const decision=numberingDecision({graph,evidence,profile:'blue-book-2013'});assert.ok(decision);
 assert.equal(decision.result,'criterion-decisive');assert.equal(decision.bondIds.length,1);
 assert.equal(numberingDecision({graph,evidence:{...evidence,attachmentBonds:[]},profile:'blue-book-2013'}),undefined,'no comparison without mapped attachment edge');
});
test('PARTIAL structural ring locants consume the common assignment decision without validating the name',()=>{
 const graph=moleculeFromSmiles('CCCCOc1c(C)cc(Br)cc1').molecule;
 const derivation=deriveStructuralComponents(graph,'unverified external label');
 const model=buildStructuralPriorityReasoning({derivation,graph,language:'en',profile:'blue-book-2013'});
 const step=model.steps.find(item=>item.decisionIds?.some(id=>id.startsWith('numbering.structural.assignment.')));
 assert.ok(step,'structural route presents mapped aromatic positions');
 assert.ok(step.target?.atomIds.length);assert.match(step.advancedExplanation,/P-14\.3\.1/);
 assert.equal(derivation.status,'PARTIAL','numbering pedagogy does not promote structural evidence to FULL');
 const source=derivation.components.find(item=>item.numbering?.length);assert.ok(source);
 assert.equal(structuralLocantAssignmentDecision({source:{...source,numbering:[[999,1]]},graph,profile:'blue-book-2013'}),undefined,
   'unknown atom-to-locant mapping is rejected');
 assert.equal(structuralLocantAssignmentDecision({source,graph,profile:'iupac-1979-legacy'}),undefined,
   '2013 locant reference is not attributed to the 1979 profile');
});
import {reconcileSystematicName} from '../app/validated-name-derivation.ts';
import {buildValidatedPriorityReasoning} from '../app/reasoning-derivation-adapter.ts';
import {mappedLocantDecision,mappedParentLocants} from '../app/numbering-pedagogy.ts';
import {nestedAromaticAttachmentDecisions} from '../app/numbered-attachment-decisions.ts';
import {purineCases} from './fixtures/purine-derivation.mjs';
import {buildTestosteroneMoleculeFromName,TESTOSTERONE_NAMES} from '../app/testosterone-stereo-grammar.ts';

test('verified specialized numbering consumes the common fixed-numbering decision',()=>{
 const caffeine=purineCases.find(c=>c.common==='caffeine');
 const cases=[[moleculeFromSmiles(caffeine.smiles).molecule,caffeine.name],
   [buildTestosteroneMoleculeFromName(TESTOSTERONE_NAMES.en).molecule,TESTOSTERONE_NAMES.en]];
 for(const [graph,name] of cases){const derivation=reconcileSystematicName(graph,name);assert.ok(derivation);
   const result=buildValidatedPriorityReasoning({graph,derivation,language:'en',profile:'blue-book-2013'});
   assert.ok(result.steps.some(s=>s.decisionIds?.some(id=>id.startsWith('numbering.fixed.'))),name);
   assert.ok(result.steps.some(s=>s.advancedExplanation?.includes('P-14.4(a)')),name);
   const legacy=buildValidatedPriorityReasoning({graph,derivation,language:'en',profile:'iupac-1979-legacy'});
   assert.ok(!legacy.steps.some(s=>s.decisionIds?.some(id=>id.startsWith('numbering.fixed.'))),name);
 }
});

test('FULL parent and nested locants consume mapped decisions without inventing an orientation',()=>{
 const cases=[['Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]','2-methyl-1,3,5-trinitrobenzene','numbering.mapped.parent'],
 ['CC(=O)Nc1ccc(O)cc1','N-(4-hydroxyphenyl)acetamide','numbering.mapped.branch.'],
 ['CC(C)Cc1ccc(cc1)C(C)C(=O)O','2-[4-(2-methylpropyl)phenyl]propanoic acid','numbering.mapped.branch.']];
 for(const [smiles,name,expected] of cases){const graph=moleculeFromSmiles(smiles).molecule,derivation=reconcileSystematicName(graph,name);assert.ok(derivation,name);
  const model=buildValidatedPriorityReasoning({graph,derivation,language:'en',profile:'blue-book-2013'});
  const step=model.steps.find(s=>s.decisionIds?.some(id=>id.startsWith(expected)));assert.ok(step,name);
  assert.ok(step.explanation.length);assert.ok(step.target?.atomIds.length);assert.ok(Object.keys(step.fragmentTargets).length);
  if(expected==='numbering.mapped.parent'){
   assert.ok(model.coverage?.availableDecisions.includes('numbering.mapped.parent'),'common decision is registered in the inventory');
   assert.ok(model.coverage?.explainedDecisions.includes('numbering.mapped.parent'),'common decision is linked to its presented step');
   assert.ok(model.steps.some(s=>s.decisionIds?.includes('numbering.mapped.parent')),'the registered common decision is referenced by its step');
   assert.match(step.advancedExplanation??'',/P-14\.3\.1/,'the registered rule is visible in the rationale');
  }
  const legacy=buildValidatedPriorityReasoning({graph,derivation,language:'en',profile:'iupac-1979-legacy'});
  assert.ok(!legacy.steps.some(s=>s.decisionIds?.some(id=>id.startsWith(expected))),name);
 }
});

test('mapped decisions reject inconsistent scopes and retain their inventory bindings',()=>{
 const graph=moleculeFromSmiles('CC(=O)Nc1ccc(O)cc1').molecule;
 const derivation=reconcileSystematicName(graph,'N-(4-hydroxyphenyl)acetamide');assert.ok(derivation);
 const {componentId,decision:source}=nestedAromaticAttachmentDecisions(graph,derivation)[0];
 const child=derivation.components.find(c=>c.id===componentId),owner=derivation.components.find(c=>c.id===child.parentId);
 const map=owner.numbering,scope=owner.atomIds;
 const bindings=[{id:'test.locants',start:5,end:6,aspect:'locants',numberingScope:'aryl',text:'4',locants:[4],atomIds:[8],bondIds:[[8,9]]}];
 const bound={...source,componentBindings:bindings};
 const mapped=mappedLocantDecision({source:bound,graph,numberingMap:map,scopeAtomIds:scope,profile:'blue-book-2013'});
 assert.ok(mapped);assert.deepEqual(mapped.componentBindings,bindings);
 assert.equal(mappedLocantDecision({source:bound,graph,numberingMap:[[8,4],[8,1]],scopeAtomIds:scope,profile:'blue-book-2013'}),undefined,'duplicate map atom rejected');
 assert.equal(mappedLocantDecision({source:bound,graph,numberingMap:map,scopeAtomIds:[...scope,999],profile:'blue-book-2013'}),undefined,'unknown scope atom rejected');
 assert.equal(mappedLocantDecision({source:bound,graph,numberingMap:map,scopeAtomIds:scope,profile:'iupac-1979-legacy'}),undefined,'2013 rule not transferred to legacy profile');
 assert.equal(mappedLocantDecision({source:{...bound,locants:[3]},graph,numberingMap:map,scopeAtomIds:scope,profile:'blue-book-2013'}),undefined,'unmapped locant rejected');
 assert.equal(mappedLocantDecision({source:{...bound,bondIds:[[8,999]]},graph,numberingMap:map,scopeAtomIds:scope,profile:'blue-book-2013'}),undefined,'unsupported attachment edge rejected');
 assert.equal(mappedLocantDecision({source:{...bound,verification:'unverified'},graph,numberingMap:map,scopeAtomIds:scope,profile:'blue-book-2013'}),undefined,'unverified source rejected');
});

test('mapped parent locants require complete connected maps and literal locant evidence',()=>{
 const graph=moleculeFromSmiles('Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]').molecule;
 const derivation=reconcileSystematicName(graph,'2-methyl-1,3,5-trinitrobenzene');assert.ok(derivation);
 const parent=derivation.components.find(c=>c.id==='parent');
 const good=mappedParentLocants({parent,graph,name:derivation.name,profile:'blue-book-2013'});assert.ok(good);
 assert.deepEqual(good.locants,[1,2,3,5]);
 assert.equal(mappedParentLocants({parent:{...parent,numbering:parent.numbering.slice(1)},graph,name:derivation.name,profile:'blue-book-2013'}),undefined,'incomplete map rejected');
 assert.equal(mappedParentLocants({parent:{...parent,numbering:parent.numbering.map(([id,n],i)=>[id,i===0?n:parent.numbering[0][1]])},graph,name:derivation.name,profile:'blue-book-2013'}),undefined,'duplicate locant map rejected');
 assert.equal(mappedParentLocants({parent:{...parent,writtenLocants:parent.writtenLocants.map(w=>({...w,atomId:parent.atomIds.find(id=>id!==w.atomId)}))},graph,name:derivation.name,profile:'blue-book-2013'}),undefined,'locant atom mismatch rejected');
 assert.equal(mappedParentLocants({parent,graph,name:derivation.name,profile:'iupac-1979-legacy'}),undefined,'2013 rule not transferred to legacy profile');
});

test('comparison decisions separate an assigned locant, a criterion tie and a bond-supported decision',()=>{
 const graph=moleculeFromSmiles('C=CCC').molecule,ids=graph.atoms.filter(a=>a.element==='C').map(a=>a.id);
 const map=ids.map((id,index)=>[id,index+1]);
 const bond=graph.bonds.find(([a,b,order])=>order===2);
 const evidence={scope:'parent',criterion:'multiple-bonds',selectedLocants:[1],alternativeLocants:[2],comparison:-1,
   locantAtoms:[[bond[0],1]],locantBonds:[[bond[0],bond[1],1]],numberingMap:map,scopeAtomIds:ids};
 const decision=numberingDecision({graph,evidence,profile:'blue-book-2013'});assert.ok(decision);
 assert.equal(decision.id,'numbering.multiple-bonds');assert.equal(decision.result,'criterion-decisive');
 assert.deepEqual(decision.bondIds,[[bond[0],bond[1]]]);assert.match(decision.rule,/P-14\.4\(e\)/);
 const tied=numberingDecision({graph,evidence:{...evidence,selectedLocants:[1],alternativeLocants:[1],comparison:0},profile:'blue-book-2013'});
 assert.ok(tied);assert.equal(tied.result,'criterion-tie');assert.match(tied.explanation.en,/criterion is tied/);
 assert.equal(numberingDecision({graph,evidence:{...evidence,locantBonds:[[bond[0],bond[1],2]]},profile:'blue-book-2013'}),undefined,'wrong atom-to-locant evidence rejected');
 assert.equal(numberingDecision({graph,evidence:{...evidence,locantBonds:[[bond[0],ids[3],1]]},profile:'blue-book-2013'}),undefined,'nonexistent bond rejected');
});

test('numbering presentation localizes criteria and consolidates normative references',()=>{
 const graph=moleculeFromSmiles('C=CCC').molecule,ids=graph.atoms.filter(a=>a.element==='C').map(a=>a.id);
 const bond=graph.bonds.find(([a,b,order])=>order===2),numberingMap=ids.map((id,index)=>[id,index+1]);
 const base={scope:'parent',selectedLocants:[1],alternativeLocants:[2],comparison:-1,locantAtoms:[[bond[0],1]],
   locantBonds:[[bond[0],bond[1],1]],numberingMap,scopeAtomIds:ids};
 const multiple=numberingDecision({graph,evidence:{...base,criterion:'multiple-bonds'},profile:'blue-book-2013'});
 const tied=numberingDecision({graph,evidence:{...base,criterion:'principal-function',selectedLocants:[1],alternativeLocants:[1],comparison:0,
   locantBonds:undefined},profile:'blue-book-2013'});
 assert.ok(multiple&&tied);
 assert.match(multiple.explanation.es,/enlaces múltiples/);assert.doesNotMatch(multiple.explanation.es,/multiple bonds/);
 assert.match(multiple.explanation.en,/multiple bonds/);assert.doesNotMatch(multiple.explanation.en,/enlaces múltiples/);
 const summaryEs=numberingDecisionSummary([{decision:tied,alternativeLocants:[1]},{decision:multiple,alternativeLocants:[2]}],'es');
 const summaryEn=numberingDecisionSummary([{decision:tied,alternativeLocants:[1]},{decision:multiple,alternativeLocants:[2]}],'en');
 assert.match(summaryEs,/criterio de la función principal empata.*comparación de los localizadores de los enlaces múltiples/);
 assert.match(summaryEn,/principal function criterion ties.*comparison of locants for multiple bonds/i);
 const rationale=numberingDecisionRationale('Existing detail. IUPAC P-14.4; P-14.3.5: prior locant rule.',[tied,multiple],'en');
 assert.match(rationale,/Existing detail/);assert.match(rationale,/prior locant rule/);
 assert.equal((rationale.match(/IUPAC/g)??[]).length,1);
 assert.equal((rationale.match(/P-14\.3\.5/g)??[]).length,1);
 assert.match(rationale,/P-14\.4\(e\)\(ii\)/);
 assert.equal((rationale.match(/the principal-function locant set is compared first\./gi)??[]).length,1);
});

test('parent and numbering stages receive semantic roles from their decisions',async()=>{
 const {renderPedagogicalDecisionPlan}=await import('../app/pedagogical-decision-model.ts');
 const decision=(id,kind)=>({id,kind,family:'test',rule:'P-14.3.5',evidenceSource:'test evidence',atomIds:[1],bondIds:[],locants:[1],
   result:'verified',explanation:{en:id,es:id},nameFragments:[],dependsOn:[],verification:'verified'});
 const rendered=renderPedagogicalDecisionPlan([decision('parent.select','parent-selection'),decision('numbering.assign','numbering-orientation')],[
   {id:'parent-step',title:{en:'Parent',es:'Padre'},decisionIds:['parent.select'],componentIds:['parent']},
   {id:'numbering-step',title:{en:'Numbering',es:'Numeración'},decisionIds:['numbering.assign'],componentIds:['parent']},
 ],'en');
 assert.deepEqual(rendered.map(step=>step.semanticRole),['parent','numbering']);
 assert.deepEqual(rendered[1].decisionIds,['numbering.assign'],'parent-selection decision is not copied into the numbering stage');
});

test('FULL regression controls identify numbering by semantic role',()=>{
 const cases=[['CCN(CC)CC(=O)Nc1c(C)cccc1C','2-(diethylamino)-N-(2,6-dimethylphenyl)acetamide'],
   ['CC(C)Cc1ccc(cc1)C(C)C(=O)O','2-[4-(2-methylpropyl)phenyl]propanoic acid']];
 for(const [smiles,name] of cases){
   const graph=moleculeFromSmiles(smiles).molecule,derivation=reconcileSystematicName(graph,name);assert.ok(derivation,name);
   const model=buildValidatedPriorityReasoning({graph,derivation,language:'en',profile:'blue-book-2013'});
   const numbering=model.steps.filter(step=>step.semanticRole==='numbering');
   assert.equal(numbering.length,1,`${name}: one semantically assigned numbering stage`);
   assert.ok(numbering[0].fragments?.kind==='numbering'||numbering[0].fragments?.additionalFragments?.some(fragment=>fragment?.kind==='numbering'),
     `${name}: numbering stage is backed by locant fragments`);
   const parentSteps=model.steps.filter(step=>step.semanticRole==='parent');
   assert.ok(parentSteps.length,`${name}: parent stage is distinguishable from numbering`);
   assert.ok(numbering.every(step=>!step.decisionIds?.some(id=>/parent-selection|parent-recognition/.test(id))),
     `${name}: numbering stage does not carry parental selection decisions`);
 }
});
