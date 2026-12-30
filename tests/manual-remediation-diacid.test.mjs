import assert from "node:assert/strict";
import { test } from "node:test";
import { parseMultifunctionalFamily } from "../app/multifunctional-family.ts";

test("diacid parent explanations connect the carbon count and both carboxyl carbons to the root", () => {
  for (const [language, name, count, root] of [
    ["es", "ácido butanodioico", 4, "but"],
    ["en", "butanedioic acid", 4, "but"],
    ["es", "ácido pentanodioico", 5, "pent"],
    ["en", "pentanedioic acid", 5, "pent"],
  ]) {
    const family = parseMultifunctionalFamily(name, language);
    assert.ok(family, name);
    const parent = family.components.find(component => component.role === "parent");
    const explanation = language === "es" ? parent.explanationEs : parent.explanation;
    assert.match(explanation, new RegExp(String(count)));
    assert.ok(explanation.includes(root + "-"));
    assert.ok(explanation.includes(root + "an-"));
    assert.match(explanation, /carbox/i);
    assert.equal(parent.atomIds.length, count);
  }
});
