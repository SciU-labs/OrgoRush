import assert from 'node:assert/strict';import test from 'node:test';
import {moleculeFromSmiles} from '../app/openchemlib-adapter.ts';import {reconcileSystematicName,presentValidatedSystematicName} from '../app/validated-name-derivation.ts';import {buildValidatedPriorityReasoning} from '../app/reasoning-derivation-adapter.ts';import {mappedSinglePrefixSummary} from '../app/name-construction-pedagogy.ts';import {buildPedagogicalNameInventory} from '../app/pedagogical-name-inventory.ts';import {translatedInventoryFragments} from '../app/reasoning-name-links.ts';
import {hasPedagogicalRationale} from '../app/pedagogical-decision-model.ts';
test('a rationale is available only when it contains text, independent of collapsed state',()=>{
 assert.equal(hasPedagogicalRationale(undefined),false);assert.equal(hasPedagogicalRationale(' \n\t'),false);assert.equal(hasPedagogicalRationale('  P-29.2: explanation  '),true);
});
const cases=[['CC(C)Cc1ccc(C(C)C(=O)O)cc1','2-[4-(2-methylpropyl)phenyl]propanoic acid'],['COCCc1ccc(OCC(O)CNC(C)C)cc1','1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol']];
for(const [smiles,name] of cases)test(`verified decisions remain bilingual and graph-bound: ${name}`,()=>{
 const graph=moleculeFromSmiles(smiles).molecule,proof=reconcileSystematicName(graph,name);assert.equal(proof?.status,'FULL');
 for(const language of ['es','en']){
  const activeName=presentValidatedSystematicName(proof,language).name;
  const model=buildValidatedPriorityReasoning({graph,derivation:proof,language,activeName,profile:'blue-book-2013'});
  assert.ok(model.steps.length);assert.equal(model.orderingLimitation,undefined);
  const text=model.steps.map(s=>[s.explanation,s.advancedExplanation??''].join(' ')).join(' ');
  if(language==='es')assert.doesNotMatch(text,/oic acid|methylpropyl|phenyl|Sigue C\d+–C\d+/i);
  for(const s of model.steps){assert.ok(!s.advancedExplanation||s.advancedExplanation.trim());for(const t of Object.values(s.fragmentTargets)){
   assert.ok(t.atomIds.every(id=>graph.atoms.some(a=>a.id===id)));assert.ok(t.bondIds.every(([a,b])=>graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)));}}
 }
});
test('partial component synthesis uses a verified attachment and leaves whole-name coverage unchanged',()=>{
 const graph=moleculeFromSmiles(cases[0][0]).molecule,proof=reconcileSystematicName(graph,cases[0][1]);const activeName=presentValidatedSystematicName(proof,'es').name;
 const inventory=buildPedagogicalNameInventory(proof,graph,proof.name),names=new Map(translatedInventoryFragments(inventory,activeName).map(f=>[f.semanticId,f.text]));
 const summary=mappedSinglePrefixSummary({graph,derivation:proof,language:'es',activeName,localizedNames:names});
 assert.match(summary,/ácido propanoico/);assert.match(summary,/4-\(2-metilpropil\)fenil/);assert.match(summary,/posición 2/);
 const parent=proof.components.find(c=>c.id==='parent'),root=proof.components.find(c=>c.role==='substituent'&&c.parentId==='parent');
 const site=parent.numbering.find(([,n])=>n===root.locant)[0],attachment=root.bondIds.find(([a,b])=>a===site&&root.atomIds.includes(b)||b===site&&root.atomIds.includes(a));
 assert.ok(attachment);const changed={...graph,bonds:graph.bonds.filter(([a,b])=>!(a===attachment[0]&&b===attachment[1]||a===attachment[1]&&b===attachment[0]))};
 assert.equal(mappedSinglePrefixSummary({graph:changed,derivation:proof,language:'es',activeName,localizedNames:names}),undefined);
 assert.equal(mappedSinglePrefixSummary({graph,derivation:proof,language:'es',activeName:'unrelated',localizedNames:names}),undefined);
});
test('separate repeated groups retain their decisions and do not repeat the same count',()=>{
 const graph=moleculeFromSmiles('Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]').molecule,proof=reconcileSystematicName(graph,'2-methyl-1,3,5-trinitrobenzene');
 for(const language of ['es','en']){const model=buildValidatedPriorityReasoning({graph,derivation:proof,language,activeName:presentValidatedSystematicName(proof,language).name,profile:'blue-book-2013'});
 const step=model.steps.find(s=>s.decisionIds?.some(id=>id.startsWith('component-multiplier.')));assert.ok(step);assert.match(step.explanation,/1, 3, 5/);assert.ok(step.decisionIds.some(id=>id.startsWith('component-multiplier.')));
 assert.doesNotMatch(step.explanation,language==='es'?/C1 y C3 y C5/:/C1 and C3 and C5/);}
});

test('a displayed mapped attachment preserves its source decision and complete coverage',()=>{
 const graph=moleculeFromSmiles('CC(=O)Nc1ccc(O)cc1').molecule;
 const proof=reconcileSystematicName(graph,'N-(4-hydroxyphenyl)acetamide');
 const model=buildValidatedPriorityReasoning({graph,derivation:proof,language:'en',activeName:proof.name,profile:'blue-book-2013'});
 const mapped=model.coverage.availableDecisions.find(id=>id.startsWith('numbering.mapped.branch.'));
 const source=mapped?.replace('numbering.mapped.','');
 assert.ok(source && model.coverage.explainedDecisions.includes(source));
 assert.ok(model.steps.some(step=>step.decisionIds.includes(source)&&step.decisionIds.includes(mapped)));
 assert.equal(model.coverage.coverage,'complete');
});

for(const [family,smiles,name] of [
 ['amine','NCC(OC)CCc1ccccc1','2-methoxy-4-phenylbutan-1-amine'],
 ['amide','CC(=O)Nc1ccc(O)cc1','N-(4-hydroxyphenyl)acetamide'],
 ['aromatic','Clc1c(CC)c(Cl)c(OC)c(Cl)c1','1,3,5-trichloro-2-ethyl-4-methoxybenzene'],
 ['ester','COC(=O)c1ccccc1O','methyl 2-hydroxybenzoate'],
 // Hold-out structures chosen after implementing the corrections.
 ['amine hold-out','NCCCc1ccccc1','3-phenylpropan-1-amine'],
 ['amide hold-out','CC(=O)Nc1cc(C)c(C)cc1','N-(3,4-dimethylphenyl)acetamide'],
 ['aromatic hold-out','Cc1ccc(Br)c(Cl)c1','1-bromo-2-chloro-4-methylbenzene'],
 ['ester hold-out','CCOC(=O)c1ccccc1O','ethyl 2-hydroxybenzoate'],
])test(`generalization preserves verified ${family} evidence in both languages`,()=>{
 const graph=moleculeFromSmiles(smiles).molecule,proof=reconcileSystematicName(graph,name);assert.equal(proof?.status,'FULL');
 for(const language of ['es','en']){const activeName=presentValidatedSystematicName(proof,language).name;
  const model=buildValidatedPriorityReasoning({graph,derivation:proof,language,activeName,profile:'blue-book-2013'});assert.ok(model.steps.length);assert.equal(model.orderingLimitation,undefined);
  if(language==='es')assert.doesNotMatch(model.steps.map(s=>s.explanation+' '+(s.advancedExplanation??'')).join(' '),/oic acid|methylpropyl|phenyl|Sigue C\d+–C\d+/i);
  for(const step of model.steps)for(const target of Object.values(step.fragmentTargets))assert.ok(target.atomIds.every(id=>graph.atoms.some(a=>a.id===id)));
 }
});

test('a longer amide does not receive acetamide-specific explanations or controls',()=>{
 const graph=moleculeFromSmiles('CCC(=O)Nc1cccc(O)c1').molecule;
 const proof=reconcileSystematicName(graph,'N-(3-hydroxyphenyl)propanamide');assert.equal(proof?.status,'FULL');
 for(const language of ['es','en']){const model=buildValidatedPriorityReasoning({graph,derivation:proof,language,activeName:presentValidatedSystematicName(proof,language).name,profile:'blue-book-2013'});
  const text=model.steps.map(step=>`${step.explanation} ${step.advancedExplanation??''}`).join(' ');
  assert.doesNotMatch(text,/acetamid[ae]|Acet- (denotes|indica)/i);
 }
});
