import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import react from "@vitejs/plugin-react";
import { createServer } from "vite";
import { moleculeFromSmiles } from "../../app/openchemlib-adapter.ts";

let server, moduleServer, browser, origin, engine;
before(async () => {
  server = await createServer({ configFile: "vite.pages.config.ts", server: { host: "127.0.0.1", port: 0 } });
  await server.listen();
  origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  moduleServer = await createServer({ configFile: false, logLevel: "error", appType: "custom",
    plugins: [react()], server: { middlewareMode: true, hmr: false, ws: false } });
  engine = await moduleServer.ssrLoadModule("/app/page.tsx");
  browser = await chromium.launch({ headless: true, executablePath: process.env.ORGORUSH_CHROMIUM_EXECUTABLE });
}, { timeout: 60000 });
after(async () => { await browser?.close(); await moduleServer?.close(); await server?.close(); });

const cases = [
  { smiles: "CCC/C(CCCCC)=C/C", es: "(4Z)-4-etilidenononano", en: "(4Z)-4-ethylidenenonane", locant: 4, subName: /etilideno|ethylidene/, stereo: "Z" },
  { smiles: "CCCC/C(CCCCCC)=C/CC", es: "(5Z)-5-propilidenoundecano", en: "(5Z)-5-propylideneundecane", locant: 5, subName: /propilideno|propylidene/, stereo: "Z" },
  { smiles: "CCCCCC(=CC(C)C)CCCC", es: "5-(2-metilpropilideno)decano", en: "5-(2-methylpropylidene)decane", locant: 5, subName: /2-metilpropilideno|2-methylpropylidene/, branched: true },
];

async function overlay(page) {
  return page.locator(".reasoning-visual-overlay").evaluate(node => ({
    atoms: [...node.querySelectorAll("[data-reasoning-atom]")].map(item => Number(item.dataset.reasoningAtom)).sort((a, b) => a - b),
    bonds: [...node.querySelectorAll("[data-reasoning-bond]")].map(item => item.dataset.reasoningBond.split(":").map(Number).sort((a, b) => a - b).join(":" )).sort(),
  }));
}

for (const fixture of cases) test(`linear multiple-bond substituent name and visual evidence: ${fixture.smiles}`, async () => {
  const parsed = moleculeFromSmiles(fixture.smiles);
  assert.equal(parsed.ok, true, parsed.error);
  const molecule = parsed.molecule;
  const analysis = engine.analyzeMolecule(molecule);
  assert.equal(analysis.name, fixture.es);
  assert.equal(engine.localNamerCannotSafelyName(molecule, analysis), false);
  const substituent = analysis.substituents.find(item => item.attachment);
  assert.ok(substituent);
  assert.equal(substituent.locant, fixture.locant);
  const parent = new Set(analysis.mainChain);
  const substituentAtoms = new Set(substituent.atomIds);
  const parentBonds = molecule.bonds.filter(([a, b]) => parent.has(a) && parent.has(b));
  const innerSubstituentBonds = molecule.bonds.filter(([a, b]) => substituentAtoms.has(a) && substituentAtoms.has(b));
  const boundary = molecule.bonds.find(([a, b]) => a === substituent.attachment.parentAtomId && b === substituent.attachment.rootAtomId
    || b === substituent.attachment.parentAtomId && a === substituent.attachment.rootAtomId);
  assert.ok(boundary);
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  try {
    await page.addInitScript(() => localStorage.setItem("hydrocarbonLab.guidedTour.v1", "skipped"));
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      return url.origin === origin && !url.pathname.startsWith("/api/")
        ? route.continue() : route.fulfill({ status: 200, json: {}, headers: { "access-control-allow-origin": "*" } });
    });
    await page.goto(`${origin}/OrgoRush/es/`, { waitUntil: "domcontentloaded", timeout: 90000 });
    await page.locator('[aria-controls="smiles-interop-panel"]').click();
    await page.locator("#smiles-text-input").fill(fixture.smiles);
    await page.locator('#smiles-interop-panel button[type="submit"]').click();
    const stereoSwitch = page.locator(".stereochemistry-toggle");
    await stereoSwitch.waitFor({ state: "visible" });
    if (await stereoSwitch.getAttribute("aria-checked") !== "true") await stereoSwitch.click();
    const reasonToggle = page.locator(".reasoning-visibility-button");
    if (await reasonToggle.getAttribute("aria-expanded") !== "true") await reasonToggle.click();
    const panel = page.locator("#iupac-reasoning-content");
    await panel.locator('li[id^="iupac-reasoning-step-"]').first().waitFor();

    for (const language of ["es", "en"]) {
      await page.getByRole("button", { name: language === "es" ? "Español" : "English", exact: true }).click();
      const expectedName = language === "es" ? fixture.es : fixture.en;
      await page.waitForTimeout(1200);
      const shownName = (await page.locator(".iupac-dock-name").innerText()).replace(/\s+/g, " ");
      assert.ok(shownName.includes(expectedName), `${language} active local name: ${shownName}; stereo=${await stereoSwitch.getAttribute("aria-checked")}`);
      const substituentControl = page.locator('button[data-name-fragment="substituent:multiple-attachment:' + fixture.locant + '"]');
      assert.equal(await substituentControl.count(), 1);
      const substituentStepId = await substituentControl.evaluate(node => node.closest("li")?.id);
      assert.ok(substituentStepId);
      const substituentStep = page.locator(`#${substituentStepId}`);
      const rationale = substituentStep.locator("details[data-reasoning-rationale]");
      assert.equal(await rationale.count(), 1);
      if (!await rationale.evaluate(node => node.open)) await rationale.locator("summary").click();
      assert.match(await rationale.innerText(), /P-29\.3\.2\.1/);
      assert.match(await rationale.innerText(), fixture.subName);
      if (fixture.branched) assert.match(await rationale.innerText(), /P-29\.4\.1/);
      const numbering = panel.locator('li[data-reasoning-role="numbering"]');
      const numberingWhy = numbering.locator("details[data-reasoning-rationale]");
      if (await numberingWhy.count()) {
        if (!await numberingWhy.evaluate(node => node.open)) await numberingWhy.locator("summary").click();
        assert.match(await numberingWhy.innerText(), /P-14\.4/);
      }
      const parentStep = panel.locator('li[data-reasoning-role="parent"]');
      const parentWhy = parentStep.locator("details[data-reasoning-rationale]");
      assert.equal(await parentWhy.count(), 1);
      if (!await parentWhy.evaluate(node => node.open)) await parentWhy.locator("summary").click();
      assert.match(await parentWhy.innerText(), /P-44\.3\.2/);
      assert.match(await parentWhy.innerText(), /P-21\.2\.1/);

      const parentControl = parentStep.locator("button.reasoning-step-number");
      assert.equal(await parentControl.count(), 1);
      for (const view of [0, 2]) {
        await page.locator(".view-mode-switch button").nth(view).click();
        await parentControl.click();
        assert.deepEqual(await overlay(page), {
          atoms: [...parent].sort((a, b) => a - b),
          bonds: parentBonds.map(([a, b]) => [a, b].sort((x, y) => x - y).join(":" )).sort(),
        }, `parent region/${language}/${view}`);
        await substituentControl.click();
        assert.deepEqual(await overlay(page), {
          atoms: [...new Set([...substituentAtoms, substituent.attachment.parentAtomId])].sort((a, b) => a - b),
          bonds: [...innerSubstituentBonds, boundary].map(([a, b]) => [a, b].sort((x, y) => x - y).join(":" )).sort(),
        }, `alkylidene and attachment bond/${language}/${view}`);
        const stereo = panel.locator('li[data-reasoning-role="stereo"]');
        if (fixture.stereo) {
          const descriptor = stereo.locator('[data-name-fragment^="stereo:ez:"]').filter({ hasText: new RegExp(`${fixture.locant}${fixture.stereo}`) }).first();
          assert.equal(await descriptor.count(), 1, `located E/Z descriptor/${language}/${view}`);
          await descriptor.click();
          assert.deepEqual(await overlay(page), {
            atoms: [boundary[0], boundary[1]].sort((a, b) => a - b),
            bonds: [[boundary[0], boundary[1]].sort((a, b) => a - b).join(":")],
          }, `E/Z attachment bond/${language}/${view}`);
          assert.doesNotMatch(await stereo.locator("h3, h4").allInnerTexts().then(items => items.join(" ")), /\bC=C \(\d+–\d+\)/);
        } else assert.doesNotMatch(shownName, /\(\d+[EZ]\)-/,
          `no E/Z descriptor is assigned to unspecified geometry/${language}/${view}`);
      }
    }
  } finally { await page.close(); }
}, { timeout: 180000 });
