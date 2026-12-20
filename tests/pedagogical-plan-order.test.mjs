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
