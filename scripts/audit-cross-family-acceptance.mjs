import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

// Run with Node 22+ and --experimental-strip-types. An archived checkout can
// supply the before state without changing the working tree.
const root = resolve(process.env.ORGORUSH_AUDIT_ROOT ?? ".");
const load = file => import(pathToFileURL(resolve(root, "app", file)).href);
const [{ moleculeFromSmiles }, { reconcileSystematicName, presentValidatedSystematicName },
  { buildValidatedPriorityReasoning }, { HETEROCYCLE_DEFINITIONS }, { isRetainedMonocyclicParent }] = await Promise.all([
  load("openchemlib-adapter.ts"), load("validated-name-derivation.ts"),
  load("reasoning-derivation-adapter.ts"), load("heterocycle-registry.ts"), load("name-centered-reasoning.ts"),
]);
const cases = [
  ["ibuprofen", "CC(C)Cc1ccc(C(C)C(=O)O)cc1", "2-[4-(2-methylpropyl)phenyl]propanoic acid"],
  ["metoprolol", "COCCc1ccc(OCC(O)CNC(C)C)cc1", "1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol"],
];
const lessons = [];
for (const [id, smiles, name] of cases) {
  const graph = moleculeFromSmiles(smiles).molecule;
  const proof = reconcileSystematicName(graph, name);
  if (proof?.status !== "FULL") throw new Error("Unreconciled " + id);
  for (const language of ["en", "es"]) {
    const activeName = presentValidatedSystematicName(proof, language).name;
    const derivation = reconcileSystematicName(graph, activeName) ?? proof;
    const model = buildValidatedPriorityReasoning({ graph, derivation, activeName, language, profile: "blue-book-2013" });
    lessons.push({ id, language, activeName, coverage: model.coverage?.coverage ?? "unverified",
      writtenLocantAudit:model.coverage?.writtenLocantAudit??[],
      components: derivation.components.map(({ id, role, parentId, text, locant, atomIds, bondIds, numbering,
        internalNumbering,equivalentInternalNumberings,scopedWrittenLocants }) =>
        ({ id, role, parentId, text, locant, atomIds, bondIds, numbering,internalNumbering,
          equivalentInternalNumberings,scopedWrittenLocants })),
      decisions: (model.coverageDecisions ?? model.pedagogicalDecisions ?? []).map(({id, kind, rule, numberingScope, dependsOn, atomIds, bondIds}) =>
        ({id, kind, rule, numberingScope, dependsOn, atomIds, bondIds})),
      stages: model.steps.map(s => ({ number: s.number, title: s.title, role: s.semanticRole,
        components: s.componentIds, decisions: s.decisionIds, primary: s.explanation,
        advanced: s.advancedExplanation ?? "", target: s.target ?? null,
        fragments: Object.entries(s.fragmentTargets).map(([id, target]) => ({
          id, atomIds: target.atomIds, bondIds: target.bondIds, locants: target.locants,
        })) })) });
  }
}
const registry = HETEROCYCLE_DEFINITIONS.map(entry => {
  const graph = moleculeFromSmiles(entry.smiles).molecule;
  const ring = graph.rings?.find(r => r.atomIds.length === entry.size);
  return { id: entry.id, names: entry.name, size: entry.size, kind: entry.kind,
    elements: Object.fromEntries(["C", "N", "O", "S"].map(element => [element,
      ring?.atomIds.filter(id => (graph.atoms.find(a => a.id === id)?.element ?? "C") === element).length ?? 0])),
    namingClass: isRetainedMonocyclicParent(entry.id) ? "retained" : "systematic Hantzsch–Widman",
    acceptance: "Registry graph; see browser observations and acceptance notes for rendered evidence." };
});
const destination = process.env.ORGORUSH_AUDIT_OUTPUT;
if (!destination) throw new Error("Set ORGORUSH_AUDIT_OUTPUT to the review directory");
await mkdir(destination, { recursive: true });
await writeFile(resolve(destination, "lessons.json"), JSON.stringify(lessons, null, 2) + "\n");
await writeFile(resolve(destination, "registry.json"), JSON.stringify(registry, null, 2) + "\n");
