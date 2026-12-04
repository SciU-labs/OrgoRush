import test, {before,after} from 'node:test';
import assert from 'node:assert/strict';
import {moleculeFromSmiles} from '../app/openchemlib-adapter.ts';
import {selectLocalInitialDecision, initialDecisionRationale} from '../app/pedagogical-decision-model.ts';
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
