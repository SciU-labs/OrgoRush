import test from "node:test";
import assert from "node:assert/strict";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {heteroatomEvidence,heteroatomRoleExplanation} from "../app/heteroatom-pedagogy.ts";
import {hydroxylPresentation} from "../app/hydroxy-pedagogy.ts";
import {reconcileSystematicName,presentValidatedSystematicName} from "../app/validated-name-derivation.ts";
import {buildValidatedPriorityReasoning} from "../app/reasoning-derivation-adapter.ts";
import {deriveStructuralComponents} from "../app/structural-derivation.ts";
import {primary} from "./fixtures/a3-hf2-cases.mjs";
const graph=s=>{const r=moleculeFromSmiles(s);assert.ok(r.ok,r.error);return r.molecule};
const roles=s=>heteroatomEvidence(graph(s));
test("functional oxygen roles follow connectivity",()=>{
 const acid=graph("CC(=O)O"), ester=graph("CC(=O)OCC");
 assert.deepEqual(heteroatomEvidence(acid).map(r=>r.role),["carboxyl"]);
 assert.equal(hydroxylPresentation(acid.atoms.map(a=>a.id),acid,[],"es"),undefined);
 const r=heteroatomEvidence(ester)[0];
 assert.equal(r.role,"ester");
 const oxy=r.atomIds.filter(id=>ester.atoms.find(a=>a.id===id)?.element==="O");
 assert.equal(oxy.length,2);
 assert.deepEqual(oxy.map(id=>ester.bonds.filter(([a,b])=>a===id||b===id).length).sort(),[1,2]);
 assert.equal(roles("CC(=O)NC")[0].role,"amide");
 assert.equal(roles("Oc1ccccc1")[0].role,"phenolic-hydroxyl");
 assert.equal(roles("CCO")[0].role,"hydroxyl");
});
test("actual ether and amine attachment atoms are verified",()=>{
 const g=graph("CCOC"),parent=g.atoms.filter(a=>a.element==="C").slice(0,2).map(a=>a.id);
 const r=heteroatomEvidence(g,parent).find(r=>r.role==="ether");
 assert.ok(r.attachment);
 assert.equal(g.atoms.find(a=>a.id===r.attachment.joining).element,"O");
 assert.equal(roles("CCCN(C)CC")[0].role,"amine");
 assert.equal(roles("n1ccccc1")[0].role,"ring-nitrogen");
 assert.deepEqual(roles("O1CCNCC1").map(r=>r.role).sort(),["ring-nitrogen","ring-oxygen"]);
});
test("nitro is one charged group with two oxygens and a C–N attachment",()=>{
 const g=graph("Oc1ccc([N+](=O)[O-])cc1"),rs=heteroatomEvidence(g);
 const nitro=rs.filter(r=>r.role==="nitro");assert.equal(nitro.length,1);
 const n=nitro[0];assert.equal(g.atoms.find(a=>a.id===n.center).charge,1);
 assert.ok(n.atomIds.some(id=>g.atoms.find(a=>a.id===id).charge===-1));
 assert.equal(n.atomIds.filter(id=>g.atoms.find(a=>a.id===id).element==="O").length,2);
 assert.match(heteroatomRoleExplanation(n,"en"),/resonance/);
 assert.equal(rs.filter(r=>r.role==="hydroxyl").length,0);
});
test("verified amide and halogen controls retain graph targets in both languages",()=>{
 for(const [,smiles,name] of [primary[2],primary[8],primary[10],primary[11]]){
  const g=graph(smiles),d=reconcileSystematicName(g,name);assert.equal(d?.status,"FULL");
  for(const language of ["en","es"]){
   const m=buildValidatedPriorityReasoning({graph:g,derivation:d,language,activeName:presentValidatedSystematicName(d,language).name,profile:"blue-book-2013"});
   assert.ok(m.steps.length);
   for(const s of m.steps)for(const t of Object.values(s.fragmentTargets)){
    assert.ok(t.atomIds.every(id=>g.atoms.some(a=>a.id===id)));
    assert.ok(t.bondIds.every(([a,b])=>g.bonds.some(([x,y])=>x===a&&y===b||x===b&&y===a)));
   }
  }
 }
});
test("classification survives atom renumbering and rejects charged oxygen as hydroxyl",()=>{
 const g=graph("Oc1ccc([N+](=O)[O-])cc1"),map=new Map(g.atoms.map(a=>[a.id,a.id*17+100]));
 const perm={atoms:g.atoms.map(a=>({...a,id:map.get(a.id)})).reverse(),bonds:g.bonds.map(([a,b,o])=>[map.get(b),map.get(a),o]).reverse(),
  rings:g.rings.map(r=>({...r,atomIds:r.atomIds.map(id=>map.get(id))}))};
 assert.deepEqual(heteroatomEvidence(perm).map(r=>r.role).sort(),["nitro","phenolic-hydroxyl"]);
 const charged=structuredClone(g);charged.atoms.find(a=>a.element==="O"&&!a.charge).charge=-1;
 assert.equal(heteroatomEvidence(charged).filter(r=>r.role==="phenolic-hydroxyl").length,0);
});
test("aromatic ring nitrogen is not inferred to be a tertiary amine",()=>{
 const g=graph(primary[11][1]);
 const structural=deriveStructuralComponents(g,primary[11][2]);
 assert.ok(!structural.components.some(c=>c.kind==="amine fragment"&&/tertiary amine|amina terciaria/i.test(c.evidence+" "+c.evidenceEs)));
 assert.ok(structural.components.some(c=>c.kind==="ringSystem"));
});
