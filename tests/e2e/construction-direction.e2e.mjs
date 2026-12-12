import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { createServer, preview } from "vite";
import { inspectDoubleBondStereochemistry } from "../../app/double-bond-stereochemistry.ts";
import { moleculeFromSmiles } from "../../app/openchemlib-adapter.ts";
import { getTetrahedralStereoCenters } from "../../app/tetrahedral-stereochemistry.ts";
import { structuralIdentity } from "../helpers/reference-corpus.mjs";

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

async function openEditor() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.addInitScript(() => {
    localStorage.setItem("hydrocarbonLab.guidedTour.v1", "skipped");
    localStorage.setItem("hydrocarbonLab.panelDragEnabled.v2", "on");
  });
  await page.route("**/*", route => new URL(route.request().url()).origin === origin
    ? route.continue() : route.fulfill({ json: {}, headers: { "access-control-allow-origin": "*" } }));
  await page.goto(origin + "/OrgoRush/es/", { waitUntil: "domcontentloaded" });
  await page.locator(".view-mode-switch button").nth(2).click();
  return page;
}

const atom = (page, id) => page.locator(`.molecule-nodes-layer [data-atom-id="${id}"]`);
const arrow = (page, direction) => page.locator(`.direction-pad button.${direction}`);
const view = (page, index) => page.locator(".view-mode-switch button").nth(index).click();
const order = (page, value) => page.locator(".bond-order-picker button").nth(value - 1).click();
const bond = (page, a, b) => page.locator(`.molecule-bonds-layer [data-bond-a="${a}"][data-bond-b="${b}"]`);

async function importSmiles(page, smiles) {
  const toggle = page.locator('[aria-controls="smiles-interop-panel"]');
  await toggle.click();
  await page.locator("#smiles-text-input").fill(smiles);
  await page.locator('#smiles-interop-panel button[type="submit"]').click();
  await toggle.click();
}

async function identity(page) {
  const toggle = page.locator('[aria-controls="smiles-interop-panel"]');
  await toggle.click();
  const download = page.waitForEvent("download");
  await page.locator(".smiles-interop-actions > button").click();
  const smiles = (await readFile(await (await download).path(), "utf8")).trim();
  await toggle.click();
  return structuralIdentity(smiles);
}

async function snapshot(page) {
  return page.locator(".molecule-stage").evaluate(stage => ({
    atoms: [...stage.querySelectorAll(".molecule-nodes-layer [data-atom-id]")].map(node => {
      const matrix = node.transform.baseVal.getItem(0).matrix;
      return { id: Number(node.dataset.atomId), element: node.dataset.atomElement, x: matrix.e, y: matrix.f };
    }),
    bonds: [...stage.querySelectorAll(".molecule-bonds-layer [data-bond-a]")].map(node =>
      [Number(node.dataset.bondA), Number(node.dataset.bondB), Number(node.dataset.bondOrder)]),
  }));
}

async function capture(page, tag) {
  const directory = process.env.ORGORUSH_PHASE_IV_EVIDENCE_DIR;
  if (directory) await page.locator("#structure-panel").screenshot({ path: join(directory, `${tag}.png`) });
}

test("arrows reflect available valence after import and after an order change", async () => {
  const page = await openEditor();
  try {
    await importSmiles(page, "CC#CC");
    const initial = await snapshot(page);
    const [a, b] = initial.bonds.find(([, , value]) => value === 3);
    await atom(page, a).click();
    await capture(page, "construction-valence");
    const buttons = page.locator(".direction-pad button");
    assert.equal(await buttons.count(), 4);
    assert.ok(await arrow(page, "east").isVisible());
    assert.deepEqual(await buttons.evaluateAll(nodes => nodes.map(node => node.disabled)), [true, true, true, true]);
    const blocked = await arrow(page, "east").boundingBox();
    await page.mouse.click(blocked.x + blocked.width / 2, blocked.y + blocked.height / 2);
    assert.deepEqual(await snapshot(page), initial);

    await bond(page, a, b).focus();
    await page.keyboard.press("1");
    assert.equal(await bond(page, a, b).getAttribute("data-bond-order"), "1");
    await atom(page, a).click();
    await order(page, 3);
    assert.deepEqual(await buttons.evaluateAll(nodes => nodes.map(node => node.disabled)), [true, true, true, true]);
    await order(page, 1);
    assert.ok(await buttons.evaluateAll(nodes => nodes.some(node => !node.disabled)));
    assert.equal(await identity(page), structuralIdentity("CCCC"));
  } finally { await page.close(); }
}, { timeout: 120000 });

test("the arrow artwork remains clickable after moving the editor, zooming and changing views", async () => {
  const page = await openEditor();
  try {
    await importSmiles(page, "CCC");
    const panel = page.locator("#structure-panel");
    const handle = panel.locator(".drag-indicator");
    await handle.scrollIntoViewIfNeeded();
    const start = await handle.boundingBox();
    const x = start.x + start.width / 2, y = start.y + start.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 50, y + 55, { steps: 5 });
    await page.mouse.up();
    const moved = await handle.boundingBox();
    assert.ok(Math.hypot(moved.x - start.x, moved.y - start.y) > 10);
    const terminal = (await snapshot(page)).atoms.sort((a, b) => b.x - a.x)[0].id;
    await view(page, 0);
    await atom(page, terminal).click();
    await page.locator(".canvas-expand-button").click();
    const svg = page.locator(".molecule-stage > svg");
    const frame = await svg.getAttribute("viewBox");
    await page.getByTitle("Acercar", { exact: true }).click();
    assert.notEqual(await svg.getAttribute("viewBox"), frame);
    const before = await snapshot(page);
    await clickArrow(page, "east");
    const after = await snapshot(page);
    assert.deepEqual(after.atoms.slice(0, 3), before.atoms);
    assert.deepEqual(after.bonds.slice(0, 2), before.bonds);
    const child = after.atoms.find(({ id }) => id === 4);
    assert.ok(child.x > after.atoms.find(({ id }) => id === terminal).x);
    assert.deepEqual(after.bonds.at(-1), [terminal, 4, 1]);
    await page.locator(".expanded-workspace-header > button").click();
    await view(page, 2);
    assert.equal(await identity(page), structuralIdentity("CCCC"));
    await atom(page, 4).click();
    await page.keyboard.press("Delete");
    assert.equal(await identity(page), structuralIdentity("CCC"));
  } finally { await page.close(); }
}, { timeout: 120000 });

const fixtures = [
  ["CCC", [1, 1]],
  ["CCCC", [1, 1, 1]],
  ["CC=C", [1, 2]],
  ["C=CCC", [2, 1, 1]],
  ["CC=CC", [1, 2, 1]],
  ["C/C=C/C", [1, 2, 1], [[2, "E"]]],
  ["C/C=C\\C", [1, 2, 1], [[2, "Z"]]],
  ["CC#C", [1, 3]],
  ["CC#CC", [1, 3, 1]],
  ["C/C=C/CC#CC", [1, 2, 1, 1, 3, 1], [[2, "E"]]],
  ["CC/C=C/C=C\\CC", [1, 1, 2, 1, 2, 1, 1], [[3, "E"], [5, "Z"]]],
  ["C/C=C/C(C)CC", [1, 2, 1, 1, 1], [[2, "E"]], 4],
  ["C[C@H](O)C/C=C/C", [1, 1, 1, 2, 1], [[4, "E"]]],
];

function assertSkeletalGeometry({ atoms, bonds }, smiles) {
  for (const point of atoms) {
    const edges = bonds.filter(([a, b]) => a === point.id || b === point.id);
    if (edges.length !== 2) continue;
    const directions = edges.map(([a, b]) => atoms.find(({ id }) => id === (a === point.id ? b : a)));
    const [u, v] = directions.map(({ x, y }) => [x - point.x, y - point.y]);
    const cosine = (u[0] * v[0] + u[1] * v[1]) / Math.hypot(...u) / Math.hypot(...v);
    assert.ok(Number.isFinite(cosine), `${smiles} atom ${point.id}: collapsed bond`);
    // SVG positions are in drawing units. A cosine tolerance of 0.001 accepts
    // rounding in the linear drawing, but rejects a bend of more than 2.6°.
    if (edges.some(([, , value]) => value === 3)) {
      assert.ok(cosine < -0.999, `${smiles} atom ${point.id}: sp continuation (${cosine})`);
    } else {
      assert.ok(cosine < -0.2 && cosine > -0.98, `${smiles} atom ${point.id}: noncollinear continuation (${cosine})`);
    }
  }
}

async function clickArrow(page, direction) {
  const button = arrow(page, direction);
  await button.scrollIntoViewIfNeeded();
  const [x, y] = await button.evaluate(element => {
    const arrowBox = element.querySelector(".direction-arrow path").getBoundingClientRect();
    const x = arrowBox.left + arrowBox.width / 2, y = arrowBox.top + arrowBox.height / 2;
    if (document.elementFromPoint(x, y)?.closest("button") !== element) throw new Error("Arrow artwork misses its button");
    return [x, y];
  });
  assert.ok(await button.isEnabled());
  await page.mouse.click(x, y);
}

function assertAlkeneGeometry(graph, configurations) {
  for (const [left, right, expected] of configurations) {
    assert.equal(inspectDoubleBondStereochemistry(graph, left, right).configuration, expected);
  }
}

for (const [smiles, orders, configurations = [], branch] of fixtures) {
  test(`construction geometry and chemical identity: ${smiles}`, async () => {
    const page = await openEditor();
    try {
      const expected = structuralIdentity(smiles);
      const importedGraph = moleculeFromSmiles(smiles).molecule;
      const centers = getTetrahedralStereoCenters(importedGraph);
      const manualStereo = configurations.map(([left, configuration]) => [left, left + 1, configuration]);
      for (const [index, value] of orders.entries()) {
        await order(page, value);
        await clickArrow(page, "east");
        try {
          await atom(page, index + 2).waitFor({ timeout: 4000 });
        } catch {
          await capture(page, `construction-bond-${value}-step-${index + 1}`);
          assert.fail(`Could not place bond ${index + 1} (order ${value}): ${await page.locator(".notice").innerText()}`);
        }
      }
      if (branch) {
        await atom(page, branch).click();
        await clickArrow(page, "north");
        await atom(page, orders.length + 2).waitFor();
      }
      if (configurations.length) {
        const stereoSwitch = page.locator(".stereochemistry-toggle");
        assert.ok(await stereoSwitch.isEnabled());
        if (await stereoSwitch.getAttribute("aria-checked") !== "true") await stereoSwitch.click();
      }
      if (centers.length) {
        await page.locator(".functional-button").click();
        await page.locator(".functional-option").filter({ has: page.getByText("Alcohol", { exact: true }) }).click();
        await atom(page, 2).click();
        await atom(page, orders.length + 2).waitFor();
        await bond(page, 1, 2).focus();
        await page.keyboard.press("Shift+Enter");
        await page.locator(".bond-stereochemistry-actions").getByRole("button", { name: centers[0].configuration, exact: true }).click();
        await page.getByRole("button", { name: "Cerrar biblioteca de anillos" }).click();
      }
      for (const [id, configuration] of configurations) {
        const marker = bond(page, id, id + 1).locator(".stereo-bond-marker");
        for (let attempt = 0; attempt < 2 && (await marker.textContent()).trim() !== configuration; attempt++) await marker.click();
        assert.equal((await marker.textContent()).trim(), configuration);
      }
      const manual = await snapshot(page);
      assertSkeletalGeometry(manual, smiles);
      assertAlkeneGeometry(manual, manualStereo);
      assert.equal(await identity(page), expected, "Manual construction");
      await view(page, 0);
      assertAlkeneGeometry(await snapshot(page), manualStereo);
      await view(page, 2);
      if (smiles === "CC=C") await capture(page, "construction-bond-2-step-2");
      if (smiles === "C/C=C/CC#CC") await capture(page, "construction-linear-sp");
      await importSmiles(page, smiles);
      const imported = await snapshot(page);
      assertSkeletalGeometry(imported, smiles);
      const importedStereo = importedGraph.bonds.flatMap(([a, b, order, defined]) => order === 2 && defined
        ? [[a, b, inspectDoubleBondStereochemistry(importedGraph, a, b).configuration]] : []);
      assertAlkeneGeometry(imported, importedStereo);
      await view(page, 0);
      const semi = await snapshot(page);
      assert.deepEqual(semi.bonds, imported.bonds);
      assertAlkeneGeometry(semi, importedStereo);
      assert.equal(await identity(page), expected, "Import and change of representation");
      await view(page, 2);
      assert.deepEqual(await snapshot(page), imported);
    } finally { await page.close(); }
  }, { timeout: 90000 });
}
