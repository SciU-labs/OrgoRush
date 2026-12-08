import test from 'node:test';
import assert from 'node:assert/strict';
import {moleculeFromSmiles} from '../app/openchemlib-adapter.ts';
import {reconcileSystematicName} from '../app/validated-name-derivation.ts';
import {buildValidatedPriorityReasoning} from '../app/reasoning-derivation-adapter.ts';
import {reasoningFragmentId} from '../app/reasoning-visual-targets.ts';
import {selectLocalInitialDecision} from '../app/pedagogical-decision-model.ts';
import {generalizationCases} from './fixtures/generalized-derivation.mjs';
import {purineCases} from './fixtures/purine-derivation.mjs';
import {buildProgesteroneMoleculeFromName, PROGESTERONE_NAMES} from '../app/progesterone-stereo-grammar.ts';
import {buildTestosteroneMoleculeFromName, TESTOSTERONE_NAMES} from '../app/testosterone-stereo-grammar.ts';

const profile = 'blue-book-2013';
function resolve(graph,name,language='en', activeProfile=profile) {
  const derivation = reconcileSystematicName(graph,name);
  assert.equal(derivation?.status,'FULL',name);
  return buildValidatedPriorityReasoning({graph,derivation,language,profile:activeProfile});
}
function graph(smiles) {const result=moleculeFromSmiles(smiles); assert.ok(result.ok); return result.molecule;}
test('reconciled alkoxy prefix uses molecular bonds and preserves suffix priority',()=>{
  const g=graph('COc1ccc(C)cc1');
  for(const language of ['en','es']){
    const model=resolve(g,'1-metil-4-metoxibenceno',language);
    assert.equal(model.initialDecision?.kind,'substituent-recognition');
    assert.match(model.initialDecision.rule,/P-59\.1\.9.*P-63\.2\.2/);
    assert.match(model.steps[0].explanation,language==='en'?/ether.*alkoxy/i:/éter.*alcoxi/i);
    assert.ok(model.steps[0].target?.bondIds.length);
  }
  const phenol=resolve(graph('Oc1ccc(OC)cc1'),'4-metoxifenol');
  assert.equal(phenol.initialDecision?.kind,'functional-priority');
});
function check(model,g,rule) {
  const decision=model.initialDecision, first=model.steps[0];
  assert.ok(decision, model.initialLimitation);
  assert.match(decision.rule,rule);
  assert.ok(decision.explanation.en && decision.explanation.es && decision.evidenceSource);
  assert.ok(decision.atomIds.length && first.target?.atomIds.length);
  // Some prefix controls intentionally omit the parent attachment atom. Every
  // omitted atom must be an endpoint of an evidenced boundary bond.
  assert.ok(decision.atomIds.every(id=>first.target.atomIds.includes(id) || decision.bondIds.some(([a,b])=>
    a===id && first.target.atomIds.includes(b) || b===id && first.target.atomIds.includes(a))));
  for (const [a,b] of decision.bondIds) {
    assert.ok(first.target.atomIds.includes(a) || first.target.atomIds.includes(b));
    if (first.target.atomIds.includes(a) && first.target.atomIds.includes(b))
      assert.ok(first.target.bondIds.some(([x,y])=>a===x&&b===y||a===y&&b===x));
  }
  assert.match(first.advancedExplanation, /IUPAC/);
  assert.ok(first.advancedExplanation.includes(decision.rule));
  assert.ok(first.decisionIds.includes(decision.id));
  assert.ok(decision.atomIds.every(id=>g.atoms.some(a=>a.id===id)));
  assert.ok(decision.bondIds.every(([a,b])=>g.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)));
  for(const step of model.steps) for(const f of step.fragments ? [step.fragments,...step.fragments.additionalFragments??[]] : []) {
    const target=step.fragmentTargets[reasoningFragmentId(step.number,f)];
    if(target) assert.equal(target.stepNumber,step.number);
  }
}

test('principal functions generalize across reconciled acids, amides, aldehydes and esters',()=>{
  for(const f of generalizationCases.filter(c=>['salicylic acid','vanillin','acetanilide','methyl salicylate','2-hydroxypropanamide'].includes(c.common))) {
    const g=graph(f.smiles);
    for(const language of ['en','es']) check(resolve(g,f.name,language),g,/P-59\.1\.2/);
  }
});

test('existing TNT, lidocaine and testosterone retain their first semantic stage',()=>{
  const cases=[
    [graph('Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]'),'2-methyl-1,3,5-trinitrobenzene',/prefix/i,/P-59\.1\.9/],
    [graph('CCN(CC)CC(=O)Nc1c(C)cccc1C'),'2-(diethylamino)-N-(2,6-dimethylphenyl)acetamide',/functional/i,/P-59\.1\.2/],
    [buildTestosteroneMoleculeFromName(TESTOSTERONE_NAMES.en).molecule,TESTOSTERONE_NAMES.en,/steroid skeleton/i,/P-101\.2/],
  ];
  for(const [g,name,title,rule] of cases) {const model=resolve(g,name);check(model,g,rule);assert.match(model.steps[0].title,title);}
});

test('TNT retains all three nitro regions and the existing fragment controls',()=>{
  const g=graph('Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]');
  const name='2-methyl-1,3,5-trinitrobenzene',derivation=reconcileSystematicName(g,name);
  const before=buildValidatedPriorityReasoning({graph:g,derivation,language:'en'}).steps[0];
  const first=resolve(g,name).steps[0];
  assert.deepEqual(new Set(first.componentIds),new Set(before.componentIds));
  assert.deepEqual(new Set(first.target.atomIds),new Set(before.target.atomIds));
  assert.deepEqual(new Set(first.target.bondIds.map(x=>[...x].sort((a,b)=>a-b).join(':'))),
    new Set(before.target.bondIds.map(x=>[...x].sort((a,b)=>a-b).join(':'))));
  assert.equal(first.target.atomIds.filter(id=>g.atoms.find(a=>a.id===id)?.element==='N').length,3);
  assert.deepEqual(first.fragments,before.fragments);
  assert.equal(Object.keys(first.fragmentTargets).length,Object.keys(before.fragmentTargets).length);
});

test('specialized plans retain their initial evidence and controls with the normative decision',()=>{
  const caffeine=purineCases.find(c=>c.common==='caffeine');
  for(const [g,name] of [[graph(caffeine.smiles),caffeine.name],
    [buildTestosteroneMoleculeFromName(TESTOSTERONE_NAMES.en).molecule,TESTOSTERONE_NAMES.en]]) {
    const derivation=reconcileSystematicName(g,name);
    const previous=buildValidatedPriorityReasoning({graph:g,derivation,language:'en'}).steps[0];
    const model=resolve(g,name),first=model.steps[0];
    assert.ok(first.decisionIds.includes('initial.normative'));
    assert.ok(previous.decisionIds.every(id=>first.decisionIds.includes(id)));
    assert.deepEqual(first.componentIds,previous.componentIds);
    assert.deepEqual(first.target,previous.target);
    assert.deepEqual(first.fragments,previous.fragments);
    assert.deepEqual(first.fragmentTargets,previous.fragmentTargets);
    assert.equal(first.explanation,previous.explanation);
  }
});

test('prefix-only nitro and specific parents use distinct evidence based routes',()=>{
  const g=graph('Cc1ccccc1[N+](=O)[O-]');
  check(resolve(g,'1-methyl-2-nitrobenzene'),g,/P-59\.1\.9/);
  const halogen=graph('Fc1ccc(Cl)cc1');
  check(resolve(halogen,'1-chloro-4-fluorobenzene'),halogen,/P-59\.1\.9/);
  for(const f of purineCases.filter(c=>['caffeine','theobromine'].includes(c.common))) {
    const g=graph(f.smiles); check(resolve(g,f.name),g,/P-59\.1\.3/);
  }
  const steroid=buildProgesteroneMoleculeFromName(PROGESTERONE_NAMES.en).molecule;
  check(resolve(steroid,PROGESTERONE_NAMES.en),steroid,/P-101\.2/);
  const naph=graph('c1ccc2ccccc2c1'); check(resolve(naph,'naphthalene'),naph,/P-44/);
});

test('first decision is stable under atom storage order, bond order and rotation',()=>{
  const f=generalizationCases.find(c=>c.common==='2-hydroxypropanamide');
  const g=graph(f.smiles), changed=structuredClone(g);
  changed.atoms.reverse(); changed.bonds.reverse(); changed.rings?.reverse();
  for(const atom of changed.atoms) [atom.x,atom.y]=[-atom.y,atom.x];
  const a=resolve(g,f.name), b=resolve(changed,f.name);
  check(b,changed,/P-59\.1\.2/);
  assert.equal(a.initialDecision.rule,b.initialDecision.rule);
  assert.deepEqual(new Set(a.initialDecision.atomIds),new Set(b.initialDecision.atomIds));
  assert.equal(a.steps[0].title,b.steps[0].title);
  const f2=purineCases.find(c=>c.common==='theobromine'), original=graph(f2.smiles);
  const ids=new Map(original.atoms.map((atom,i)=>[atom.id,1000+(original.atoms.length-i)*37]));
  const remapped={atoms:original.atoms.map(atom=>({...atom,id:ids.get(atom.id),x:-atom.y,y:atom.x})).reverse(),
    bonds:original.bonds.map(([a,b,o])=>[ids.get(b),ids.get(a),o]).reverse(),rings:[]};
  const before=resolve(original,f2.name),after=resolve(remapped,f2.name);
  check(after,remapped,/P-59\.1\.3/);
  assert.deepEqual(new Set(after.initialDecision.atomIds),new Set(before.initialDecision.atomIds.map(id=>ids.get(id))));
});

test('unknown and legacy profile never receive a 2013 initial decision',()=>{
  const f=generalizationCases[0], g=graph(f.smiles);
  for(const p of [undefined,'iupac-1979-legacy']) {
    const derivation=reconcileSystematicName(g,f.name);
    const model=buildValidatedPriorityReasoning({graph:g,derivation,language:'en',profile:p});
    assert.equal(model.initialDecision,undefined);
    assert.match(model.initialLimitation,/profile|1979/);
  }
});

test('a missing mapped functional bond does not produce a verified initial decision',()=>{
  const f=generalizationCases.find(c=>c.common==='benzoic acid'), g=graph(f.smiles);
  const derivation=reconcileSystematicName(g,f.name), suffix=derivation.components.find(c=>c.role==='suffix');
  const [a,b]=suffix.bondIds[0];
  const changed={...g,bonds:g.bonds.filter(([x,y])=>!(x===a&&y===b||x===b&&y===a))};
  const model=buildValidatedPriorityReasoning({graph:changed,derivation,language:'en',profile});
  assert.equal(model.initialDecision,undefined);
  assert.equal(model.initialLimitation,'initial-structural-evidence-unavailable');
});

test('local acyclic evidence selects profile-specific alcohol and alkane rules without FULL reconciliation',()=>{
  for(const smiles of ['C','CC','CO','CCO','CC(O)C','CCCCO']) {
    const g=graph(smiles), carbons=g.atoms.filter(a=>(a.element??'C')==='C').map(a=>a.id);
    const oxygen=g.atoms.find(a=>a.element==='O');
    const carbon=oxygen && g.bonds.find(([a,b])=>a===oxygen.id||b===oxygen.id)?.find(id=>id!==oxygen.id);
    const analysis={family:'acyclic',mainChain:carbons,primaryFunctionalGroup:oxygen?'alcohol':undefined,
      functionalGroups:oxygen?[{kind:'alcohol',atomIds:[carbon,oxygen.id],carbonId:carbon,heteroAtomId:oxygen.id}]:[]};
    for(const profile of ['blue-book-2013','iupac-1979-legacy']) {
      const d=selectLocalInitialDecision({graph:g,analysis,profile});assert.ok(d,smiles);
      assert.match(d.rule,profile==='iupac-1979-legacy' ? oxygen?/C-201\.1/:/A-1\.1/ : /P-/);
      assert.deepEqual(new Set(d.atomIds),new Set(oxygen?[carbon,oxygen.id]:carbons));
      assert.match(d.evidenceSource,/not independently reconciled/);
    }
  }
});


test('normative reference preserves existing chemical rationale in both languages',()=>{
  const g=graph('CCN(CC)CC(=O)Nc1c(C)cccc1C');
  const name='2-(diethylamino)-N-(2,6-dimethylphenyl)acetamide';
  const derivation=reconcileSystematicName(g,name);
  for(const language of ['es','en']) {
    const previous=buildValidatedPriorityReasoning({graph:g,derivation,language}).steps[0];
    const current=resolve(g,name,language).steps[0];
    assert.match(previous.advancedExplanation,language==='es'?/carbonilo.*nitrógeno/i:/carbonyl.*nitrogen/i);
    assert.ok(current.advancedExplanation.includes(previous.advancedExplanation));
    assert.ok(current.advancedExplanation.includes(current.decisionIds.includes('initial.normative') ? 'P-59.1' : 'not present'));
  }
});


test('steroid explanations distinguish the ketone suffix from its locant',()=>{
  const g=buildTestosteroneMoleculeFromName(TESTOSTERONE_NAMES.en).molecule;
  for(const language of ['es','en']) {
    const model=resolve(g,TESTOSTERONE_NAMES.en,language);
    const text=model.steps.map(step=>step.explanation).join(' ');
    assert.doesNotMatch(text,/(?:suffix|sufijo) -3-(?:one|ona)/i);
    assert.match(text,language==='es'?/sufijo -ona con el localizador 3/:/suffix -one with locant 3/);
  }
});
