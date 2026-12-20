import test from 'node:test';import assert from 'node:assert/strict';import {buildReasoningNameLinkParts} from '../app/reasoning-name-links.ts';
import {translatedInventoryFragments} from '../app/reasoning-name-links.ts';
import {buildPedagogicalNameInventory} from '../app/pedagogical-name-inventory.ts';
import {moleculeFromSmiles} from '../app/openchemlib-adapter.ts';
import {reconcileSystematicName,presentValidatedSystematicName} from '../app/validated-name-derivation.ts';
const fragment=(text,start,kind,semanticId)=>({text,start,kind,label:text,semanticId,atomIds:[1]});
test('repeated literal spans keep their distinct verified stages after renumbering',()=>{
 const name='2-methyl-3-methylhexane',steps=[{number:'07'},{number:'04'},{number:'03'},{number:'08'}];
 const first=name.indexOf('methyl'),second=name.lastIndexOf('methyl');
 const evidence={'07':fragment('methyl',first,'substituent','methyl-a'),'08':fragment('methyl',second,'substituent','methyl-b'),
 '04':fragment('2',0,'numbering','locant-a'),'03':fragment('3',name.indexOf('3'),'numbering','locant-b')};
 const parts=buildReasoningNameLinkParts(name,evidence,steps,{prioritizeSpecific:true});
 assert.equal(parts.map(p=>p.text).join(''),name);assert.equal(parts.find(p=>p.text==='2').stepNumber,'04');assert.equal(parts.find(p=>p.text==='3').stepNumber,'03');
 assert.deepEqual(parts.filter(p=>p.text==='methyl').map(p=>[p.stepNumber,p.semanticId]),[['07','methyl-a'],['08','methyl-b']]);
});
test('ambiguous or stale intervals never create a link',()=>{
 const name='ethyl ethyl';const steps=[{number:'1'},{number:'2'},{number:'3'}];
 const parts=buildReasoningNameLinkParts(name,{'1':{text:'ethyl',kind:'substituent',label:'x'},'2':fragment('ethyl',0,'substituent','first'),'3':fragment('ethyl',7,'substituent','stale')},steps,{prioritizeSpecific:true});
 assert.equal(parts.map(p=>p.text).join(''),name);assert.equal(parts.filter(p=>p.stepNumber).length,1);assert.equal(parts.find(p=>p.stepNumber).semanticId,'first');
});
test('translated intervals retain verified scope and reject repeated ambiguous matches',()=>{
 const graph=moleculeFromSmiles('CC(C)Cc1ccc(cc1)C(C)C(=O)O').molecule;
 const proof=reconcileSystematicName(graph,'2-[4-(2-methylpropyl)phenyl]propanoic acid');
 const inventory=buildPedagogicalNameInventory(proof,graph,proof.name),spanish=presentValidatedSystematicName(proof,'es').name;
 const fragments=translatedInventoryFragments(inventory,spanish);
 for(const [id,text] of [['parent','propanoico'],['suffix','oico'],['aryl','4-(2-metilpropil)fenil'],['aryl-prefix','2-metilpropil']]){
  const fragment=fragments.find(item=>item.semanticId===id);assert.ok(fragment,id);assert.equal(fragment.text,text);
  assert.equal(spanish.slice(fragment.start,fragment.start+fragment.text.length),text);
  assert.deepEqual(fragment.atomIds,inventory.components.find(item=>item.id===id).atomIds);
 }
 const ambiguous={...inventory,components:inventory.components.filter(item=>item.id==='aryl-prefix')};
 assert.deepEqual(translatedInventoryFragments(ambiguous,'2-metilpropil 2-metilpropil'),[]);
 const aspirinGraph=moleculeFromSmiles('CC(=O)Oc1ccccc1C(=O)O').molecule;
 const aspirin=reconcileSystematicName(aspirinGraph,'2-acetyloxybenzoic acid');
 const aspirinName=presentValidatedSystematicName(aspirin,'es').name;
 const aspirinFragments=translatedInventoryFragments(buildPedagogicalNameInventory(aspirin,aspirinGraph,aspirin.name),aspirinName);
 assert.ok(aspirinFragments.some(item=>item.semanticId==='acyloxy' && item.text==='acetiloxi'));
 assert.ok(aspirinFragments.every(item=>item.text!=='ácid'),'never link a truncated word');
});
