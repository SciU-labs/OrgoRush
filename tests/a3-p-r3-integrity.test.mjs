import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { loadExerciseChemistry } from './helpers/exercise-chemistry.mjs';
import { moleculeFromSmiles } from '../app/openchemlib-adapter.ts';
import { heteroatomEvidence } from '../app/heteroatom-pedagogy.ts';
import { deriveStructuralComponents } from '../app/structural-derivation.ts';
import { reconcileSystematicName } from '../app/validated-name-derivation.ts';
import { buildValidatedPriorityReasoning } from '../app/reasoning-derivation-adapter.ts';

let chemistry;
before(async()=>{chemistry=await loadExerciseChemistry();});
after(async()=>{await chemistry?.close();});
const graph=smiles=>{const result=moleculeFromSmiles(smiles);assert.ok(result.ok);return result.molecule;};

test('oxygen-bound aromatic ring and acyclic hexyl chain retain distinct ester identities',()=>{
  const cases=[
    ['O=C(Oc1ccccc1)c1ccccc1','benzoato de fenilo',2],
    ['CCCCCCOC(=O)c1ccccc1','benzoato de hexilo',1],
    ['CCOC(=O)c1ccccc1','benzoato de etilo',1],
    ['CC(=O)OCC','etanoato de etilo',0],
    ['CCC(=O)OC','propanoato de metilo',0],
    ['CCCC(=O)OCCC','butanoato de propilo',0],
  ];
  for(const [smiles,name,ringCount] of cases){
    const molecule=graph(smiles),analysis=chemistry.engine.analyzeMolecule(molecule);
    assert.equal(analysis.name,name,smiles);
    assert.equal((molecule.rings??[]).filter(r=>r.kind==='aromatic').length,ringCount,smiles);
    assert.equal(heteroatomEvidence(molecule).filter(e=>e.role==='ester').length,1,smiles);
  }
});

test('an ester oxygen cannot create a separate phenoxy or ether claim',()=>{
  for(const smiles of ['O=C(Oc1ccccc1)c1ccccc1','CC(=O)Oc1ccccc1']){
    const molecule=graph(smiles),roles=heteroatomEvidence(molecule),components=deriveStructuralComponents(molecule,'unverified').components;
    assert.deepEqual(roles.map(r=>r.role),['ester']);
    assert.equal(components.filter(c=>c.kind==='phenoxy fragment'||c.kind==='ether linkage').length,0);
  }
  for(const smiles of ['OCCOc1ccccc1','COc1ccccc1']){
    assert.ok(heteroatomEvidence(graph(smiles)).some(r=>r.role==='ether'));
  }
  assert.deepEqual(heteroatomEvidence(graph('Oc1ccccc1')).map(r=>r.role),['phenolic-hydroxyl']);
  const metoprolol=heteroatomEvidence(graph('COCCc1ccc(OCC(O)CNC(C)C)cc1')).map(r=>r.role);
  assert.ok(metoprolol.includes('hydroxyl')&&metoprolol.includes('ether'));
  assert.ok(!metoprolol.includes('phenolic-hydroxyl'));
});

test('reconciliation never treats phenyl and hexyl benzoate as the same graph',()=>{
  const phenyl=graph('O=C(Oc1ccccc1)c1ccccc1');
  const hexyl=graph('CCCCCCOC(=O)c1ccccc1');
  assert.equal(reconcileSystematicName(phenyl,'hexyl benzoate'),null);
  assert.equal(reconcileSystematicName(hexyl,'phenyl benzoate'),null);
});

test('validated metoprolol reasoning names only hydroxyl classes present',()=>{
  const molecule=graph('COCCc1ccc(OCC(O)CNC(C)C)cc1');
  const name='1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol';
  const proof=reconcileSystematicName(molecule,name);
  assert.equal(proof?.status,'FULL');
  for(const language of ['en','es']){
    const steps=buildValidatedPriorityReasoning({graph:molecule,derivation:proof,language,activeName:name}).steps;
    assert.doesNotMatch(steps.map(step=>[step.explanation,step.advancedExplanation].join(' ')).join(' '),
      /phenolic hydroxyls|hidroxilos fenólicos/i);
  }
});
