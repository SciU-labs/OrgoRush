import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { evaluateFixtures } from "./diagnostic.mjs";
import { externalRows, revision } from "./external.mjs";

const root = fileURLToPath(new URL("../../",import.meta.url));
const base = "d155612acd74c30ba2f5ed13546ac63e7dbc5c4f";
const git = (...args) => execFileSync("git",args,{cwd:root,encoding:"utf8"}).trim();
const read = path => JSON.parse(readFileSync(path,"utf8"));
const { values } = parseArgs({options:{out:{type:"string"},external:{type:"string"}}});
if (!values.out) throw new Error("Provide --out DIRECTORY (external reports belong outside Git)");
const appTree = git("rev-parse","HEAD:app");
git("diff","--exit-code","HEAD","--","app","package-lock.json");
const sourceCommit = appTree === git("rev-parse",base+":app") &&
  git("rev-parse","HEAD:package-lock.json") === git("rev-parse",base+":package-lock.json") ? base : git("rev-parse","HEAD");
const fixtures = read(join(root,"tests/fixtures/cip-advanced/oracle.json"));
const external = values.external ? read(values.external) : null;
if (external && (external.revision !== revision || external.rdkit !== "2025.09.6" ||
    external.records?.length !== 300 || new Set(external.records.map(c=>c.id)).size !== 300))
  throw new Error("Expected the pinned 300-record oracle export");
const cases = external ? external.records : fixtures;
const rows = values.external ? cases.flatMap(externalRows) : evaluateFixtures(fixtures);
const statuses = ["correct-sufficient","correct-incomplete","incorrect-configuration","unresolved","out-of-scope","import-error","unverifiable"];
const counts = Object.fromEntries(statuses.map(status => [status,rows.filter(r=>r.status===status).length]));
const countsByRule = {};
for (const r of rows) {
  for (const rule of r.sourceRules ?? [r.requiredRule ?? "none"]) {
    const entry = countsByRule[rule] ??= {};
    entry[r.status] = (entry[r.status] ?? 0)+1;
  }
}
const invariantFailures = rows.filter(r=>Object.values(r.invariance ?? {}).includes(false)).map(r=>r.id);
const classifications = {};
for (const row of rows) {
  const tags = new Set(row.tags ?? []);
  const depth = row.expectedDepth ?? (row.status === "correct-sufficient" ? row.depth : null);
  if (depth) tags.add("sphere-" + (depth >= 4 ? "4+" : depth));
  else tags.add("depth-unassigned");
  for (const tag of tags) (classifications[tag] ??= new Set()).add(row.id);
}
const classifiedIds = Object.fromEntries(Object.entries(classifications).map(([tag,ids])=>[tag,[...ids].sort()]));
const summary = {sourceCommit,appTree,corpus:values.external ? revision : "OrgoRush fixtures v1",
  structures:cases.length, observations:rows.length,counts,countsByRule,invariantFailures,classificationCounts:Object.fromEntries(Object.entries(classifiedIds).map(([tag,ids])=>[tag,ids.length]))};
const out = resolve(values.out);
mkdirSync(out,{recursive:true});
const save = (name,data) => writeFileSync(join(out,name),data+"\n");
save("classification.json",JSON.stringify(classifiedIds,null,2));
save("summary.json",JSON.stringify(summary,null,2));
save("observations.json",JSON.stringify(rows,null,2));
const cell = value => String(value ?? "—").replaceAll("|","\\|").replaceAll("\n"," ");
const md = ["# CIP diagnostic","",`Engine \`${sourceCommit}\`. Corpus \`${summary.corpus}\`.`,"",
  `${cases.length} structures, ${rows.length} observations. Invariance failures: ${invariantFailures.length}.`,"",
  "| Outcome | Count |","|---|---:|",...Object.entries(counts).map(([k,n])=>`| ${k} | ${n} |`),"",
  "| Case | Unit | Expected | Observed | Proof depth | Outcome | Limitations |","|---|---|---|---|---:|---|---|",
  ...rows.map(r=>"| "+[r.id,r.unit?.join("–"),r.expected,r.obtained,r.depth,r.status,r.limitations.join(" / ")].map(cell).join(" | ")+" |")];
save("report.md",md.join("\n"));
console.log(JSON.stringify(summary));
if (!values.external && fixtures.some((f,i) => f.gate && (rows[i].status !== "correct-sufficient" ||
    !rows[i].invariance || Object.values(rows[i].invariance).includes(false)))) process.exitCode=1;
