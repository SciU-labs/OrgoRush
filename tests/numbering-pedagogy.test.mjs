import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {moleculeFromSmiles} from '../app/openchemlib-adapter.ts';
import {numberingDecision} from '../app/numbering-pedagogy.ts';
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
import {reconcileSystematicName} from '../app/validated-name-derivation.ts';
import {buildValidatedPriorityReasoning} from '../app/reasoning-derivation-adapter.ts';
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
  const legacy=buildValidatedPriorityReasoning({graph,derivation,language:'en',profile:'iupac-1979-legacy'});
  assert.ok(!legacy.steps.some(s=>s.decisionIds?.some(id=>id.startsWith(expected))),name);
 }
});
