import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { loadExerciseChemistry } from './helpers/exercise-chemistry.mjs';
import { moleculeFromSmiles } from '../app/openchemlib-adapter.ts';

let chemistry, proof;
before(async () => {
  chemistry = await loadExerciseChemistry();
  proof = await chemistry.loadModule('/app/iupac1979-aliphatic-functions.ts');
});
after(async () => chemistry?.close());

test('halo-phenoxy acids retain ring attachment and halogen identities across serializations', () => {
  for (const [smiles, english, spanish] of [
    ['O=C(O)COc1ccc(F)cc1', '2-(4-fluorophenoxy)ethanoic acid', 'ácido 2-(4-fluorofenoxi)etanoico'],
    ['Fc1ccc(OCC(=O)O)cc1', '2-(4-fluorophenoxy)ethanoic acid', 'ácido 2-(4-fluorofenoxi)etanoico'],
    ['O=C(O)COc1cc(Br)ccc1Cl', '2-(5-bromo-2-chlorophenoxy)ethanoic acid', 'ácido 2-(5-bromo-2-clorofenoxi)etanoico'],
    ['O=C(O)CCOc1cc(Cl)ccc1', '3-(3-chlorophenoxy)propanoic acid', 'ácido 3-(3-clorofenoxi)propanoico'],
    ['O=C(O)COc1c(Cl)cc(Cl)cc1', '2-(2,4-dichlorophenoxy)ethanoic acid', 'ácido 2-(2,4-diclorofenoxi)etanoico'],
  ]) {
    const imported = moleculeFromSmiles(smiles);
    assert.equal(imported.ok, true, smiles);
    const graph = imported.molecule, snapshot = structuredClone(graph);
    const analysis = chemistry.engine.analyzeMolecule(graph, [], 'iupac-1979-legacy');
    const result = chemistry.engine.resolveLegacyNomenclature(graph, analysis);
    assert.equal(result.englishName, english, smiles);
    assert.equal(result.spanishResolution.name, spanish, smiles);
    assert.equal(proof.verifyLegacyExtendedAliphaticFunctionalModel(graph, result.englishModel), true);
    const wrong = structuredClone(result.englishModel);
    wrong.substituents[0].systematicName = '2-fluorofenoxi';
    assert.equal(proof.verifyLegacyExtendedAliphaticFunctionalModel(graph, wrong), false);
    assert.deepEqual(graph, snapshot);
  }
});
