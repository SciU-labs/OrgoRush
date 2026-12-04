import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { moleculeFromSmiles } from '../app/openchemlib-adapter.ts';
import { parentStructureSelectionEvidence, parentSelectionPedagogy } from '../app/reasoning-parent-selection.ts';
import { loadExerciseChemistry } from './helpers/exercise-chemistry.mjs';

let chemistry;
before(async () => { chemistry = await loadExerciseChemistry(); });
after(async () => { await chemistry?.close(); });
function evaluate(smiles, language='es', profile='blue-book-2013', reverse=false) {
  const result = moleculeFromSmiles(smiles); assert.ok(result.ok);
  const molecule = result.molecule;
  if (reverse) { molecule.atoms.reverse(); molecule.bonds.reverse(); for (const atom of molecule.atoms) [atom.x,atom.y]=[-atom.y,atom.x]; }
  const analysis=chemistry.engine.analyzeMolecule(molecule,[],profile);
  const evidence=parentStructureSelectionEvidence(molecule,analysis,language,analysis.chainName,profile);
  const presentation=parentSelectionPedagogy({evidence,molecule,parentAtomIds:analysis.mainChain,profile});
  return { molecule, analysis, evidence, presentation };
}
function check({molecule,analysis,evidence,presentation},rule) {
  assert.ok(presentation);
  const {decision,candidates}=presentation;
  assert.equal(decision.rule,rule);
  assert.equal(decision.kind,'parent-selection');
  assert.ok(decision.explanation.es && decision.explanation.en && decision.why.es && decision.why.en);
  assert.deepEqual(new Set(decision.atomIds),new Set(analysis.mainChain));
  assert.ok(candidates.length>=2);
  for (const candidate of candidates) {
    assert.ok(evidence.candidates.some(c=>c.id===candidate.id));
    assert.ok(candidate.atomIds.every(id=>molecule.atoms.some(atom=>atom.id===id)));
    assert.ok(candidate.bondIds.every(([a,b])=>molecule.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)));
  }
}

test('traced chain comparisons expose only evaluated alternatives with P-44.3.2',()=>{
  for (const smiles of ['CC(C)C(=O)O','CC(C)CC(O)C']) {
    const result=evaluate(smiles);check(result,'P-44.3.2');
    assert.ok(result.presentation.candidates.slice(1).every(c=>c.decisiveCriterion==='skeletal atom count'));
    assert.ok(result.presentation.candidates.slice(1).every(c=>c.atomIds.length<result.analysis.mainChain.length));
    assert.match(result.presentation.decision.explanation.es,/otras comparaciones no mostradas/i);
    assert.equal(evaluate(smiles,'en','iupac-1979-legacy').presentation,undefined);
  }
});

test('existing chain versus ring comparison explains a selected ring only when counts differ',()=>{
  const smiles='OCC1CC(O)C(O)CC1';
  const result=evaluate(smiles);check(result,'P-44.1.1');
  assert.equal(result.evidence.principalGroupComparison.ringCount,2);
  assert.equal(result.evidence.principalGroupComparison.chainCount,1);
  assert.ok(result.presentation.candidates.some(c=>c.regionKind==='acyclic-chain'));
  assert.ok(result.presentation.candidates.some(c=>c.regionKind==='carbocyclic-ring'));
  assert.equal(result.presentation.supportingRegions.length,3);
  for (const region of result.presentation.supportingRegions) {
    assert.equal(region.evidenceKind,'principal-groups');
    assert.ok(region.bondIds.every(([a,b])=>result.molecule.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)));
  }
  const transfer=evaluate('OCC1CC(O)CC(O)C1','en');
  check(transfer,'P-44.1.1');
  const reversed=evaluate(smiles,'en','blue-book-2013',true);check(reversed,'P-44.1.1');
  assert.deepEqual(new Set(result.presentation.decision.atomIds),new Set(reversed.presentation.decision.atomIds));
  assert.equal(evaluate(smiles,'es','iupac-1979-legacy').presentation,undefined);
  assert.equal(evaluate('OCC1CC(O)CCC1').presentation,undefined,'ties do not invent a decisive count');
  assert.equal(evaluate('OCC(O)CC1CC(O)CCC1').presentation,undefined,'comparison does not overwrite a different selected family');
});

test('missing graph evidence and an unrelated parent do not create a decision',()=>{
  const result=evaluate('CC(C)C(=O)O');check(result,'P-44.3.2');
  assert.equal(parentSelectionPedagogy({evidence:result.evidence,molecule:result.molecule,parentAtomIds:[-1],profile:'blue-book-2013'}),undefined);
  const broken={...result.molecule,bonds:[]};
  assert.equal(parentSelectionPedagogy({evidence:result.evidence,molecule:broken,parentAtomIds:result.analysis.mainChain,profile:'blue-book-2013'}),undefined);
});


test('single and retained parents do not acquire invented comparisons',()=>{
  for(const smiles of ['C','c1ccccc1']) {
    const result=evaluate(smiles);
    assert.equal(result.presentation,undefined);
  }
});
