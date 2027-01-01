import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { reconcileSystematicName, presentValidatedSystematicName } from "../app/validated-name-derivation.ts";
import { buildValidatedPriorityReasoning } from "../app/reasoning-derivation-adapter.ts";
import { writeFile } from "node:fs/promises";

const fixtures = [
  ["ibuprofen", "CC(C)Cc1ccc(C(C)C(=O)O)cc1", "2-[4-(2-methylpropyl)phenyl]propanoic acid"],
  ["metoprolol", "COCCc1ccc(OCC(O)CNC(C)C)cc1", "1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol"],
];
const records = [];
for (const [id, smiles, name] of fixtures) {
  const graph = moleculeFromSmiles(smiles).molecule;
  const proof = reconcileSystematicName(graph, name);
  if (proof?.status !== "FULL") throw new Error("Unreconciled " + id);
  for (const language of ["en", "es"]) {
    const activeName = presentValidatedSystematicName(proof, language).name;
    const derivation = reconcileSystematicName(graph, activeName) ?? proof;
    const model = buildValidatedPriorityReasoning({graph, derivation, activeName, language, profile:"blue-book-2013"});
    records.push({id, language, activeName, coverage:model.coverage ?? null,
      decisions:model.coverageDecisions ?? model.pedagogicalDecisions ?? [],
      steps:model.steps.map(s=>({number:s.number,title:s.title,componentIds:s.componentIds,
        decisionIds:s.decisionIds,primaryDecisionIds:s.primaryDecisionIds,explanation:s.explanation}))});
  }
}
if (process.env.ORGORUSH_COVERAGE_OUTPUT)
  await writeFile(process.env.ORGORUSH_COVERAGE_OUTPUT, JSON.stringify(records,null,2)+"\n");
if (process.env.ORGORUSH_COVERAGE_SUMMARY) {
  const summary=records.map(({id,language,activeName,coverage,decisions})=>({
    id,language,activeName,coverage:coverage?.coverage,causes:coverage?.causes,
    components:coverage?.componentCoverage.map(item=>{
      const component=coverage.inventory.components.find(c=>c.id===item.componentId);
      return {...item,scope:component.numberingScope,locants:component.locants,
        atomIds:component.atomIds,bondIds:component.bondIds,span:[component.start,component.end]};
    }),
    composition:decisions.filter(d=>d.id.startsWith("substituent-composition:")||d.id.startsWith("numbering.written:")
      ||d.id==="name.complete-assembly").map(({id,rule,evidenceSource,numberingScope,locants,atomIds,bondIds,dependsOn})=>
      ({id,rule,evidenceSource,numberingScope,locants,atomIds,bondIds,dependsOn})),
  }));
  await writeFile(process.env.ORGORUSH_COVERAGE_SUMMARY,JSON.stringify(summary,null,2)+"\n");
}
if (!process.env.ORGORUSH_COVERAGE_OUTPUT && !process.env.ORGORUSH_COVERAGE_SUMMARY)
  console.log(JSON.stringify(records,null,2));
