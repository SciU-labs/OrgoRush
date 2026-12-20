import test from 'node:test';
import assert from 'node:assert/strict';
import { moleculeFromSmiles } from '../app/openchemlib-adapter.ts';
import { reconcileSystematicName, presentValidatedSystematicName } from '../app/validated-name-derivation.ts';
import { deriveStructuralComponents } from '../app/structural-derivation.ts';
import { buildStructuralPriorityReasoning, buildValidatedPriorityReasoning } from '../app/reasoning-derivation-adapter.ts';

const fixtures=[
 ['COCCc1ccc(OCC(O)CNC(C)C)cc1','1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol'],
 ['CCNCC(O)c1ccc(O)c(O)c1','4-[2-(ethylamino)-1-hydroxyethyl]benzene-1,2-diol']
];
for(const [smiles,name] of fixtures) test(`localized evidence keeps graph targets and nested scope for ${name}`,()=>{
 const graph=moleculeFromSmiles(smiles).molecule, derivation=reconcileSystematicName(graph,name);
 assert.equal(derivation?.status,'FULL');
 for(const language of ['es','en']){
  const activeName=presentValidatedSystematicName(derivation,language).name;
  const model=buildValidatedPriorityReasoning({graph,derivation,activeName,language,profile:'blue-book-2013'});
  assert.equal(model.orderingLimitation,undefined);assert.ok(model.steps.length);
  if(language==='es') assert.doesNotMatch(model.steps.map(s=>s.explanation).join(' '),/ether oxygen|amine nitrogen|of the parent structure|methoxyethyl|unido a el/);
  for(const s of model.steps)for(const [key,target] of Object.entries(s.fragmentTargets)){
   assert.equal(JSON.parse(key)[0],s.number);assert.equal(target.stepNumber,s.number);
   assert.ok(target.atomIds.every(id=>graph.atoms.some(a=>a.id===id)));
   assert.ok(target.bondIds.every(([a,b])=>graph.bonds.some(([x,y])=>x===a&&y===b||x===b&&y===a)));
  }
 }
});
test('parent numbering describes the full attached prefixes and explains the first actual citation difference',()=>{
 const graph=moleculeFromSmiles(fixtures[0][0]).molecule,derivation=reconcileSystematicName(graph,fixtures[0][1]);
 for(const language of ['es','en']){
  const model=buildValidatedPriorityReasoning({graph,derivation,language,activeName:presentValidatedSystematicName(derivation,language).name,profile:'blue-book-2013'});
  const numbering=model.steps.find(s=>s.semanticRole==='numbering').explanation;
  assert.match(numbering,language==='es'?/metoxietil\)fenoxi/:/methoxyethyl\)phenoxy/);
  assert.match(numbering,language==='es'?/propan-2-ilamino/:/propan-2-ylamino/);
  assert.match(numbering,/1; 3.*3; 1/);assert.match(numbering,/P-14\.4\(g\)/);
  const fragment=model.steps.find(s=>s.semanticRole==='substituent-composition' && s.componentIds.includes('group-0-link'));
  assert.ok(fragment.componentIds.length>1);assert.ok(fragment.fragments.additionalFragments.length>0);
  const titles=model.steps.filter(s=>s.semanticRole==='substituent-composition').map(s=>s.title);
  assert.ok(titles.some(title=>language==='es'?title.includes('aromático'):title.includes('aromatic')));
  assert.ok(titles.some(title=>language==='es'?title.includes('amino'):title.includes('amino')));
  const labels=model.steps.flatMap(s=>s.fragments?[s.fragments,...s.fragments.additionalFragments??[]]:[]).map(f=>f.label);
  assert.ok(labels.some(label=>language==='es'?/oxígeno de unión/.test(label):/linking oxygen/.test(label)));
  assert.ok(labels.some(label=>language==='es'?/carbono del metilo/.test(label):/methyl carbon/.test(label)));
  assert.match(model.steps.find(s=>s.semanticRole==='stereo').explanation,language==='es'?/rama –CH₂–O– unida a un anillo aromático/:/–CH₂–O– branch attached to an aromatic ring/);
 }
});
test('benzylic topology is described as a structural motif, not an asserted named substituent',()=>{
 const graph=moleculeFromSmiles(fixtures[0][0]).molecule,derivation=deriveStructuralComponents(graph,'unverified');
 const motif=derivation.components.find(c=>c.kind==='benzyl fragment');assert.ok(motif);
 assert.ok(motif.atomIds.length===7);
 for(const language of ['es','en']){
  const model=buildStructuralPriorityReasoning({graph,derivation,language,profile:'blue-book-2013'});
  const text=JSON.stringify(model.steps);
  assert.doesNotMatch(text,language==='es'?/Grupo bencilo/:/Benzyl group/);
  assert.match(text,language==='es'?/Motivo bencílico/:/Benzylic motif/);
 }
});
