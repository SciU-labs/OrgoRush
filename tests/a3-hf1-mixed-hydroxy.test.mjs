import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {cases} from './fixtures/a3-hf1-cases.mjs';
import {Molecule} from 'openchemlib';
import {moleculeFromSmiles} from '../app/openchemlib-adapter.ts';
import {reconcileSystematicName,presentValidatedSystematicName} from '../app/validated-name-derivation.ts';
import {buildValidatedPriorityReasoning} from '../app/reasoning-derivation-adapter.ts';
import {deriveStructuralComponents} from '../app/structural-derivation.ts';
import {inspectTetrahedralCipPriorities} from '../app/double-bond-stereochemistry.ts';
import {hydroxylPresentation,substituentAttachmentExplanation} from '../app/hydroxy-pedagogy.ts';
import {buildReasoningNameLinkParts} from '../app/reasoning-name-links.ts';
import {createServer} from './helpers/bundled-test-server.mjs';

function reference(id){
  const item=cases.find(c=>c.id===id), imported=moleculeFromSmiles(item.smiles);
  assert.ok(imported.ok);
  const graph=imported.molecule,derivation=reconcileSystematicName(graph,item.name);
  assert.equal(derivation?.status,'FULL',id);
  return {item,graph,derivation};
}
function model(ref,language){
  const activeName=presentValidatedSystematicName(ref.derivation,language).name;
  const derivation=reconcileSystematicName(ref.graph,activeName)??ref.derivation;
  return buildValidatedPriorityReasoning({...ref,derivation,language,profile:'blue-book-2013',
    structuralEvidence:deriveStructuralComponents(ref.graph,activeName),activeName});
}

test('reference identities: all twenty names agree with independently parsed OPSIN structures',()=>{
  const receipts=JSON.parse(readFileSync(new URL('./fixtures/a3-hf1-opsin.json',import.meta.url)));
  assert.equal(receipts.length,cases.length);
  for(const item of cases){
    const r=receipts.find(x=>x.id===item.id);
    assert.equal(r?.name,item.name);assert.equal(r.status,'SUCCESS',item.id);
    assert.equal(Molecule.fromSmiles(r.smiles).getIDCode(),Molecule.fromSmiles(item.smiles).getIDCode(),item.id);
  }
});
test('MHG-001–005/008: suffix multiplicity, decisive parent, scoped locants and attachment',()=>{
  const ref=reference('reference-R'), {graph,derivation}=ref;
  const parent=derivation.components.find(c=>c.id==='parent'), root=derivation.components.find(c=>c.role==='substituent');
  const ohs=graph.atoms.filter(a=>a.element==='O').map(a=>hydroxylPresentation([a.id],graph,derivation.components,'es'));
  assert.deepEqual(ohs.map(o=>o.aromatic).sort(),[false,true,true]);
  assert.deepEqual(ohs.filter(o=>o.aromatic).map(o=>o.parentLocant).sort(),[1,2]);
  assert.equal(ohs.find(o=>!o.aromatic).internal,1);
  assert.equal(ohs.find(o=>!o.aromatic).rootLocant,4);
  assert.match(substituentAttachmentExplanation(root,parent,derivation.components,graph,'es'),/C4.*C1/);
  for(const language of ['es','en']){
    const steps=model(ref,language).steps, text=steps.map(s=>s.explanation).join(' ');
    assert.match(steps[0].explanation,/2/);assert.match(steps[0].explanation,/1/);
    assert.match(steps[1].explanation,/P-44\.1\.1/);
    assert.doesNotMatch(steps[1].explanation,/sufijo fenol|phenol suffix/);
    assert.match(steps[2].explanation,/1,2/);assert.match(steps[2].explanation,/4.*5/);
    assert.match(steps[3].explanation,/C4.*C1/);
    assert.match(steps.at(-1).explanation,/1R/);
    const labels=steps.flatMap(s=>s.fragments?[s.fragments,...s.fragments.additionalFragments??[]]:[]).map(f=>f.label).join(' ');
    assert.doesNotMatch(labels,/(?:Grupo hidroxilo|Hydroxyl group) · [123]$/);
    assert.ok(text.length>0);
  }
});
test('MHG-006/007: independent R/S, unspecified configuration and proximal CIP priorities',()=>{
  for(const [id,configuration] of [['reference-R','R'],['reference-S','S'],['reference-unspecified',undefined]]){
    const ref=reference(id),center=ref.graph.atoms.find(a=>a.tetrahedralParity);
    assert.equal(center?.tetrahedralParity,configuration,id);
    if(!center)continue;
    const cip=inspectTetrahedralCipPriorities(ref.graph,center.id,true);
    assert.ok(cip);
    assert.deepEqual(cip.priorities.map(p=>p.sphereAtomicNumbers),[[8,[1]],[6,[7,1,1]],[6,[6,6,6]],[1,[]]]);
    for(const language of ['es','en']){
      const stereo=model(ref,language).steps.find(s=>s.semanticRole==='stereo');
      assert.ok(stereo);
      const fragments=[stereo.fragments,...stereo.fragments?.additionalFragments??[]].filter(Boolean);
      assert.ok(fragments.some(f=>f.kind==='stereo'&&f.text==='1'+configuration&&f.atomIds?.includes(center.id)));
    }
    const wrong=cases.find(c=>c.id===(configuration==='R'?'reference-S':'reference-R'));
    assert.notEqual(reconcileSystematicName(ref.graph,wrong.name)?.status,'FULL');
  }
  const unspecified=reference('reference-unspecified');
  assert.ok(!unspecified.derivation.components.some(c=>c.id.startsWith('stereo-')));
});
test('MHG-006: verified stereo intervals outrank enclosing groups without ambiguous text matching',()=>{
  const name='4-[(1R)-1-hydroxyethyl]benzene';
  const parts=buildReasoningNameLinkParts(name,{
    '04':{text:'[(1R)-1-hydroxyethyl]',start:2,kind:'substituent',label:'group',semanticId:'group-0',atomIds:[1,2]},
    '05':{text:'1R',start:4,kind:'stereo',label:'stereo',semanticId:'stereo-descriptor:stereo-1',atomIds:[7]},
  },[{number:'04'},{number:'05'}]);
  assert.equal(parts.map(p=>p.text).join(''),name);
  assert.equal(parts.find(p=>p.text==='1R')?.stepNumber,'05');
  assert.deepEqual(parts.find(p=>p.text==='1R')?.atomIds,[7]);
  const ambiguous=buildReasoningNameLinkParts('1R,1R',{'05':{text:'1R',kind:'stereo',label:'stereo',semanticId:'stereo:rs'}},[{number:'05'}]);
  assert.ok(ambiguous.every(p=>!p.stepNumber));
});
test('verified cases preserve real graph targets and bilingual names',()=>{
  for(const item of cases){
    const imported=moleculeFromSmiles(item.smiles);assert.ok(imported.ok,item.id);
    const graph=imported.molecule,derivation=reconcileSystematicName(graph,item.name);
    if(derivation?.status!=='FULL')continue;
    for(const language of ['es','en']){
      const result=model({item,graph,derivation},language);
      assert.ok(result.steps.length,item.id);
      for(const step of result.steps)for(const target of Object.values(step.fragmentTargets)){
        assert.ok(target.atomIds.every(id=>graph.atoms.some(a=>a.id===id)),item.id);
        assert.ok(target.bondIds.every(([a,b])=>graph.bonds.some(([x,y])=>x===a&&y===b||x===b&&y===a)),item.id);
      }
    }
  }
});
test('MHG-001: incomplete local mixed-hydroxy names require verified external evidence',async()=>{
  const server=await createServer({configFile:false,logLevel:'error',appType:'custom',server:{middlewareMode:true,hmr:false}});
  try{
    const {analyzeMolecule,externalCandidateNeedsNeutralLocalName}=await server.ssrLoadModule('/app/page.tsx');
    for(const id of ['reference-R','reference-S','reference-unspecified','mixed-hydroxy','adrenaline','noradrenaline']){
      const graph=moleculeFromSmiles(cases.find(c=>c.id===id).smiles).molecule;
      assert.equal(externalCandidateNeedsNeutralLocalName(graph,analyzeMolecule(graph)),true,id);
    }
    const phenol=moleculeFromSmiles('Oc1ccccc1').molecule;
    assert.equal(externalCandidateNeedsNeutralLocalName(phenol,analyzeMolecule(phenol)),false);
  }finally{await server.close();}
});
