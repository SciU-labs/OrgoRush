import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "vite";
import { chromium } from "playwright";

const cases = [
  { id: "methane", smiles: "C" },
  { id: "ethane", smiles: "CC" },
  { id: "methanol", smiles: "CO" },
  { id: "ethanol", smiles: "CCO" },
  { id: "propan-1-ol", smiles: "CCCO" },
  { id: "propan-2-ol", smiles: "CC(O)C" },
  { id: "phenol", smiles: "Oc1ccccc1" },
  { id: "2-methylpropan-1-ol", smiles: "CC(C)CO" },
];
const output = resolve(process.env.PEDAGOGICAL_CLARITY_OUT_DIR ?? "reports/pedagogical-clarity");
let server, browser, base;
before(async () => {
  server = await createServer({ configFile: "vite.pages.config.ts", server: { host: "127.0.0.1", port: 0 } });
  await server.listen();
  base = `http://127.0.0.1:${server.httpServer.address().port}/OrgoRush/es/`;
  browser = await chromium.launch({ headless: true, ...(process.env.ORGORUSH_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.ORGORUSH_CHROMIUM_EXECUTABLE } : {}) });
  await mkdir(output, { recursive: true });
}, { timeout: 45000 });
after(async () => { await browser?.close(); await server?.close(); });

test("capture real-app bilingual baseline for simple alcohol and phenol explanations", async () => {
  const evidence = { phase: process.env.PEDAGOGICAL_CLARITY_PHASE ?? "before", cases: [] };
  for (const fixture of cases) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    await page.addInitScript(() => localStorage.setItem("hydrocarbonLab.guidedTour.v1", "skipped"));
    await page.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.origin === new URL(base).origin && !url.pathname.startsWith("/api/")) return route.continue();
      return route.fulfill({ status: 200, contentType: "application/json", body: "{}",
        headers: { "access-control-allow-origin": "*" } });
    });
    try {
      await page.goto(base, { waitUntil: "domcontentloaded", timeout: 90000 });
      await page.locator('[aria-controls="smiles-interop-panel"]').click();
      await page.locator("#smiles-text-input").fill(fixture.smiles);
      await page.locator('#smiles-interop-panel button[type="submit"]').click();
      await page.locator('[aria-controls="smiles-interop-panel"]').click();
      const panel = page.locator("#iupac-reasoning-content");
      await panel.waitFor({ state: "visible", timeout: 30000 });
      await page.waitForFunction(() => document.querySelectorAll('#iupac-reasoning-content li[id^="iupac-reasoning-step-"]').length > 0,
        null, { timeout: 30000 });
      const help = panel.locator(".reasoning-visibility-button");
      if (await help.count() && await help.getAttribute("aria-expanded") !== "true") await help.click();
      const observation = { id: fixture.id, languages: [] };
      for (const language of ["es", "en"]) {
        await page.getByRole("button", { name: language === "es" ? "Español" : "English", exact: true }).click();
        const steps = await panel.locator('li[id^="iupac-reasoning-step-"]').evaluateAll(nodes => nodes.map(node => ({
          number: node.id.split("-").at(-1),
          title: node.querySelector("strong")?.innerText ?? "",
          text: node.innerText,
          explanation: node.querySelector("p")?.innerText ?? "",
          controls: [...node.querySelectorAll("button")].map(button => button.innerText.trim()).filter(Boolean),
        })));
        const analysis = await page.locator("#analysis-panel").innerText();
        const stepText = steps.map(step => step.text).join("\n");
        assert.match(analysis, ["methane","ethane"].includes(fixture.id)
          ? /hidrocarburo|hydrocarbon|alcano|alkane/i : language === "es" ? /Alcohol|Fenol/ : /Alcohol|Phenol/,
          `${fixture.id}/${language}: functional group remains recognized`);
        assert.ok(steps.some(step => step.controls.length), `${fixture.id}/${language}: name fragments remain interactive`);
        assert.doesNotMatch(stepText, /motor|engine/i, `${fixture.id}/${language}: internal implementation stays out of the explanation`);
        assert.doesNotMatch(stepText, /1 carbonos|1 carbons/i, `${fixture.id}/${language}: singular carbon count is grammatical`);
        if (["methanol", "ethanol", "propan-1-ol", "propan-2-ol", "2-methylpropan-1-ol"].includes(fixture.id)) {
          const functional = steps.find(step => step.number === "01");
          assert.ok(functional, `${fixture.id}/${language}: functional explanation is present`);
          assert.match(functional.explanation, /suffix “?-ol|sufijo «?-ol/i,
            `${fixture.id}/${language}: -ol is described as the suffix`);
          assert.doesNotMatch(functional.explanation, /(?:suffix|sufijo) [“«]?[12]-ol/i,
            `${fixture.id}/${language}: locant is not merged into the suffix`);
          assert.doesNotMatch(functional.explanation, /lowest permitted locant|lowest locant|menor localizador|localizador 1/i,
            `${fixture.id}/${language}: the locant explanation belongs to the numbering step`);
        }
        if (fixture.id === "methanol") {
          assert.doesNotMatch(stepText, /ambos extremos|extremo contrario|both ends|opposite end/i);
        }
        if (fixture.id === "propan-2-ol") {
          assert.doesNotMatch(stepText, /enlaces múltiples|sustituyentes|multiple bonds|substituents|criterio siguiente|next criterion/i);
          assert.match(stepText, /orientaciones son equivalentes|orientations are equivalent|desde cualquiera de los extremos|from either end/i);
        }
        if (fixture.id === "propan-1-ol") {
          assert.doesNotMatch(stepText, /(?:localizador|locant) 1 (?:se )?omite|locant 1 is omitted/i,
            `${fixture.id}/${language}: position 1 stays explicit where it distinguishes the alcohol isomer`);
        }
        if (fixture.id === "ethanol") {
          assert.match(stepText, /(?:localizador 1 se omite|localizador 1 se omite|locant 1 is omitted)/i,
            `${fixture.id}/${language}: the equivalent terminal position permits omitting locant 1`);
        }
        if (fixture.id === "phenol") {
          const parent = steps.find(step => step.number === "02");
          assert.ok(parent);
          assert.doesNotMatch(parent.explanation, /\bfenol\b|\bphenol\b/i);
        }
        if (fixture.id === "2-methylpropan-1-ol") {
          assert.equal(steps.length, 4, `${fixture.id}/${language}: four pedagogical stages`);
          assert.doesNotMatch(steps.map(step => step.title).join(" "), /alfabético|alphabetical/i);
          const parent = steps.find(step => step.number === "02");
          assert.ok(parent);
          assert.doesNotMatch(parent.explanation, /propan-1-ol/i);
        }
        observation.languages.push({ language, support: await panel.getAttribute("data-derivation-support"),
          coverage: await panel.getAttribute("data-pedagogical-coverage-status"),
          activeName: await panel.locator(".reasoning-validated-name").textContent().catch(() => null),
          analysis, steps });
      }
      evidence.cases.push(observation);
    } finally { await page.close(); }
  }
  await writeFile(resolve(output, `${evidence.phase}.json`), JSON.stringify(evidence, null, 2) + "\n");
  assert.equal(evidence.cases.length, cases.length);
});
