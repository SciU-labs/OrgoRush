import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { acceptanceCases } from "../tests/fixtures/a3-p-cases.mjs";

const [beforeDir, afterDir, output] = process.argv.slice(2);
if (!beforeDir || !afterDir || !output) throw new Error("Pass baseline directory, candidate directory and Markdown output path.");
const read = async (directory, index) => JSON.parse(await readFile(join(directory, `${index}.json`), "utf8"));
const candidateCommit = await readFile(join(afterDir, "commit.txt"), "utf8").then(value => value.trim()).catch(error => {
  if (error.code !== "ENOENT") throw error;
  return "";
});
const cell = text => String(text).replaceAll("|", "\\|").replaceAll("\n", " ").trim();
const covered = data => data.links.reduce((count, link) => count + link.text.length, 0);
const pair = (before, after) => `${before} → ${after}`;
const quote = text => text.trim().split("\n").map(line => `> ${line.trimEnd()}`.trimEnd()).join("\n");
const rows = [];
const chapters = [];
const sum = { words: [0, 0], primarySteps: [0, 0], primaryControls: [0, 0], secondaryControls: [0, 0] };
for (const [index, [id, smiles]] of acceptanceCases.entries()) {
  const [before, after] = await Promise.all([read(beforeDir, index), read(afterDir, index)]);
  const details = [`## ${id}`, "", `SMILES \`${smiles}\``, ""];
  for (const [i, language] of ["es", "en"].entries()) {
    const a = before[i], b = after[i];
    if (a.language !== language || b.language !== language || a.id !== id || b.id !== id) throw new Error(`Mismatched case ${id} ${language}`);
    for (const key of Object.keys(sum)) {
      sum[key][0] += a[key];
      sum[key][1] += b[key];
    }
    const sameName = a.name === b.name;
    const sameRoute = a.route === b.route && a.support === b.support;
    const ruleIds = data => [...new Set([data.defaultText, ...data.normativeEvidence]
      .join(" ").match(/\b(?:P|A|B|C)-\d+(?:\.\d+)*/g) ?? [])].sort().join(", ") || "—";
    rows.push([id, language, sameName ? b.name : pair(a.name, b.name),
      sameRoute ? `${b.route} / ${b.support}` : pair(`${a.route} / ${a.support}`, `${b.route} / ${b.support}`),
      ...["primarySteps", "words", "primaryControls", "secondaryControls"].map(key => pair(a[key], b[key])),
      pair(`${a.links.length} / ${covered(a)}`, `${b.links.length} / ${covered(b)}`)].map(cell).join(" | "));
    details.push(`### ${language.toUpperCase()}`, "", `The dock shows ${b.profile || "no profile"}.`, "",
      "**Previous default**", "", quote(a.defaultText), "",
      "**New default**", "", quote(b.defaultText), "",
      `- Linked intervals before the change were ${a.links.map(link => `\`${link.text}\``).join(", ") || "absent"}.`,
      `- Linked intervals after the change were ${b.links.map(link => `\`${link.text}\``).join(", ") || "absent"}.`,
      `- The chemical control inventory contains ${a.chemicalEvidence.length} controls before and ${b.chemicalEvidence.length} after. The browser snapshots record labels and disclosure placement.`,
      `- The default text and Why disclosures contain these rule identifiers before and after the change (${pair(ruleIds(a), ruleIds(b))}).`,
      `- The naming-service fixture supplied ${b.evidence === "mocked" ? "a deterministic simulated response" : "empty responses"}.`, "");
  }
  chapters.push(details.join("\n"));
}
const report = `# A3-P before and after

## Measurement

Baseline \`d7bda3a47be6864e91424ae24f653f90279d3da4\`.${candidateCommit ? ` Candidate capture \`${candidateCommit}\`.` : ""} The browser snapshots cover both languages on the Pages build with the reasoning panel opened and its disclosures closed. The matrix uses the current naming profile. The separate interaction suites exercise legacy profiles, other viewports and representation changes.

Words count letter and number tokens in rendered panel text, including disclosure labels. A control is a button inside a reasoning step. The interval column counts links and linked characters. Chemical and normative inventory counts are presentation proxies. Inspect the retained evidence and exact selection assertions alongside them.

Across ${rows.length} observations, words changed from ${sum.words[0]} to ${sum.words[1]}, visible steps from ${sum.primarySteps[0]} to ${sum.primarySteps[1]}, visible controls from ${sum.primaryControls[0]} to ${sum.primaryControls[1]}, and disclosed controls from ${sum.secondaryControls[0]} to ${sum.secondaryControls[1]}.

The ester lesson adds explicit acid, alkyl and assembly decisions while relocating oxygen roles and reference numbering. Suffix and locant reasoning for simple alcohols and ketones uses the written contribution and existing numbering comparison. Ligand-by-ligand detail supports the shorter stereochemical result. With no reconciled name in the structural-only case, the default identifies that limitation and the details remain accessible. Any change in the displayed name or derivation route between captures requires checking fixture settlement before attributing the difference to the projection.

## Acceptance matrix

| Structure | Language | Displayed name | Route / coverage | Steps | Words | Primary controls | Secondary controls | Linked intervals / characters |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
${rows.map(row => `| ${row} |`).join("\n")}

${chapters.join("\n")}
`;
await writeFile(output, report.trimEnd() + "\n");
