import assert from 'node:assert/strict';
import {test} from 'node:test';
import {purineCases,purineReferences,purineOpsin} from './fixtures/purine-derivation.mjs';
import {generalizationCases} from './fixtures/generalized-derivation.mjs';
import {recognizePurineParent,parsePurineSyntax,parsePurineFamily} from '../app/purine-derivation.ts';
import {moleculeFromSmiles,inspectSmilesStructure,moleculeToSmiles} from '../app/openchemlib-adapter.ts';
import {presentValidatedSystematicName,reconcileSystematicName,validatedNameTargets} from '../app/validated-name-derivation.ts';
import {mapStructuralRegions,deriveStructuralComponents} from '../app/structural-derivation.ts';
import {adaptPurineEvidence} from '../app/purine-pedagogy-adapter.ts';
import {buildValidatedPriorityReasoning} from '../app/reasoning-derivation-adapter.ts';
const graph=s=>{const r=moleculeFromSmiles(s);assert.equal(r.ok,true,r.error);return r.molecule;};
const sorted=xs=>[...xs].sort((a,b)=>a-b);
const component=(model,id)=>model.components.find(c=>c.id===id);

for(const f of purineCases){
  test(`FULL retained numbering, H and exact semantic regions: ${f.common}`,()=>{
    const g=graph(f.smiles),parent=recognizePurineParent(g),model=reconcileSystematicName(g,f.name);
    assert.equal(model?.status,'FULL');assert.equal(model.name,f.name);assert.equal(model.parentSystem,'purine');
    assert.deepEqual(parent.atomIds,f.parent);assert.deepEqual(model.parentAtomIds,f.parent);
    assert.deepEqual(parent.numbering,f.parent.map((id,i)=>[id,i+1]));
    assert.deepEqual(parent.fusionAtomIds,[f.parent[3],f.parent[4]]);
    assert.deepEqual(parent.nitrogenIds,[1,3,7,9].map(p=>f.parent[p-1]));
    assert.deepEqual(parent.hydrogens.filter(([id,h])=>h&&parent.nitrogenIds.includes(id)).map(([id])=>f.parent.indexOf(id)+1),f.nh);
    const methyl=component(model,'purine-methyl'),oxo=component(model,'purine-oxo');
    assert.deepEqual(sorted(methyl?.atomIds??[]),sorted(f.methyl.map(([,id])=>id)));
    assert.deepEqual(methyl?.numbering??[],f.methyl.map(([p])=>[f.parent[p-1],p]));
    assert.deepEqual(methyl?.bondIds??[],f.methyl.map(([p,id])=>[f.parent[p-1],id]));
    assert.deepEqual(sorted(oxo?.atomIds??[]),sorted(f.oxo.flatMap(([p,id])=>[f.parent[p-1],id])));
    assert.equal(component(model,'parent').bondIds.length,10);
    assert.deepEqual(component(model,'purine-fusion').bondIds,[[f.parent[3],f.parent[4]]]);
    assert.deepEqual(component(model,'purine-nitrogens').atomIds,[1,3,7,9].map(p=>f.parent[p-1]));
    const targets=validatedNameTargets(model);
    for(const c of model.components){
      assert.equal(f.name.slice(c.start,c.end),c.text);
      assert.deepEqual(targets[c.id].atomIds,c.atomIds);assert.deepEqual(targets[c.id].locants,c.numbering);
      for(const [a,b] of c.bondIds)assert.ok(g.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x));
    }
    assert.equal(deriveStructuralComponents(g,f.name).status,'PARTIAL','structural-only evidence never claims full naming');
    assert.equal(inspectSmilesStructure(f.smiles).formula,f.formula);
    const exported=moleculeToSmiles(g);assert.equal(exported.ok,true);
    assert.equal(reconcileSystematicName(graph(exported.smiles),f.name)?.status,'FULL');
  });
  test(`locants survive reversed IDs, storage, edge order and rotated drawing: ${f.common}`,()=>{
    const g=graph(f.smiles),ids=new Map(g.atoms.map((a,i)=>[a.id,1000+(g.atoms.length-i)*37]));
    const defaultCarbon=structuredClone(g);for(const a of defaultCarbon.atoms)if(a.element==='C')delete a.element;
    assert.deepEqual(recognizePurineParent(defaultCarbon).numbering,f.parent.map((id,i)=>[id,i+1]),'omitted element means carbon in the editor graph');
    assert.equal(reconcileSystematicName(defaultCarbon,f.name)?.status,'FULL');
    for(const angle of [0,Math.PI/2,2.17]){
      const changed={atoms:g.atoms.map(a=>({...a,id:ids.get(a.id),x:a.x*Math.cos(angle)-a.y*Math.sin(angle),y:a.x*Math.sin(angle)+a.y*Math.cos(angle)})).reverse(),
        bonds:g.bonds.map(([a,b,o])=>[ids.get(b),ids.get(a),o]).reverse(),rings:[]};
      const m=reconcileSystematicName(changed,f.name);assert.equal(m?.status,'FULL');
      assert.deepEqual(m.parentAtomIds,f.parent.map(id=>ids.get(id)));
      assert.deepEqual(recognizePurineParent(changed).numbering,f.parent.map((id,i)=>[ids.get(id),i+1]));
    }
  });
}

for(const f of purineReferences.filter(r=>r.query!=='oxypurinol'))test(`independent PubChem generalization: ${f.query}`,()=>{
  assert.ok(f.SMILES&&f.IUPACName);const g=graph(f.SMILES),model=reconcileSystematicName(g,f.IUPACName);
  assert.equal(model?.status,'FULL');assert.equal(inspectSmilesStructure(f.SMILES).formula,f.MolecularFormula);
  for (const language of ['en','es']) {
    const activeName = presentValidatedSystematicName(model,language).name;
    const {coverage,steps} = buildValidatedPriorityReasoning({graph:g,derivation:model,language,activeName});
    assert.equal(activeName,f.IUPACName,'both explanations use the reconciled spelling');
    assert.equal(coverage.coverage,'complete',coverage.causes.join(', '));
    assert.ok(steps.at(-1).decisionIds.includes('purine.assembly'));
    assert.ok(steps.at(-1).explanation.includes(f.IUPACName));
  }
});

// A second independent numbered graph from OPSIN CML, retaining explicit H
// counts for comparison. This is reference data, never a production parser.
function cmlReference(cml){
  const atoms=[],expected=[],hydrogens=new Set();
  for(const m of cml.matchAll(/<atom\b([^>]*?)(?:\/>|>([\s\S]*?)<\/atom>)/g)){
    const id=Number(/\bid="a(\d+)"/.exec(m[1])?.[1]),element=/elementType="([A-Za-z]+)"/.exec(m[1])?.[1];
    if(element==='H'){hydrogens.add(id);continue;}
    atoms.push({id,element,x:0,y:0});const p=/<label value="([1-9])"/.exec(m[2]??'');if(p)expected.push([id,Number(p[1])]);
  }
  const all=[...cml.matchAll(/<bond\b[^>]*atomRefs2="a(\d+) a(\d+)" order="([SDT])"/g)].map(m=>[Number(m[1]),Number(m[2]),{S:1,D:2,T:3}[m[3]]]);
  const bonds=all.filter(([a,b])=>!hydrogens.has(a)&&!hydrogens.has(b));
  const nh=expected.filter(([id])=>all.some(([a,b])=>a===id&&hydrogens.has(b)||b===id&&hydrogens.has(a))).map(([id])=>id);
  // OPSIN also numbers each separate methyl fragment from 1. Only the
  // nine multiply connected parent atoms carry the retained ring locants.
  const parentLocants=expected.filter(([id])=>bonds.filter(([a,b])=>a===id||b===id).length>=2).sort((a,b)=>a[1]-b[1]);
  assert.deepEqual(parentLocants.map(([,p])=>p),[1,2,3,4,5,6,7,8,9]);
  return {graph:{atoms,bonds},expected:parentLocants,nh};
}
for(const f of purineOpsin.filter(r=>r.status==='SUCCESS'))test(`OPSIN CML locants, explicit H and graph reconciliation: ${f.name}`,()=>{
  const cml=cmlReference(f.cml),p=recognizePurineParent(cml.graph);
  assert.ok(p);assert.deepEqual(p.numbering,cml.expected);
  assert.deepEqual(p.hydrogens.filter(([id,h])=>h&&p.nitrogenIds.includes(id)).map(([id])=>id).sort(),cml.nh.filter(id=>p.nitrogenIds.includes(id)).sort());
  assert.ok(mapStructuralRegions(cml.graph,graph(f.smiles),[]));
  const m=reconcileSystematicName(cml.graph,f.name);
  if(f.name==='3,7-dihydropurine-2,8-dione')assert.equal(m,null,'implicit indicated-H priority remains outside this finite grammar');
  else {
    assert.equal(m?.status,'FULL');
    const {decisions,plan} = adaptPurineEvidence(cml.graph,m);
    const decision = id => decisions.find(d=>d.id===id);
    const {coverage} = buildValidatedPriorityReasoning({graph:cml.graph,derivation:m,language:'en'});
    assert.equal(coverage.coverage,'complete',coverage.causes.join(', '));
    assert.deepEqual(decision('purine.numbering').locants,cml.expected.map(([,locant])=>locant));
    assert.deepEqual(decision('purine.numbering').atomIds,cml.expected.map(([id])=>id));
    assert.equal(decision('purine.numbering').componentBindings.length,0,'a parent map alone cannot justify a written locant');

    const parent = new Map(cml.expected);
    const externalBonds = cml.graph.bonds.flatMap(([a,b,order]) => {
      if (parent.has(a) === parent.has(b)) return [];
      const [site,external] = parent.has(a) ? [a,b] : [b,a];
      return [{site,external,order,element:cml.graph.atoms.find(atom=>atom.id===external).element}];
    });
    for (const [kind,element,order,word] of [['methyl','C',1,'methyl'],['oxo','O',2,'one']]) {
      const groups = externalBonds.filter(b=>b.element===element && b.order===order).sort((a,b)=>parent.get(a.site)-parent.get(b.site));
      if (!groups.length) {
        assert.equal(decision('purine.'+kind),undefined);
        continue;
      }
      const locants = decision(`purine.${kind}.locants`);
      assert.deepEqual(locants.locants,groups.map(b=>parent.get(b.site)));
      assert.deepEqual(locants.bondIds,groups.map(b=>[b.site,b.external]));
      assert.deepEqual(decision('purine.'+kind).nameFragments,[word]);
      const multiplier = decision(`purine.${kind}.multiplier`);
      assert.deepEqual(multiplier?.nameFragments ?? [],groups.length>1 ? [['','','di','tri','tetra'][groups.length]] : []);
      if (multiplier) assert.deepEqual(multiplier.bondIds,locants.bondIds);
    }

    const hydro = /([1-9](?:,[1-9])*)-(?:di|tetra)hydro/.exec(f.name)?.[1].split(',').map(Number) ?? [];
    const indicated = [...f.name.matchAll(/([1-9])H/g)].map(match=>Number(match[1]));
    const implicit = cml.expected.filter(([id,p]) => cml.nh.includes(id) && [1,3,7,9].includes(p)
      && !hydro.includes(p) && !indicated.includes(p)).map(([,p])=>p);
    assert.deepEqual(decision('purine.implicit-h')?.locants??[],implicit);
    for (const [kind,positions] of [['hydro',hydro],['indicated',indicated]]) {
      const hydrogen = decision('purine.'+kind);
      assert.deepEqual(hydrogen?.locants??[],positions);
      for (const pos of positions) {
        const atom = cml.expected.find(([,locant])=>locant===pos)[0];
        assert.ok(hydrogen.atomIds.includes(atom));
        for (const [a,b] of cml.graph.bonds.filter(([a,b])=>a===atom||b===atom))
          assert.ok(hydrogen.bondIds.some(([x,y])=>a===x&&b===y||a===y&&b===x));
        const replaced = externalBonds.some(b=>b.site===atom && b.element==='C');
        assert.equal(cml.nh.includes(atom),!replaced);
        if (replaced) {
          assert.ok(hydrogen.dependsOn.includes('purine.methyl'));
          assert.match(hydrogen.why.en,new RegExp(`Methyl replaces the parent H at .*N${pos}`));
        }
      }
    }
    const stem = decision('name.parent-stem');
    assert.equal(stem?.result, f.name.endsWith('-one') ? 'purin' : undefined);
    const assembly = decision('purine.assembly');
    assert.ok(coverage.componentCoverage.filter(c=>c.componentId!=='name.assembly')
      .every(c=>c.decisionIds.some(id=>assembly.dependsOn.includes(id))));
    assert.deepEqual(plan.at(-1).componentIds,[],'assembly adds no duplicate visual controls');
  }
});

test('a stale proof cannot transfer written locants, functional bonds or hydrogen sites to another structure',()=>{
  const caffeine = purineCases[2], g = graph(caffeine.smiles);
  const proof = reconcileSystematicName(g,caffeine.name);
  const isAssembled = (structure, model) => adaptPurineEvidence(structure,model)?.decisions.some(d=>d.id==='purine.assembly');
  for (const wrong of ['1,3,9-trimethylpurine-2,6-dione','1,3,7-trimethylpurine-2,8-dione']) {
    assert.equal(reconcileSystematicName(g,wrong),null);
    assert.ok(!isAssembled(g,{...proof,name:wrong}));
  }
  const extra = structuredClone(g);
  const c8 = caffeine.parent[7];
  const methylCarbon = Math.max(...extra.atoms.map(atom=>atom.id))+1;
  extra.atoms.push({id:methylCarbon,element:'C',x:0,y:0});
  extra.bonds.push([c8,methylCarbon,1]);
  assert.equal(reconcileSystematicName(extra,caffeine.name),null);
  assert.ok(!isAssembled(extra,proof));

  const other = graph(purineReferences.find(r=>r.query==='oxypurinol').SMILES);
  const xanthine = purineCases[1], xanthineProof = reconcileSystematicName(graph(xanthine.smiles),xanthine.name);
  assert.equal(reconcileSystematicName(other,xanthine.name),null);
  assert.equal(adaptPurineEvidence(other,xanthineProof),null);

  const seven = purineOpsin.find(r=>r.name==='3,7-dihydropurine-2,6-dione');
  const nine = purineOpsin.find(r=>r.name==='3,9-dihydropurine-2,6-dione');
  const before = cmlReference(seven.cml), after = cmlReference(nine.cml);
  const ids = new Map(after.expected.map(([id,pos])=>[id,before.expected[pos-1][0]]));
  const spare = before.graph.atoms.filter(a=>a.element==='O').map(a=>a.id);
  for (const atom of after.graph.atoms.filter(a=>a.element==='O')) ids.set(atom.id,spare.shift());
  const sameNumbering = {atoms:after.graph.atoms.map(a=>({...a,id:ids.get(a.id)})),
    bonds:after.graph.bonds.map(([a,b,order])=>[ids.get(a),ids.get(b),order])};
  const stale = adaptPurineEvidence(sameNumbering,reconcileSystematicName(before.graph,seven.name));
  assert.ok(stale?.decisions.some(d=>d.id==='purine.numbering'));
  assert.ok(!stale.decisions.some(d=>['purine.hydro','purine.assembly'].includes(d.id)));
});

test('the retained parent explains the optional omission of 7H without an empty assembly step',()=>{
  const sample = purineCases[0], g = graph(sample.smiles);
  const derivation = reconcileSystematicName(g,'purine');
  assert.equal(derivation?.status,'FULL');
  const {decisions} = adaptPurineEvidence(g,derivation);
  const h = decisions.find(d=>d.rule==='retained-parent-permits-omission-of-7H');
  assert.deepEqual(h.locants,[7]);
  assert.ok(h.atomIds.includes(sample.parent[6]));
  assert.ok(!decisions.some(d=>d.kind==='name-assembly'));
  for (const language of ['en','es']) {
    const {coverage,steps} = buildValidatedPriorityReasoning({graph:g,derivation,language});
    assert.equal(coverage.coverage,'complete');
    assert.ok(steps.some(step=>step.advancedExplanation?.includes('7H')));
  }
});

test('wrong methyl positions, missing oxo and conflicting indicated H never reach FULL',()=>{
  const caffeine=graph(purineCases[2].smiles),theophylline=graph(purineCases[4].smiles);
  assert.equal(reconcileSystematicName(theophylline,purineCases[3].name),null);
  assert.equal(reconcileSystematicName(caffeine,'1,3,9-trimethylpurine-2,6-dione'),null);
  assert.equal(reconcileSystematicName(theophylline,'1,3-dimethyl-9H-purine-2,6-dione'),null);
  assert.equal(reconcileSystematicName(graph(purineCases[0].smiles),'9H-purine'),null);
  assert.equal(reconcileSystematicName(caffeine,'1,3,7-trimethylpurine'),null);
  assert.equal(reconcileSystematicName(caffeine,'1,3,7-trimethylpurine-2,8-dione'),null);
});
test('same-formula oxo isomer and nonpurine constitutional isomer are distinguished',()=>{
  const x=purineCases[1],oxo=purineOpsin.find(f=>f.name==='7,9-dihydro-1H-purine-6,8-dione'),other=purineReferences.find(r=>r.query==='oxypurinol');
  for(const smiles of [oxo.smiles,other.SMILES]){
    assert.equal(inspectSmilesStructure(smiles).formula,x.formula);
    assert.equal(reconcileSystematicName(graph(smiles),x.name),null);
  }
  assert.equal(recognizePurineParent(graph(other.SMILES)),null);
});
test('tautomers retain distinct nitrogen H populations even after aromatic normalization',()=>{
  const seven=graph(purineCases[1].smiles),nine=graph(purineOpsin.find(r=>r.name==='3,9-dihydropurine-2,6-dione').smiles);
  assert.equal(mapStructuralRegions(seven,nine,[]),null);
  assert.equal(reconcileSystematicName(nine,purineCases[1].name),null);
  assert.equal(reconcileSystematicName(seven,'3,9-dihydropurine-2,6-dione'),null);
  assert.equal(reconcileSystematicName(graph('Oc1nc(O)c2[nH]cnc2n1'),purineCases[1].name),null);
});
test('incorrect heteroatoms, connectivity, valence, protonation and isotope metadata fail closed',()=>{
  const f=purineCases[0],g=graph(f.smiles),oxygen=structuredClone(g);oxygen.atoms.find(a=>a.id===f.parent[6]).element='O';
  assert.equal(recognizePurineParent(oxygen),null);assert.equal(reconcileSystematicName(oxygen,f.name),null);
  const connected=structuredClone(g);connected.bonds=connected.bonds.filter(([a,b])=>!(a===1&&b===6||a===6&&b===1));connected.bonds.push([1,4,1]);
  assert.equal(recognizePurineParent(connected),null);assert.equal(reconcileSystematicName(connected,f.name),null);
  const invalid=graph(purineCases[2].smiles);invalid.atoms.push({id:100,element:'C',x:0,y:0});invalid.bonds.push([9,100,1]);
  assert.equal(recognizePurineParent(invalid),null);assert.equal(reconcileSystematicName(invalid,purineCases[2].name),null);
  const charged=structuredClone(g);charged.atoms.find(a=>a.id===f.parent[8]).charge=1;
  assert.equal(reconcileSystematicName(charged,f.name),null);
  const isotope=structuredClone(g);isotope.atoms[0].massNumber=13;assert.equal(reconcileSystematicName(isotope,f.name),null);
});
test('multiplicities, locant syntax, ambiguous H and unsupported reduction stay bounded',()=>{
  for(const n of ['1,3-trimethylpurine-2,6-dione','3,3-dimethylpurine-2,6-dione','7,3-dimethylpurine-2,6-dione','3,7-dimethylpurine-2,2-dione','7,7H-purine','2H-purine','3,7-dihydropurine','4-methyl-7H-purine','3,7-dihydropurine-4,6-dione'])assert.equal(parsePurineSyntax(n),null,n);
  assert.equal(parsePurineFamily('purine-2,8-dione'),null,'two distinct H assignments are not resolved by the editor input');
  assert.equal(parsePurineFamily('purine-6,8-dione'),null);
  assert.equal(parsePurineFamily('3,7-dihydropurine-2,8-dione'),null);
});
test('the accumulated acyclic/aromatic FULL bank is untouched by purine numbering',()=>{
  for(const f of generalizationCases){const g=graph(f.smiles);assert.equal(recognizePurineParent(g),null);assert.equal(reconcileSystematicName(g,f.name)?.status,'FULL');}
});
