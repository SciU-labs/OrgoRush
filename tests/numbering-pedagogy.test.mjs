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
    alternativeLocants:comparison.reverseLocants,comparison:comparison.comparison,locantAtoms};
  const decision=numberingDecision({graph,evidence,profile:'blue-book-2013'});assert.ok(decision);
  assert.match(decision.rule,/P-14\.3\.5/);assert.ok(decision.why.es&&decision.why.en);
  assert.deepEqual(decision.atomIds,locantAtoms.map(([id])=>id));
  assert.equal(numberingDecision({graph,evidence,profile:'iupac-1979-legacy'}),undefined);
  assert.equal(numberingDecision({graph,evidence:{...evidence,locantAtoms:[[-1,1]]},profile:'blue-book-2013'}),undefined);
});
