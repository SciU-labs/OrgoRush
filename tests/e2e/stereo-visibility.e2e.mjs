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
      for (const [value, rs, ez] of [["labels", true, true], ["rs", true, false], ["ez", false, true], ["hidden", false, false], ["labels", true, true]]) {
      await page.getByRole("button", { name: language === "es" ? "Abrir configuración" : "Open settings" }).click();
      await selector.selectOption(value);
      await page.locator(".settings-close").click();
      for (const view of [0, 2]) {
        await page.locator(".view-mode-switch button").nth(view).click();
        const rsMarkers = page.locator(view === 0 ? ".semi-developed-stereo-marker" : ".tetrahedral-center-marker");
        const ezMarkers = page.locator(".stereo-bond-marker");
        assert.equal((await rsMarkers.count()) > 0, rs, `R/S ${value} view ${view}`);
        assert.equal((await ezMarkers.count()) > 0, ez, `E/Z ${value} view ${view}`);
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
