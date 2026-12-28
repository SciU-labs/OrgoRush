import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import react from "@vitejs/plugin-react";
import { createServer } from "vite";
import { moleculeFromSmiles } from "../../app/openchemlib-adapter.ts";
import { getTetrahedralStereoCenters } from "../../app/tetrahedral-stereochemistry.ts";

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
  { smiles: "CCC/C(CCCCC)=C\\C", es: "(4E)-4-etilidenononano", en: "(4E)-4-ethylidenenonane", locant: 4, subName: /etilideno|ethylidene/, stereo: "E" },
  { smiles: "CCCC(=CC)CCCC", es: "4-etilidenooctano", en: "4-ethylideneoctane", locant: 4, subName: /etilideno|ethylidene/ },
  { smiles: "CCCC/C(CCCCCC)=C/CC", es: "(5Z)-5-propilidenoundecano", en: "(5Z)-5-propylideneundecane", locant: 5, subName: /propilideno|propylidene/, stereo: "Z" },
  { smiles: "CCCCCC(=CC(C)C)CCCC", es: "5-(2-metilpropilideno)decano", en: "5-(2-methylpropylidene)decane", locant: 5, subName: /2-metilpropilideno|2-methylpropylidene/, base: { es: "propilideno", en: "propylidene" } },
  { smiles: "CCCCCC/C(CCCCCCC)=C/[C@H](C)CC", es: "(7Z)-7-(2-metilbutilideno)tetradecano",
    en: "(7Z)-7-(2-methylbutylidene)tetradecane", displayEs: "(7Z)-7-[(2R)-2-metilbutilideno]tetradecano",
    displayEn: "(7Z)-7-[(2R)-2-methylbutylidene]tetradecane", locant: 7,
    subName: /2-metilbutilideno|2-methylbutylidene/, stereo: "Z", tetrahedral: "R", base: { es: "butilideno", en: "butylidene" } },
  { smiles: "CCCCCCC(=CC(C)CCC)CCCCCCCC", es: "7-(2-metilpentilideno)pentadecano", en: "7-(2-methylpentylidene)pentadecane",
    locant: 7, subName: /2-metilpentilideno|2-methylpentylidene/, base: { es: "pentilideno", en: "pentylidene" } },
];

async function overlay(page) {
  let selected;
  try { selected=await page.waitForFunction(() => document.querySelector(".reasoning-visual-overlay"),null,{timeout:5000}); }
  catch {
    const state=await page.evaluate(()=>({
      overlays:document.querySelectorAll(".reasoning-visual-overlay").length,
      activeSteps:[...document.querySelectorAll("button.reasoning-step-number[aria-pressed='true']")]
        .map(node=>({step:node.closest("li")?.id,label:node.getAttribute("aria-label")})),
      view:[...document.querySelectorAll(".view-mode-switch button")].map(node=>({text:node.textContent,pressed:node.getAttribute("aria-pressed")})),
      canvas:document.querySelector(".molecule-stage")?.getAttribute("class"),
      reasoningEnabled:document.querySelector(".reasoning-section")?.getAttribute("data-visual-enabled"),
    }));
    throw new Error(`Reasoning overlay did not render: ${JSON.stringify(state)}`);
  }
  return selected.evaluate(node => ({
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
    const tetrahedral = getTetrahedralStereoCenters(molecule);
    if (fixture.tetrahedral) assert.equal(tetrahedral.length, 1);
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
  const {parentAtomId,rootAtomId} = substituent.attachment;
  const stereoId = `stereo:ez:${[parentAtomId,rootAtomId].sort((a,b)=>a-b).join(":")}`;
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
      const expectedName = language === "es" ? fixture.displayEs ?? fixture.es : fixture.displayEn ?? fixture.en;
      await page.waitForFunction(name => document.querySelector(".iupac-dock-name")?.textContent.includes(name), expectedName);
      const shownName = (await page.locator(".iupac-dock-name").innerText()).replace(/\s+/g, " ");
      assert.equal(shownName,expectedName,`${language} active local name`);
      const dockLinks = await page.locator(".iupac-dock-name a").allTextContents();
      const parentName = expectedName.slice(expectedName.lastIndexOf(language==="es"?"ilideno":"ylidene")
        +(language==="es"?"ilideno":"ylidene").length).replace(/^[)\]]/,"");
      assert.ok(dockLinks.join("").endsWith(parentName), `linked parent name: ${JSON.stringify(dockLinks)}`);
      assert.ok(dockLinks.includes(String(fixture.locant)), "the parent attachment locant has its own link");
      if (fixture.stereo) assert.ok(dockLinks.includes(`${fixture.locant}${fixture.stereo}`));
      if (fixture.tetrahedral) assert.ok(dockLinks.includes("2R"));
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
      assert.equal(await substituentStep.locator(".reasoning-name-fragment--substituent button").count(),1);
      assert.doesNotMatch(await substituentStep.innerText(), /([\w-]+(?:ilideno|ylidene))\s+\1\b/i);
      let rsDescriptor;
      if (fixture.tetrahedral) {
        rsDescriptor = page.locator('button[data-name-fragment="stereo-center:' + tetrahedral[0].atomId + '"]:visible');
        assert.equal(await rsDescriptor.count(), 1, "one mapped R/S control is visible/" + language + ": "
          + JSON.stringify(await page.locator('button[data-name-fragment^="stereo-center:"]').evaluateAll(nodes => nodes.map(node => ({
            fragment: node.dataset.nameFragment, text: node.innerText, step: node.closest("li")?.id,
            role: node.closest("li")?.dataset.reasoningRole, visible: Boolean(node.getClientRects().length),
          })))));
      }
      if (fixture.base) {
        const basis = await rationale.innerText();
        assert.match(basis, /P-29\.4\.1/);
        assert.match(basis,new RegExp(`(?:prefijo base|base prefix) ${fixture.base[language]}\\b`));
        assert.match(basis,new RegExp(language==="es"?`localizador interno 2.*${fixture.base[language]}`:`internal substituent locant 2 to ${fixture.base[language]}`));
      }
      const numbering = panel.locator('li[data-reasoning-role="numbering"]');
      const numberingWhy = numbering.locator("details[data-reasoning-rationale]");
      if (await numberingWhy.count()) {
        if (!await numberingWhy.evaluate(node => node.open)) await numberingWhy.locator("summary").click();
        const basis = await numberingWhy.innerText();
        assert.equal([...basis.matchAll(/P-14\.4\(f\)/g)].length,1);
        assert.equal([...basis.matchAll(/P-14\.3\.5/g)].length,1);
      }
      const parentStep = panel.locator('li[data-reasoning-role="parent"]');
      const parentWhy = parentStep.locator("details[data-reasoning-rationale]");
      assert.equal(await parentWhy.count(), 1);
      if (!await parentWhy.evaluate(node => node.open)) await parentWhy.locator("summary").click();
      assert.match(await parentWhy.innerText(), /P-44\.3\.2/);
      assert.match(await parentWhy.innerText(), /P-21\.2\.1/);

      const parentControl = parentStep.locator("button.reasoning-step-number, button.reasoning-name-fragment-control").first();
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
        const locantControl = panel.locator(`[data-name-fragment="numbering:multiple-attachment:${fixture.locant}"]`);
        await locantControl.click();
        assert.deepEqual(await overlay(page), {atoms:[parentAtomId],bonds:[]});
        if (fixture.base) {
          const internalLocant = panel.locator(`[data-name-fragment^="numbering:multiple-attachment:${fixture.locant}:internal:2:"]`);
          await internalLocant.click();
          assert.deepEqual(await overlay(page), {atoms:[substituent.attachmentPathAtomIds[1]],bonds:[]});
        }
        if (fixture.tetrahedral) {
          assert.match(await rsDescriptor.innerText(),new RegExp(language==="es"
            ? `C2 del sustituyente 2-metil${fixture.base.es}` : `C2 of the 2-methyl${fixture.base.en} substituent`));
          await rsDescriptor.click();
          assert.deepEqual(await overlay(page), { atoms: [tetrahedral[0].atomId], bonds: [] },
            `R/S stereocenter/${language}/${view}`);
          await panel.locator(`[data-name-fragment="stereo:rs:${tetrahedral[0].atomId}"]`).click();
          assert.deepEqual(await overlay(page), {atoms:[tetrahedral[0].atomId],bonds:[]});
        }
        const stereo = panel.locator('li[data-reasoning-role="stereo"]');
        await stereo.locator(`[data-name-fragment="${stereoId}:bond"]`).click();
        assert.equal(await page.locator(`.reasoning-visual-overlay [data-reasoning-locant="${rootAtomId}"]`).count(),0);
        if (fixture.stereo) {
          const descriptor = panel.locator('button[data-name-fragment^="stereo:ez:"]:visible')
            .filter({ hasText: new RegExp(`${fixture.locant}${fixture.stereo}`) });
          assert.equal(await descriptor.count(), 1, `one visible, semantically located E/Z descriptor/${language}/${view}: `
            + JSON.stringify(await panel.locator('button[data-name-fragment^="stereo:ez:"]').evaluateAll(nodes => nodes.map(node => ({
              fragment: node.dataset.nameFragment, text: node.innerText, step: node.closest("li")?.id,
              role: node.closest("li")?.dataset.reasoningRole, visible: Boolean(node.getClientRects().length),
            })))));
          await descriptor.click();
          assert.deepEqual(await overlay(page), {
            atoms: [boundary[0], boundary[1]].sort((a, b) => a - b),
            bonds: [[boundary[0], boundary[1]].sort((a, b) => a - b).join(":")],
          }, `E/Z attachment bond/${language}/${view}`);
          assert.doesNotMatch(await stereo.locator("h3, h4").allInnerTexts().then(items => items.join(" ")), /\bC=C \(\d+–\d+\)/);
          await stereo.locator(`[data-name-fragment="${stereoId}:descriptor:locant"]`).click();
          assert.deepEqual(await overlay(page), {atoms:[parentAtomId],bonds:[]});
        } else assert.doesNotMatch(shownName, /\(\d+[EZ]\)-/,
          `no E/Z descriptor is assigned to unspecified geometry/${language}/${view}`);
      }
      if (fixture.tetrahedral) {
        const stage = page.locator(".molecule-stage");
        for (const [preference,rs,ez] of [["hidden",0,0],["rs",1,0],["ez",0,1],["labels",1,1]]) {
          await page.getByRole("button",{name:language==="es"?"Abrir configuración":"Open settings"}).click();
          await page.locator("#semi-developed-stereo-display").selectOption(preference);
          await page.locator(".settings-close").click();
          for (const view of [0,2]) {
            await page.locator(".view-mode-switch button").nth(view).click();
            assert.equal(await stage.locator(view===0?".semi-developed-stereo-marker":".tetrahedral-center-marker").count(),rs);
            assert.equal(await stage.locator(".stereo-bond-marker").count(),ez);
            assert.equal(await page.locator(".iupac-dock-name").innerText(),expectedName);
            await panel.locator(`[data-name-fragment="${stereoId}:descriptor"]`).click();
            assert.deepEqual(await overlay(page),{atoms:[parentAtomId,rootAtomId].sort((a,b)=>a-b),
              bonds:[[parentAtomId,rootAtomId].sort((a,b)=>a-b).join(":")]});
            await rsDescriptor.click();
            assert.deepEqual(await overlay(page),{atoms:[tetrahedral[0].atomId],bonds:[]});
          }
        }
      }
    }
  } finally { await page.close(); }
}, { timeout: 180000 });

test('E/Z display preference preserves alkylidene fragments through active-name transitions', async () => {
  const smiles = 'CCC/C(CCCCC)=C/C';
  const parsed = moleculeFromSmiles(smiles);
  assert.equal(parsed.ok, true, parsed.error);
  const molecule = parsed.molecule;
  const analysis = engine.analyzeMolecule(molecule);
  const substituent = analysis.substituents.find(item => item.attachment);
  assert.ok(substituent);
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  try {
    await page.addInitScript(() => localStorage.setItem('hydrocarbonLab.guidedTour.v1', 'skipped'));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.origin === origin && !url.pathname.startsWith('/api/')
        ? route.continue() : route.fulfill({ status: 200, json: {}, headers: { 'access-control-allow-origin': '*' } });
    });
    await page.goto(`${origin}/OrgoRush/es/`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.locator('[aria-controls="smiles-interop-panel"]').click();
    await page.locator('#smiles-text-input').fill(smiles);
    await page.locator('#smiles-interop-panel button[type="submit"]').click();
    const stereoSwitch = page.locator('.stereochemistry-toggle');
    await stereoSwitch.waitFor({ state: 'visible' });
    const reasonToggle = page.locator('.reasoning-visibility-button');
    if (await reasonToggle.getAttribute('aria-expanded') !== 'true') await reasonToggle.click();
    const panel = page.locator('#iupac-reasoning-content');
    await panel.locator('li[id^="iupac-reasoning-step-"]').first().waitFor();
    assert.doesNotMatch(await panel.innerText(), /Lateral double bond|Doble enlace lateral/,
      'the attachment bond is explained with the substituent instead of a redundant side-bond stage');
    const substituentControl = page.locator(`button[data-name-fragment="substituent:multiple-attachment:${substituent.locant}"]`);
    for (const language of ['es', 'en']) {
      if (language === 'en') await page.getByRole('button', { name: 'English', exact: true }).click();
      const baseName = language === 'es' ? '4-etilidenononano' : '4-ethylidenenonane';
      const shownWithoutStereo = (await page.locator('.iupac-dock-name').innerText()).replace(/\s+/g, ' ');
      assert.ok(shownWithoutStereo.includes(baseName), `${language} active name without E/Z: ${shownWithoutStereo}`);
      assert.equal(await stereoSwitch.getAttribute('aria-checked'), 'false');
      const attachmentExplanation=await substituentControl.locator('xpath=ancestor::li[1]').innerText();
      assert.match(attachmentExplanation,language==='es'
        ? /geometría del enlace de unión es Z.*nombre activo omite \(4Z\).*desactivada/
        : /attachment geometry is Z.*active name omits \(4Z\).*display is off/,
        `${language}: explanation distinguishes configured geometry from omitted displayed descriptor`);
      assert.equal((attachmentExplanation.match(/C=C/g)??[]).length,1,
        `${language}: the attachment bond is explained once in the substituent stage: ${attachmentExplanation}`);
      assert.equal(await substituentControl.count(), 1, `${language}: substituent fragment while E/Z display is off`);
      await stereoSwitch.click();
      const descriptorName = language === 'es' ? '(4Z)-4-etilidenononano' : '(4Z)-4-ethylidenenonane';
      await page.getByText(descriptorName, { exact: false }).first().waitFor();
      const shownWithStereo = (await page.locator('.iupac-dock-name').innerText()).replace(/\s+/g, ' ');
      assert.ok(shownWithStereo.includes(descriptorName), `${language} active name with E/Z: ${shownWithStereo}`);
      assert.equal(await substituentControl.count(), 1, `${language}: substituent fragment with E/Z enabled`);
      const descriptor = panel.locator('button[data-name-fragment^="stereo:ez:"]').filter({ hasText: '4Z' });
      assert.equal(await descriptor.count(), 1, `${language}: E/Z fragment follows the active name`);
      await stereoSwitch.click();
      assert.equal(await substituentControl.count(), 1, `${language}: fragment survives returning to the unmarked active name`);
    }
  } finally { await page.close(); }
}, { timeout: 180000 });
