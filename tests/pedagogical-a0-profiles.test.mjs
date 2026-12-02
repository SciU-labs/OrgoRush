import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {loadExerciseChemistry} from './helpers/exercise-chemistry.mjs';
import {observe,project,evidence,assertReasoningIntegrity} from './helpers/reasoning-integrity.mjs';

// Frozen from e69fdeb; the same graph is exercised in each supported profile.
const expected={
  '2013-es':['2-metilpropan-1-ol',5],
  '2013-en':['2-methylpropan-1-ol',5],
  '1979-es':['2-metilpropanol',4],
  '1979-en':['2-methyl-1-propanol',5],
};
let chemistry;
before(async()=>{chemistry=await loadExerciseChemistry()});
after(async()=>{await chemistry?.close()});
test('branched alcohol keeps its profile names, four decisions and graph-backed fragments',()=>{
  const observed=observe(chemistry.engine,'CC(C)CO');
  for(const [profile,[name,fragmentCount]] of Object.entries(expected)){
    assert.equal(observed.profiles[profile].name,name,profile);
    const model=project(chemistry.engine,observed,profile);
    assert.deepEqual(model.steps.map(step=>step.nameRole),['function','parent','numbering','substituent'],profile);
    assert.equal(evidence(model).length,fragmentCount,profile);
    assertReasoningIntegrity(model,observed.molecule);
  }
});
test('simple alcohols and phenol retain names and graph-backed decisions across profiles',()=>{
  const cases=[
    ['CO',['metanol','methanol','metanol','methanol'],[2,2,2,2]],
    ['CCO',['etanol','ethanol','etanol','ethanol'],[2,2,2,2]],
    ['CCCO',['propan-1-ol','propan-1-ol','propanol','1-propanol'],[3,3,2,3]],
    ['CC(O)C',['propan-2-ol','propan-2-ol','2-propanol','2-propanol'],[3,3,3,3]],
    ['Oc1ccccc1',['fenol','phenol','fenol','phenol'],[2,2,2,2]],
  ];
  const profiles=['2013-es','2013-en','1979-es','1979-en'];
  for(const [smiles,names,counts] of cases){
    const observed=observe(chemistry.engine,smiles);
    for(const [index,profile] of profiles.entries()){
      assert.equal(observed.profiles[profile].name,names[index],`${smiles}/${profile}`);
      const model=project(chemistry.engine,observed,profile);
      assert.deepEqual(model.steps.map(step=>step.nameRole),['function','parent','numbering'],`${smiles}/${profile}`);
      assert.equal(evidence(model).length,counts[index],`${smiles}/${profile}`);
      assertReasoningIntegrity(model,observed.molecule);
    }
  }
});
