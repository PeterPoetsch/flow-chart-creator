/**
 * End-to-end smoke test against the production build.
 *
 *   npm run build && npm run test:smoke
 *
 * Starts the NestJS server (which serves the built frontend) with a temporary data
 * directory, then: creates a drawing → adds and connects nodes → waits for autosave →
 * reloads → checks everything persisted → checks the library card.
 *
 * Needs a Chromium for Playwright: `npx playwright install chromium`
 * (or set PLAYWRIGHT_CHROMIUM_PATH to an existing Chromium binary).
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = 3900 + Math.floor(Math.random() * 90);
const baseUrl = `http://127.0.0.1:${port}`;

if (!existsSync(path.join(root, 'backend/dist/main.js')) || !existsSync(path.join(root, 'frontend/dist/index.html'))) {
  console.error('Build first: npm run build');
  process.exit(1);
}

const dataDir = await mkdtemp(path.join(os.tmpdir(), 'flowsketch-smoke-'));
const server = spawn(process.execPath, ['backend/dist/main.js'], {
  cwd: root,
  env: { ...process.env, PORT: String(port), DATA_DIR: dataDir },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', (d) => (serverLog += d));
server.stderr.on('data', (d) => (serverLog += d));

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(`${baseUrl}/api/drawings`);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Server did not start:\n${serverLog}`);
}

const step = (msg) => console.log(`  ✔ ${msg}`);
let browser;
try {
  await waitForServer();
  step('server started and serves the API');

  browser = await chromium.launch(
    process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {},
  );
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.goto(baseUrl);
  await page.getByText('No drawings yet').waitFor();
  step('frontend served by NestJS; empty library shown');

  await page.getByRole('button', { name: 'New drawing' }).first().click();
  await page.locator('.react-flow__pane').waitFor();
  step('new drawing opened in the editor');

  const pane = page.locator('.react-flow__pane');
  const drop = (type, x, y) => page.getByTestId(`palette-${type}`).dragTo(pane, { targetPosition: { x, y } });
  await drop('start', 150, 250);
  await drop('decision', 450, 250);
  await page.getByTestId('palette-end').click();
  assert.equal(await page.locator('.react-flow__node').count(), 3);
  step('nodes added by drag-and-drop and by click');

  const ids = await page.$$eval('.react-flow__node', (els) => els.map((e) => e.dataset.id));
  const handle = (id, h) => page.locator(`.react-flow__node[data-id="${id}"] .react-flow__handle[data-handleid="${h}"]`);
  async function connect(a, ha, b, hb) {
    const s = await handle(a, ha).boundingBox();
    const t = await handle(b, hb).boundingBox();
    await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2);
    await page.mouse.down();
    await page.mouse.move((s.x + t.x) / 2, (s.y + t.y) / 2, { steps: 5 });
    await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 5 });
    await page.mouse.up();
  }
  await connect(ids[0], 'output', ids[1], 'input');
  await connect(ids[1], 'yes', ids[2], 'input');
  assert.equal(await page.locator('.react-flow__edge').count(), 2);
  await page.locator('.fs-edge-label', { hasText: 'Yes' }).waitFor();
  step('nodes connected; Decision Yes branch labelled');

  await page.locator(`.react-flow__node[data-id="${ids[1]}"]`).click();
  await page.locator('#node-label').fill('Qualified?');
  await page.getByLabel('Drawing name').fill('Smoke test journey');
  await page.locator('header').getByText('Saved').waitFor({ timeout: 5000 });
  step('inspector edit and rename autosaved');

  await page.reload();
  await page.locator('.react-flow__node').first().waitFor();
  assert.equal(await page.locator('.react-flow__node').count(), 3);
  assert.equal(await page.locator('.react-flow__edge').count(), 2);
  assert.match(await page.locator(`.react-flow__node[data-id="${ids[1]}"]`).innerText(), /Qualified\?/);
  assert.equal(await page.getByLabel('Drawing name').inputValue(), 'Smoke test journey');
  step('drawing survived a page refresh');

  await page.getByRole('button', { name: 'Back to library' }).click();
  const card = page.locator('article', { hasText: 'Smoke test journey' });
  await card.waitFor();
  assert.match(await card.innerText(), /3 nodes/);
  assert.equal(await card.locator('svg polygon').count(), 1, 'preview shows the decision diamond');
  step('library card shows name, node count and preview');

  assert.deepEqual(pageErrors, []);
  console.log('\nSmoke test passed.');
} catch (error) {
  console.error('\nSmoke test FAILED:', error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill();
  await rm(dataDir, { recursive: true, force: true });
}
