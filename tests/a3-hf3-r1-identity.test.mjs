import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {loadExerciseChemistry} from './helpers/exercise-chemistry.mjs';
import {moleculeFromSmiles} from '../app/openchemlib-adapter.ts';

let chemistry;
before(async()=>{ chemistry=await loadExerciseChemistry(); });
after(async()=>{ await chemistry?.close(); });

test('nitrogen source names cannot create duplicate step identities or ambiguous links',()=>{
  const molecule=moleculeFromSmiles('CCCN(C)CC').molecule;
  const analysis=chemistry.engine.analyzeMolecule(molecule);
  const displayedName=analysis.name;
  const result=chemistry.engine.buildActiveIupacReasoning({molecule,analyses:{current:analysis,legacy:analysis},
    convention:'current',language:'es',displayedName,generatedNames:[displayedName],canHighlight:true,
    sourceName:'N-ethyl-N-methylpropan-1-amine'});
  const ids=result.steps.map(s=>s.number);
  assert.equal(new Set(ids).size,ids.length,JSON.stringify(result.steps));
  assert.ok(result.steps.some(step=>step.nameRole==='parent'));
  assert.ok(result.steps.some(step=>step.nameRole==='function'));
  for(const link of result.links.filter(link=>link.stepNumber))
    assert.equal(result.steps.filter(s=>s.number===link.stepNumber).length,1,link.text);
  const fallback=chemistry.engine.buildActiveIupacReasoning({molecule,analyses:{current:analysis,legacy:analysis},
    convention:'current',language:'es',displayedName:'external name',generatedNames:[],canHighlight:false,
    sourceName:'N-ethyl-N-methylpropan-1-amine'});
  assert.equal(new Set(fallback.steps.map(step=>step.number)).size,fallback.steps.length);
});
