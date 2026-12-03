import test from "node:test";
import assert from "node:assert/strict";
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { reconcileSystematicName } from "../app/validated-name-derivation.ts";
import { buildValidatedPriorityReasoning } from "../app/reasoning-derivation-adapter.ts";
import { adaptPurineEvidence } from "../app/purine-pedagogy-adapter.ts";
import { purineCases } from "./fixtures/purine-derivation.mjs";

test("amide rationale requires a carbonyl directly attached to nitrogen",()=>{
  const graph=moleculeFromSmiles("CC(=O)Nc1ccc(O)cc1").molecule;
  const name="N-(4-hydroxyphenyl)acetamide",derivation=reconcileSystematicName(graph,name);
  const reasoning=buildValidatedPriorityReasoning({graph,derivation,language:"en",activeName:name});
  assert.ok(reasoning.steps.some(s=>s.advancedExplanation?.includes("C(=O)–N connection identifies the amide")));
  const changed=structuredClone(graph);
  const suffix=derivation.components.find(c=>c.role==="suffix");
  const carbon=suffix.atomIds.find(id=>changed.bonds.some(([a,b,o])=>o===2 && (a===id||b===id)));
  changed.bonds=changed.bonds.filter(([a,b])=>!((a===carbon&&changed.atoms.find(x=>x.id===b)?.element==="N")||(b===carbon&&changed.atoms.find(x=>x.id===a)?.element==="N")));
  const altered=buildValidatedPriorityReasoning({graph:changed,derivation,language:"en",activeName:name});
  assert.ok(!altered.steps.some(s=>s.advancedExplanation?.includes("C(=O)–N connection identifies the amide")));
});

test("purine carbonyl explanation preserves heterocyclic context",()=>{
  const sample=purineCases.find(c=>c.common==="caffeine");
  const graph=moleculeFromSmiles(sample.smiles).molecule,derivation=reconcileSystematicName(graph,sample.name);
  const adaptation=adaptPurineEvidence(graph,derivation);
  const oxo=adaptation.decisions.find(d=>d.id==="purine.oxo");
  assert.deepEqual(oxo.locants,[2,6]);
  assert.match(oxo.explanation.en,/Each carbonyl carbon remains in the fused ring system/);
  const altered=structuredClone(graph);
  altered.bonds=altered.bonds.filter(([a,b,order])=>!(order===2 && oxo.atomIds.includes(a)&&oxo.atomIds.includes(b)));
  const stale = adaptPurineEvidence(altered,derivation);
  assert.ok(!stale?.decisions.some(d=>["purine.oxo","purine.assembly"].includes(d.id)));
});
