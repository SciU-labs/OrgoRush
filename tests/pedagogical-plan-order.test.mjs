import test from "node:test";
import assert from "node:assert/strict";
import { orderPedagogicalPlan, renderPedagogicalDecisionPlan } from "../app/pedagogical-decision-model.ts";

const decision = (id, dependsOn = []) => ({id, kind:"substituent-recognition", family:"test", rule:"verified",
  evidenceSource:"mapped graph", atomIds:[1], bondIds:[], locants:[], result:id,
  explanation:{en:id,es:id}, nameFragments:[], dependsOn, verification:"verified"});
const group = (id, decisionIds, detailDecisionIds = []) => ({id,title:{en:id,es:id},decisionIds,detailDecisionIds,componentIds:[id]});

test("prerequisites reorder whole stages and the internal order in both languages", () => {
  const decisions=[decision("parent"),decision("locant",["parent"]),decision("suffix",["locant"]),decision("name",["suffix"])];
  const plan=[group("assembly",["name"]),group("suffix",["suffix"],["locant"]),group("parent",["parent"])];
  for (const language of ["es","en"]) {
    const output=renderPedagogicalDecisionPlan(decisions,plan,language);
    assert.deepEqual(output.map(step=>step.title),["parent","suffix","assembly"]);
    assert.deepEqual(output[1].decisionIds,["locant","suffix"]);
    assert.deepEqual(output[1].componentIds,["suffix"]);
  }
});

test("missing prerequisites and cycles suppress only dependent stages", () => {
  const decisions=[decision("safe"),decision("orphan",["missing"]),decision("dependent",["orphan"]),
    decision("cycle-a",["cycle-b"]),decision("cycle-b",["cycle-a"])];
  const plan=[group("cycle",["cycle-a","cycle-b"]),group("dependent",["dependent"]),
    group("orphan",["orphan"]),group("safe",["safe"])];
  assert.deepEqual(orderPedagogicalPlan(decisions,plan).map(step=>step.id),["safe"]);
});

test("ambiguous repeated decisions do not provide prerequisite evidence", () => {
  const decisions=[decision("a"),decision("b",["a"]),decision("safe")];
  const plan=[group("a1",["a"]),group("a2",["a"]),group("b",["b"]),group("safe",["safe"])];
  assert.deepEqual(orderPedagogicalPlan(decisions,plan).map(step=>step.id),["safe"]);
});
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { reconcileSystematicName } from "../app/validated-name-derivation.ts";
import { adaptNaphthaleneEvidence } from "../app/fused-ring-pedagogy-adapters.ts";

test("reversed real fused-ring plans recover dependency order and graph targets", () => {
  for (const [smiles,name] of [["c1ccc2ccccc2c1","naphthalene"],
    ["Cc1ccc2ccccc2c1","2-methylnaphthalene"], ["Oc1ccc2ccccc2c1","naphthalen-2-ol"]]) {
    const graph=moleculeFromSmiles(smiles).molecule;
    const proof=reconcileSystematicName(graph,name);
    assert.equal(proof?.status,"FULL",name);
    const adapted=adaptNaphthaleneEvidence(graph,proof);
    assert.ok(adapted,name);
    const stages=orderPedagogicalPlan(adapted.decisions,[...adapted.plan].reverse());
    const positions=new Map(stages.flatMap((stage,index)=>[...stage.decisionIds,...stage.detailDecisionIds ?? []].map(id=>[id,index])));
    for(const stage of stages) for(const id of [...stage.decisionIds,...stage.detailDecisionIds ?? []]) {
      const item=adapted.decisions.find(d=>d.id===id);
      for(const dependency of item?.dependsOn ?? []) assert.ok(positions.get(dependency)<=positions.get(id),`${name}: ${dependency} precedes ${id}`);
      for(const atom of item?.atomIds ?? []) assert.ok(graph.atoms.some(a=>a.id===atom));
      for(const [a,b] of item?.bondIds ?? []) assert.ok(graph.bonds.some(([x,y])=>x===a&&y===b||x===b&&y===a));
    }
    for(const language of ["es","en"]) assert.equal(renderPedagogicalDecisionPlan(adapted.decisions,stages,language).length,stages.length);
  }
});

test("a blank decision cannot support its dependents, while unrelated evidence remains visible", () => {
  const blank={...decision("blank"),explanation:{en:"",es:""}};
  const decisions=[blank,decision("dependent",["blank"]),decision("safe")];
  const plan=[group("mixed",["blank","dependent","safe"])];
  for(const language of ["en","es"]) {
    const output=renderPedagogicalDecisionPlan(decisions,plan,language);
    assert.deepEqual(output.flatMap(step=>step.decisionIds),["safe"]);
  }
});

test("verified evidence may support a stage without a separate presentation group", () => {
  const decisions=[decision("evidence"),decision("shown",["evidence"])];
  assert.deepEqual(orderPedagogicalPlan(decisions,[group("shown",["shown"])]).map(step=>step.id),["shown"]);
});

test("unpresented blank evidence cannot support a separate stage", () => {
  const blank={...decision("blank"),explanation:{en:"",es:""}};
  assert.deepEqual(orderPedagogicalPlan([blank,decision("child",["blank"])],[group("child",["child"])]),[]);
});
