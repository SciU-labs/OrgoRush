import test from "node:test";
import assert from "node:assert/strict";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {reconcileSystematicName,presentValidatedSystematicName} from "../app/validated-name-derivation.ts";
import {buildPedagogicalNameInventory} from "../app/pedagogical-name-inventory.ts";
import {buildValidatedPriorityReasoning} from "../app/reasoning-derivation-adapter.ts";
import {deriveSubstituentCompositionDecisions,projectSubstituentCompositionDecisions}
  from "../app/substituent-composition-pedagogy.ts";

const cases=[
  ["CCN(CC)CC(=O)Nc1c(C)cccc1C","2-(diethylamino)-N-(2,6-dimethylphenyl)acetamide"],
  ["CNCCC(c1ccccc1)Oc1ccc(C(F)(F)F)cc1","N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine"],
];
const ids=xs=>[...xs].sort((a,b)=>a-b);
const edges=xs=>xs.map(([a,b])=>[Math.min(a,b),Math.max(a,b)].join(":")).sort();
for(const [smiles,name] of cases)for(const language of ["en","es"])test(
  `composition bindings use independently reconciled active components: ${name} ${language}`,()=>{
  const graph=moleculeFromSmiles(smiles).molecule,source=reconcileSystematicName(graph,name);
  const activeName=presentValidatedSystematicName(source,language).name;
  const localized=reconcileSystematicName(graph,activeName);
  assert.ok(localized);
  const inventory=buildPedagogicalNameInventory(localized,graph);
  assert.deepEqual(inventory.limitations,[]);
  const model=buildValidatedPriorityReasoning({graph,derivation:source,activeName,language,profile:"blue-book-2013"});
  const decisions=model.pedagogicalDecisions.filter(d=>d.family==="substituent-composition");
  assert.ok(decisions.length>=3);
  const byId=new Map(inventory.components.map(c=>[c.id,c]));
  for(const decision of decisions){
    assert.equal(decision.verification,"verified");
    assert.ok(decision.componentBindings.length);
    const canonical=source.components.find(c=>`substituent-composition:${c.id}`===decision.id);
    assert.ok(canonical);
    const identity=decision.componentBindings.map(b=>{
      const c=byId.get(b.id);
      assert.ok(c,`missing active binding ${b.id}`);
      assert.deepEqual([b.start,b.end,b.aspect,b.numberingScope],[c.start,c.end,c.aspect,c.numberingScope]);
      assert.equal(activeName.slice(b.start,b.end),c.text);
      return c;
    }).find(c=>c.aspect==="identity" && c.role===canonical.role
      && JSON.stringify(ids(c.atomIds))===JSON.stringify(ids(canonical.atomIds)));
    assert.ok(identity,"the decision must bind its own chemical component");
    assert.deepEqual(edges(identity.bondIds),edges(canonical.bondIds));
    assert.ok(identity.atomIds.every(id=>decision.atomIds.includes(id)));
    assert.ok(decision.dependsOn.every(id=>decisions.some(d=>d.id===id)));
  }
  if(name.includes("diethylamino") && language==="es"){
    const n=decisions.flatMap(d=>d.componentBindings).map(b=>byId.get(b.id))
      .find(c=>c.aspect==="locants"&&c.locants.includes("N"));
    assert.ok(n);
    assert.equal(activeName.slice(n.start,n.end),"N");
    assert.equal(n.id,"branch-16.locants");
  }
});
test("unreconciled localized names cannot publish verified composition bindings",()=>{
  const graph=moleculeFromSmiles("CC(=O)Nc1ccc(O)cc1").molecule;
  const source=reconcileSystematicName(graph,"N-(4-hydroxyphenyl)acetamide");
  const activeName=presentValidatedSystematicName(source,"es").name;
  assert.equal(reconcileSystematicName(graph,activeName),null);
  const model=buildValidatedPriorityReasoning({graph,derivation:source,activeName,language:"es",profile:"blue-book-2013"});
  assert.equal(model.coverage.coverage,"unverified");
  assert.ok(!(model.pedagogicalDecisions??[]).some(d=>d.family==="substituent-composition"));
  const wrong=buildValidatedPriorityReasoning({graph,derivation:source,activeName:"acetamida",language:"es",profile:"blue-book-2013"});
  assert.equal(wrong.coverage.coverage,"unverified");
  assert.deepEqual(wrong.steps,[]);
});
test("projection rejects incorrect semantic correspondence and corrupted localized intervals",()=>{
  const graph=moleculeFromSmiles(cases[0][0]).molecule,source=reconcileSystematicName(graph,cases[0][1]);
  const localized=reconcileSystematicName(graph,presentValidatedSystematicName(source,"es").name);
  const sourceInventory=buildPedagogicalNameInventory(source,graph),localizedInventory=buildPedagogicalNameInventory(localized,graph);
  const decisions=deriveSubstituentCompositionDecisions({graph,derivation:source,inventory:sourceInventory,
    profile:"blue-book-2013",language:"es"});
  const componentIds=new Map(source.components.map(c=>[c.id,c.id==="branch-17"?"branch-16":
    c.id.startsWith("branch-17-")?c.id.replace("branch-17-","branch-16-"):c.id]));
  const project=(mapping,inventory)=>projectSubstituentCompositionDecisions({graph,source,localized,sourceInventory,
    localizedInventory:inventory,componentIds:mapping,decisions,profile:"blue-book-2013",language:"es"});
  assert.equal(project(componentIds,localizedInventory).length,decisions.length);
  const wrong=new Map(componentIds);
  wrong.set("branch-17","branch-0");
  assert.ok(!project(wrong,localizedInventory).some(d=>d.id==="substituent-composition:branch-17"));
  const corrupted=structuredClone(localizedInventory);
  corrupted.components.find(c=>c.id==="branch-16.locants").start--;
  assert.ok(!project(componentIds,corrupted).some(d=>d.id==="substituent-composition:branch-17"));
});
