import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer, preview } from "vite";
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";

let server, browser, origin;
before(async () => {
  const host = { host: "127.0.0.1", port: 0 };
  if (process.env.ORGORUSH_BUILT_PAGES) server = await preview({ configFile: "vite.pages.config.ts", preview: host });
  else {
    server = await createServer({ configFile: "vite.pages.config.ts", server: host });
    await server.listen();
  }
  origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({ headless: true, executablePath: process.env.ORGORUSH_CHROMIUM_EXECUTABLE });
});
after(async () => { await browser?.close(); await server?.close(); });

test("stereochemical indicators follow independent display preferences", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  try {
    await page.addInitScript(() => localStorage.setItem("hydrocarbonLab.guidedTour.v1", "skipped"));
    await page.route("**/*", route => new URL(route.request().url()).origin === origin
      ? route.continue() : route.fulfill({ json: {}, headers: { "access-control-allow-origin": "*" } }));
    await page.goto(origin + "/OrgoRush/es/", { waitUntil: "domcontentloaded" });
    const smiles = "C[C@H](O)C/C=C/C";
    await page.locator('[aria-controls="smiles-interop-panel"]').click();
    await page.locator("#smiles-text-input").fill(smiles);
    await page.locator('#smiles-interop-panel button[type="submit"]').click();
    await page.locator('[aria-controls="smiles-interop-panel"]').click();
    const reasoning = page.locator(".reasoning-visibility-button");
    if (await reasoning.getAttribute("aria-expanded") !== "true") await reasoning.click();
    const stereo = page.locator('li[data-reasoning-role="stereo"]');
    const stage = page.locator(".molecule-stage");
    await page.evaluate(() => {
      document.addEventListener("pointerdown", event => {
        window.stereoPointer = {
          trusted: event.isTrusted,
          canvas: Boolean(event.target.closest(".molecule-stage")),
          rs: Boolean(event.target.closest(".tetrahedral-center-marker")),
          ez: Boolean(event.target.closest(".stereo-bond-marker")),
          overlay: Boolean(event.target.closest(".reasoning-visual-overlay")),
        };
      }, true);
    });
    const pointOf = marker => marker.evaluate(element => {
      const { e, f } = element.transform.baseVal.getItem(0).matrix;
      return { x: e, y: f };
    });
    const hit = async point => {
      await stage.scrollIntoViewIfNeeded();
      const screen = await stage.locator(":scope > svg").evaluate((svg, point) => {
        const { x, y } = new DOMPoint(point.x, point.y).matrixTransform(svg.getScreenCTM());
        return { x, y };
      }, point);
      await page.evaluate(() => { window.stereoPointer = null; });
      await page.mouse.click(screen.x, screen.y);
      return page.evaluate(() => window.stereoPointer);
    };
    const overlayFor = async (id, atoms, bonds) => {
      const button = stereo.locator(`[data-name-fragment="${id}"]`);
      await button.click();
      assert.equal(await button.getAttribute("aria-pressed"), "true");
      const overlay = stage.locator(".reasoning-visual-overlay");
      await page.waitForFunction(({atoms, bonds}) => {
        const overlay = document.querySelector(".molecule-stage .reasoning-visual-overlay");
        if (!overlay) return false;
        const actualAtoms = [...overlay.querySelectorAll("[data-reasoning-atom]")]
          .map(node => Number(node.dataset.reasoningAtom)).sort((a, b) => a - b);
        const actualBonds = [...overlay.querySelectorAll("[data-reasoning-bond]")]
          .map(node => node.dataset.reasoningBond.split(":").map(Number).sort((a, b) => a - b).join(":" )).sort();
        return JSON.stringify(actualAtoms) === JSON.stringify(atoms) && JSON.stringify(actualBonds) === JSON.stringify(bonds);
      }, {atoms, bonds});
      assert.deepEqual(await overlay.locator("[data-reasoning-atom]").evaluateAll(nodes =>
        nodes.map(node => Number(node.dataset.reasoningAtom)).sort((a, b) => a - b)), atoms);
      assert.deepEqual(await overlay.locator("[data-reasoning-bond]").evaluateAll(nodes =>
        nodes.map(node => node.dataset.reasoningBond.split(":").map(Number).sort((a, b) => a - b).join(":"))), bonds);
    };
    const selector = page.locator("#semi-developed-stereo-display");
    const exportSmiles = async () => {
      await page.locator('[aria-controls="smiles-interop-panel"]').click();
      const pending = page.waitForEvent("download");
      await page.locator(".smiles-interop-actions > button").click();
      const result = (await readFile(await (await pending).path(), "utf8")).trim();
      await page.locator('[aria-controls="smiles-interop-panel"]').click();
      return result;
    };
    const originalSmiles = await exportSmiles();
    for (const language of ["es", "en"]) {
      await page.getByRole("button", { name: language === "es" ? "Español" : "English", exact: true }).click();
      const name = await page.locator(".iupac-dock-name").innerText();
      const positions = new Map();
      for (const [value, rs, ez] of [["labels", true, true], ["rs", true, false], ["ez", false, true], ["hidden", false, false], ["labels", true, true]]) {
        await page.getByRole("button", { name: language === "es" ? "Abrir configuración" : "Open settings" }).click();
        await selector.selectOption(value);
        await page.locator(".settings-close").click();
        for (const view of [0, 2]) {
          await page.locator(".view-mode-switch button").nth(view).click();
          const rsMarker = stage.locator(view === 0 ? ".semi-developed-stereo-marker" : ".tetrahedral-center-marker");
          const ezMarker = stage.locator(".stereo-bond-marker");
          assert.equal(await rsMarker.count(), Number(rs), `R/S ${value} view ${view}`);
          assert.equal(await ezMarker.count(), Number(ez), `E/Z ${value} view ${view}`);
          const original = positions.get(view);
          if (!original) {
            positions.set(view, {
              rs: await pointOf(rsMarker), ez: await pointOf(ezMarker),
              rsText: (await rsMarker.locator("text").textContent()).trim(),
              ezText: (await ezMarker.locator("text").textContent()).trim(),
            });
          } else {
            if (!rs) assert.deepEqual(await hit(original.rs), { trusted: true, canvas: true, rs: false, ez: false, overlay: false });
            if (!ez) assert.deepEqual(await hit(original.ez), { trusted: true, canvas: true, rs: false, ez: false, overlay: false });
            if (rs) assert.equal((await rsMarker.locator("text").textContent()).trim(), original.rsText);
            if (ez) assert.equal((await ezMarker.locator("text").textContent()).trim(), original.ezText);
            if (rs && ez) {
              const rsHit = await hit(await pointOf(rsMarker));
              assert.deepEqual(rsHit, { trusted: true, canvas: true, rs: view === 2, ez: false, overlay: false });
              if (view === 2) {
                assert.notEqual((await rsMarker.locator("text").textContent()).trim(), original.rsText);
                await hit(await pointOf(rsMarker));
              }
              assert.deepEqual(await hit(await pointOf(ezMarker)), { trusted: true, canvas: true, rs: false, ez: true, overlay: false });
              assert.notEqual((await ezMarker.locator("text").textContent()).trim(), original.ezText);
              await hit(await pointOf(ezMarker));
            }
          }
          await overlayFor("stereo:rs:2", [2], []);
          await overlayFor("stereo:ez:4", [5, 6], ["5:6"]);
          assert.equal(await page.locator(".iupac-dock-name").innerText(), name);
        }
        assert.equal(await exportSmiles(), originalSmiles);
      }
    }
    await page.getByRole("button", { name: "Open settings" }).click();
    await selector.selectOption("ez");
    await page.locator(".settings-close").click();
    await page.reload();
    await page.getByRole("button", { name: "Open settings" }).click();
    assert.equal(await selector.inputValue(), "ez");
  } finally {
    await page.close();
  }
}, { timeout: 180000 });
