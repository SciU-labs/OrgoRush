import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { Molecule } from 'openchemlib';
import { createServer, preview } from 'vite';
import { inspectSmilesStructure } from '../../../app/openchemlib-adapter.ts';
import { molecules } from './cases.mjs';

const evidence = new URL('../evidence/', import.meta.url);
const configFile = fileURLToPath(new URL('../../../vite.pages.config.ts', import.meta.url));
const executablePath = process.env.ORGORUSH_CHROMIUM_EXECUTABLE;
const requestedOrigin = process.env.PHASE13_ORIGIN;
const previewDirectory = process.env.PHASE13_PREVIEW_DIR;
const requestedIds = process.env.PHASE13_CASES?.split(',');
const results = { runs: [], cases: [], external: [] };
const launchOptions = { headless: true, timeout: 15_000, ...(executablePath && { executablePath }) };
const readUrl = url => fetch(url, { signal: AbortSignal.timeout(12_000) });
const tag = process.env.PHASE13_RUN_TAG ?? 'live';
let server, browser;

async function launch() {
  const port = previewDirectory ? 4176 : 4174;
  if (!requestedOrigin) {
    const options = { host: '127.0.0.1', port, strictPort: true };
    if (previewDirectory) {
      server = await preview({ configFile, build: { outDir: previewDirectory }, preview: options });
    } else {
      server = await createServer({ configFile, server: options });
      await server.listen();
    }
  }
  const origin = requestedOrigin ?? `http://127.0.0.1:${port}`;
  const http = [];
  for (const path of ['/OrgoRush/', '/OrgoRush/es/', '/OrgoRush/en/']) {
    const response = await readUrl(origin + path);
    const html = await response.text();
    http.push({ path, status: response.status, root: /id="root"/.test(html), bytes: html.length });
    if (!response.ok) throw new Error(`HTTP ${response.status} at ${path}`);
  }
  browser = await chromium.launch(launchOptions);
  results.runs.push({ origin, browser: browser.version(), http });
  return origin;
}

async function close() {
  await browser?.close();
  browser = undefined;
  await server?.close();
  server = undefined;
}

function collect(page) {
  const log = { consoleErrors: [], pageErrors: [], failed: [], responses: [], chemicalResponses: [] };
  const safeUrl = address => {
    const url = new URL(address);
    return url.origin + url.pathname;
  };
  page.on('pageerror', error => log.pageErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') log.consoleErrors.push(message.text());
  });
  page.on('requestfailed', request => log.failed.push({
    url: safeUrl(request.url()), type: request.resourceType(), reason: request.failure()?.errorText,
  }));
  const pending = new Set();
  page.on('response', response => {
    const url = safeUrl(response.url()), type = response.request().resourceType();
    if (type !== 'script' || response.status() >= 400) log.responses.push({ url, status: response.status(), type });
    if (type === 'script' || type === 'stylesheet') {
      log.assets ??= {};
      const key = `${type} ${response.status()}`;
      log.assets[key] = (log.assets[key] ?? 0) + 1;
    }
    if (!/www\.ebi\.ac\.uk\/opsin|pubchem\.ncbi\.nlm\.nih\.gov\/rest\/pug/.test(url)) return;
    const record = { url, status: response.status() };
    log.chemicalResponses.push(record);
    const work = response.json().then(data => {
      record.payload = {
        status: data.status, smiles: data.smiles, message: data.message, fault: data.Fault?.Code,
        cids: data.IdentifierList?.CID?.slice(0, 12), properties: data.PropertyTable?.Properties?.slice(0, 8),
        synonyms: data.InformationList?.Information?.[0]?.Synonym?.slice(0, 12),
      };
    }).catch(error => { record.bodyError = error.message; });
    pending.add(work);
    void work.finally(() => pending.delete(work));
  });
  return { log, flush: () => Promise.allSettled([...pending]) };
}

async function openApp(page, origin, language) {
  await page.goto(`${origin}/OrgoRush/${language}/`, { waitUntil: 'domcontentloaded', timeout: 45_000 });
  const skip = page.locator('.guided-tour-skip');
  if (await skip.isVisible()) await skip.click();
  await page.locator('[aria-controls="smiles-interop-panel"]').waitFor();
}

const selectSmiles = '[aria-controls="smiles-interop-panel"]';
const panelSelector = '#iupac-reasoning-content';

async function explain(page, basename, capture) {
  const name = page.locator('.iupac-dock-systematic-name');
  const initialName = (await name.innerText()).trim();
  const settled = await page.waitForFunction(() => {
    const text = document.querySelector('.iupac-dock-systematic-name')?.textContent.trim();
    return Boolean(text && !/^(Calculando nombre IUPAC|Calculating IUPAC name)/.test(text));
  }, null, { timeout: 30_000 }).then(() => true, () => false);
  const show = page.locator('.reasoning-visibility-button');
  if (await show.getAttribute('aria-expanded') !== 'true') await show.click();
  const panel = page.locator(panelSelector);
  await panel.waitFor({ state: 'visible' });
  for (let i = 0; i < 20; i++) {
    const summary = panel.locator('details:not([open]) > summary').first();
    if (!await summary.count()) break;
    await summary.click();
  }
  const dock = page.locator('.iupac-dock-expand');
  if (await dock.getAttribute('aria-expanded') !== 'true') await dock.click();
  const snapshot = await page.evaluate(() => {
    const panel = document.querySelector('#iupac-reasoning-content');
    return {
      name: document.querySelector('.iupac-dock-systematic-name')?.textContent.trim(),
      profile: document.querySelector('.iupac-dock-profile')?.value,
      origin: [...document.querySelectorAll('.iupac-dock-origin')].map(node => node.innerText),
      validName: panel.querySelector('.reasoning-validated-name')?.innerText,
      support: panel.dataset.derivationSupport ?? null,
      coverage: panel.dataset.pedagogicalCoverageStatus ?? null,
      coverageDetails: JSON.parse(panel.dataset.pedagogicalCoverage ?? 'null'),
      systematicLabel: document.querySelector('.iupac-dock-systematic-label')?.innerText ?? null,
      nameCategory: document.querySelector('.iupac-dock-systematic-label')?.dataset.nameCategory ?? null,
      parentControls: panel.querySelectorAll('[data-name-fragment="partial:verified-parent"]').length,
      fragments: [...panel.querySelectorAll('[data-name-fragment]')].map(node => node.dataset.nameFragment),
      formula: document.querySelector('.analysis-formula strong')?.textContent,
      primaryGroup: document.querySelector('.analysis-group strong')?.textContent,
      copyable: document.querySelector('.iupac-dock-copy')?.disabled === false,
      visibleText: panel.innerText,
      stage: [...document.querySelectorAll('.molecule-stage svg')].map(node => node.getAttribute('aria-label')).filter(Boolean),
      atoms: [...document.querySelectorAll('.molecule-stage [data-atom-id]')].map(node =>
        [Number(node.dataset.atomId), node.dataset.atomElement, node.dataset.atomConfiguration]),
      bonds: [...document.querySelectorAll('.molecule-stage [data-bond-a]')].map(node =>
        [Number(node.dataset.bondA), Number(node.dataset.bondB), Number(node.dataset.bondOrder)]),
      notices: [...document.querySelectorAll('[role="alert"]')].map(node => node.innerText),
    };
  });
  snapshot.initialName = initialName;
  snapshot.lookupSettled = settled;
  if (await dock.getAttribute('aria-expanded') === 'true') await dock.click();
  if (capture) await page.screenshot({ path: fileURLToPath(new URL(`${basename}.png`, evidence)), fullPage: true, timeout: 8000 });
  if (/trichloro|dimethyl/.test(basename)) {
    snapshot.occurrenceSelections = [];
    const controls = panel.locator('button[data-name-fragment*="occurrence"]');
    for (let i=0; i<await controls.count(); i++) {
      const target=controls.nth(i), id=await target.getAttribute('data-name-fragment');
      await page.locator('.reasoning-visual-overlay').first().waitFor({state:'hidden',timeout:6000});
      const [handle]=await Promise.all([
        page.waitForFunction(()=>{const node=document.querySelector('.reasoning-visual-overlay');return node&&{
          atoms:[...node.querySelectorAll('[data-reasoning-atom]')].map(el=>el.dataset.reasoningAtom),
          bonds:[...node.querySelectorAll('[data-reasoning-bond]')].map(el=>el.dataset.reasoningBond)}} ,null,{timeout:7000}),
        target.click({timeout:7000}),
      ]);
      snapshot.occurrenceSelections.push({id,overlay:await handle.jsonValue()});
      await handle.dispose();
    }
  }
  let control = panel.locator('button[data-name-fragment="partial:verified-parent"]').first();
  if (!(await control.count())) control = panel.locator('button[data-name-fragment], button.reasoning-step-number[aria-pressed]').first();
  if (await control.count()) {
    snapshot.activatedControl = { label: await control.getAttribute('aria-label') ?? await control.innerText(),
      fragment: await control.getAttribute('data-name-fragment'),
      visible: await control.isVisible(), enabled: await control.isEnabled(), pressed: await control.getAttribute('aria-pressed') };
    try {
      await control.scrollIntoViewIfNeeded({ timeout: 4000 });
      await page.locator('.reasoning-visual-overlay').first().waitFor({ state: 'hidden', timeout: 3500 });
      const [overlay] = await Promise.all([
        page.waitForFunction(() => {
          const node = document.querySelector('.reasoning-visual-overlay');
          return node && {
            atoms: [...node.querySelectorAll('[data-reasoning-atom]')].map(el => el.dataset.reasoningAtom),
            bonds: [...node.querySelectorAll('[data-reasoning-bond]')].map(el => el.dataset.reasoningBond),
          };
        }, null, { timeout: 4000 }),
        control.click({ timeout: 3000 }),
      ]);
      snapshot.activatedControl.overlay = await overlay.jsonValue();
      await overlay.dispose();
    } catch (error) {
      snapshot.activatedControl.error = error.message.split('\n')[0];
    }
  }
  return snapshot;
}

async function checkStructure(origin, item) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const { log, flush } = collect(page);
  const row = { ...item, languages: {}, log };
  results.cases.push(row);
  page.setDefaultTimeout(15_000);
  try {
    await openApp(page, origin, 'es');
    await page.locator(selectSmiles).click();
    await page.locator('#smiles-text-input').fill(item.smiles);
    await page.locator('#smiles-interop-panel button[type=submit]').click();
    await page.locator('#smiles-feedback[role=status]').waitFor();
    row.importFeedback = await page.locator('#smiles-feedback').innerText();
    await page.locator(selectSmiles).click();
    row.languages.es = await explain(page, `${tag}-${item.id}-es`, true);
    await page.getByRole('button', { name: 'English', exact: true }).click();
    row.languages.en = await explain(page, `${tag}-${item.id}-en`, item.id.startsWith('12e-') || item.id === 'benzoic');
    await page.locator(selectSmiles).click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export SMILES/ }).click();
    const content = (await readFile(await (await download).path(), 'utf8')).trim();
    const before = inspectSmilesStructure(item.smiles), after = inspectSmilesStructure(content);
    row.exported = { smiles: content,
      sameConnectivity: before.ok && after.ok && before.canonicalConnectivity === after.canonicalConnectivity,
      sameIsomer: moleculeId(item.smiles) === moleculeId(content) };
    await page.locator('#smiles-text-input').fill(content);
    await page.locator('#smiles-interop-panel button[type=submit]').click();
    await page.locator('#smiles-feedback[role=status]').waitFor();
    await page.waitForFunction(() => {
      const text = document.querySelector('.iupac-dock-systematic-name')?.textContent.trim();
      return Boolean(text && !/^(Calculando nombre IUPAC|Calculating IUPAC name)/.test(text));
    }, null, { timeout: 30_000 });
    row.reimported = {
      feedback: await page.locator('#smiles-feedback').innerText(),
      name: (await page.locator('.iupac-dock-systematic-name').innerText()).trim(),
      support: await page.locator('#iupac-reasoning-content').getAttribute('data-derivation-support'),
      origin: await page.locator('.iupac-dock-origin').allTextContents(),
      formula: await page.locator('.analysis-formula strong').textContent(),
    };
    row.reimported.graph = await page.locator('.molecule-stage').evaluate(node => ({
      atoms: [...node.querySelectorAll('[data-atom-id]')].map(n => ({id:Number(n.dataset.atomId),element:n.dataset.atomElement})),
      bonds: [...node.querySelectorAll('[data-bond-a]')].map(n => [Number(n.dataset.bondA),Number(n.dataset.bondB),Number(n.dataset.bondOrder)]),
    }));
    row.reimported.sameGraph = moleculeId(item.smiles) === moleculeIdFromGraph(row.reimported.graph);
  } catch (error) {
    row.error = error.message;
  } finally {
    console.log(item.id, row.languages.es?.name, row.languages.es?.support, row.languages.en?.name,
      row.languages.en?.support, row.error?.split('\n')[0] ?? '');
    await flush();
    await page.close();
  }
}

function moleculeId(smiles) {
  return Molecule.fromSmiles(smiles).getIDCode();
}

function moleculeIdFromGraph(graph) {
  const molecule = new Molecule(Math.max(256, graph.atoms.length), Math.max(256, graph.bonds.length));
  const ids = new Map(graph.atoms.map(atom => [atom.id, molecule.addAtom(Molecule.getAtomicNoFromLabel(atom.element))]));
  for (const [from, to, order] of graph.bonds) {
    const bond = molecule.addBond(ids.get(from), ids.get(to));
    molecule.setBondType(bond, order === 2 ? Molecule.cBondTypeDouble : order === 3 ? Molecule.cBondTypeTriple : Molecule.cBondTypeSingle);
  }
  molecule.ensureHelperArrays(Molecule.cHelperParities);
  return molecule.getIDCode();
}

async function checkName(origin, input) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const { log, flush } = collect(page);
  const row = { input, log };
  results.external.push(row);
  try {
    await openApp(page, origin, 'en');
    await page.locator('[aria-controls="iupac-name-builder"]').click();
    await page.locator('#iupac-name-input').fill(input);
    await page.locator('#iupac-name-builder button[type=submit]').click();
    await page.waitForFunction(() => !document.querySelector('#iupac-name-input')
      || !!document.querySelector('.name-builder-feedback'), null, { timeout: 40_000 });
    row.feedback = await page.locator('.name-builder-feedback').allTextContents();
    row.notice = await page.locator('[role=status], [role=alert]').allTextContents();
    row.name = await page.locator('.iupac-dock-systematic-name').textContent();
    if (await page.locator('.iupac-dock-expand').isEnabled()) {
      row.explanation = await explain(page, `${tag}-name-${input.replaceAll(' ', '-')}`, input === 'aspirin');
      const identity = page.locator('.iupac-dock-origin').filter({ hasText: /PubChem identity|Alternative synonyms/ });
      await page.locator('.iupac-dock-expand').click();
      await identity.first().waitFor({ timeout: 4500 }).catch(() => {});
      row.pubChemVisible = await identity.allTextContents();
    }
  } catch (error) {
    row.error = error.message;
  } finally {
    console.log('constructor', input, row.name, row.feedback, row.error?.split('\n')[0] ?? '');
    await flush();
    await page.close();
  }
}

try {
  const origin = await launch();
  for (const item of molecules.filter(row => !requestedIds || requestedIds.includes(row.id))) await checkStructure(origin, item);
  if (!requestedIds) for (const input of ['ethanol', 'aspirin', 'phase13a unrecognized molecule']) await checkName(origin, input);
  await close();
  const restartedOrigin = await launch();
  const page = await browser.newPage();
  await openApp(page, restartedOrigin, 'en');
  await page.locator(selectSmiles).click();
  await page.locator('#smiles-text-input').fill('CC(C)CC');
  await page.locator('#smiles-interop-panel button[type=submit]').click();
  await page.locator('#smiles-feedback[role=status]').waitFor();
  results.runs.at(-1).restartedName = await page.locator('.iupac-dock-systematic-name').textContent();
  await page.close();
} catch (error) {
  results.error = { message: error.message, cause: error.cause?.message };
  process.exitCode = 1;
} finally {
  await close();
  await writeFile(new URL(`${tag}-browser.json`, evidence), JSON.stringify(results, null, 2) + '\n');
  if (results.cases.some(row => row.error) || results.external.some(row => row.error)) process.exitCode = 1;
}
