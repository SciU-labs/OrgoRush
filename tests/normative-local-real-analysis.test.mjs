import test, {before,after} from 'node:test';
import assert from 'node:assert/strict';
import {moleculeFromSmiles} from '../app/openchemlib-adapter.ts';
import {selectLocalInitialDecision, initialDecisionRationale} from '../app/pedagogical-decision-model.ts';
import {functionalNameEvidence, functionalContributionReasoning} from '../app/reasoning-functional-groups.ts';
import {loadExerciseChemistry} from './helpers/exercise-chemistry.mjs';

let chemistry;
before(async()=>{chemistry=await loadExerciseChemistry();});
after(async()=>{await chemistry?.close();});
for(const [name,smiles] of [['methane','C'],['ethane','CC'],['methanol','CO'],['ethanol','CCO'],
  ['propan-2-ol','CC(O)C'],['2-methylpropan-1-ol','CC(C)CO'],['phenol','Oc1ccccc1']]) {
  test(`local initial decision uses real OrgoRush analysis: ${name}`,()=>{
    const parsed=moleculeFromSmiles(smiles);assert.ok(parsed.ok);const graph=parsed.molecule;
    for(const profile of ['blue-book-2013','iupac-1979-legacy']) {
      const analysis=chemistry.engine.analyzeMolecule(graph,[],profile);
      const decision=selectLocalInitialDecision({graph,analysis,profile});
      assert.ok(decision,`${name} ${profile}: ${JSON.stringify({family:analysis.family,groups:analysis.functionalGroups,chain:analysis.mainChain})}`);
      for (const language of ['es','en']) {
        const why=initialDecisionRationale(decision,language);
        assert.ok(why.includes(decision.rule));
        assert.notEqual(why,decision.explanation[language]);
        assert.doesNotMatch(why,/conciliad|reconciled|presentation|presentación/i);
        if (profile === 'iupac-1979-legacy') assert.doesNotMatch(why,/P-\d/);
      }
      assert.ok(decision.atomIds.every(id=>graph.atoms.some(a=>a.id===id)));
      assert.ok(decision.bondIds.every(([a,b])=>graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)));
      assert.match(decision.rule,profile==='iupac-1979-legacy'?/^(?:A-1\.1|C-201\.1|C-202)/:/^P-/);
    }
  });
}


test('local rationale combines existing specific chemistry with the active rule',()=>{
  const graph=moleculeFromSmiles('CC(C)CO').molecule;
  for(const profile of ['blue-book-2013','iupac-1979-legacy']) {
    const analysis=chemistry.engine.analyzeMolecule(graph,[],profile);
    const decision=selectLocalInitialDecision({graph,analysis,profile});
    const specific='El oxígeno está unido al carbono.';
    const rationale=initialDecisionRationale(decision,'es',specific);
    assert.ok(rationale.includes(specific));
    assert.ok(rationale.includes(decision.rule));
    assert.doesNotMatch(rationale,/Esta recomendación describe/);
  }
});

for(const [smiles,kind,rule] of [
  ['COc1ccccc1','substituent-recognition','P-59.1.9'],['CCOc1ccccc1','substituent-recognition','P-59.1.9'],
  ['CCCCOc1c(CC(C)C)cc(CC(C)C)cc1','substituent-recognition','P-59.1.9'],
  ['COc1ccc(C)cc1','substituent-recognition','P-59.1.9'],['c1ccccc1','parent-selection','P-59.1.3'],
  ['CC1CCCCC1','parent-selection','P-52.2.8'],['Oc1ccc(OC)cc1','functional-priority','P-63.1.1.1'],
])test(`local initial decision uses molecular evidence for ${smiles}`,()=>{
  const graph=moleculeFromSmiles(smiles).molecule,analysis=chemistry.engine.analyzeMolecule(graph,[],'blue-book-2013');
  const decision=selectLocalInitialDecision({graph,analysis,profile:'blue-book-2013'});
  assert.ok(decision);assert.equal(decision.kind,kind);assert.ok(decision.rule.includes(rule));
  assert.ok(decision.atomIds.length&&decision.atomIds.every(id=>graph.atoms.some(atom=>atom.id===id)));
  assert.ok(decision.bondIds.length&&decision.bondIds.every(([a,b])=>graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)));
  if(kind==='substituent-recognition'){
    assert.match(decision.rule,/P-63\.2\.2/);
    const absent={...analysis,substituents:[]};assert.equal(selectLocalInitialDecision({graph,analysis:absent,profile:'blue-book-2013'}),null);
    assert.equal(selectLocalInitialDecision({graph,analysis,profile:'iupac-1979-legacy'}),null);
  }
});

test('functional control labels distinguish locant and suffix for branched alcohols and ketones',()=>{
  for(const [smiles,names] of [
    ['CC(C)CO',{es:'2-metilpropan-1-ol',en:'2-methylpropan-1-ol'}],
    ['CCC(=O)C',{es:'butan-2-ona',en:'butan-2-one'}],
  ]) {
    const graph=moleculeFromSmiles(smiles).molecule;
    const analysis=chemistry.engine.analyzeMolecule(graph,[],'blue-book-2013');
    for(const language of ['es','en']) {
      const evidence=functionalNameEvidence(analysis,names[language],language).find(item=>item.contributions.some(c=>c.role==='suffix'));
      assert.ok(evidence, names[language]);
      assert.match(evidence.text,/^[12]-(?:ol|ona|one)$/);
      assert.match(evidence.label,language==='es'?/Localizador y sufijo/:/locant and suffix/);
      const explanation=functionalContributionReasoning(analysis,'function',language,names[language]);
      assert.doesNotMatch(explanation,/(?:sufijo|suffix)[^“«]*[“«][12]-(?:ol|ona|one)/i);
    }
  }
});
