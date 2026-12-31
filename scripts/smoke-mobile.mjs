/**
 * Mobile smoke test against the production build, on an emulated iPhone (Chromium, touch).
 *
 *   npm run build && npm run test:smoke:mobile
 *
 * Creates a drawing by touch only: add nodes → connect → edit in the bottom sheet →
 * delete → reload. Also checks that no screen scrolls sideways. Set SCREENSHOT_DIR to
 * keep screenshots. Browser setup is the same as for scripts/smoke.mjs.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = 4000 + Math.floor(Math.random() * 90);
const baseUrl = `http://127.0.0.1:${port}`;
const dataDir = await mkdtemp(path.join(os.tmpdir(), 'flowsketch-mobile-'));
const server = spawn(process.execPath, ['backend/dist/main.js'], {
  cwd: root,
  env: { ...process.env, PORT: String(port), DATA_DIR: dataDir },
  stdio: 'inherit',
});

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${baseUrl}/api/health`)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Server did not start (run npm run build first)');
}

const step = (msg) => console.log(`  ✔ ${msg}`);
let browser;
try {
  await waitForServer();
  browser = await chromium.launch(
    process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {},
  );
  const context = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  const shot = async (name) => {
    if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: path.join(process.env.SCREENSHOT_DIR, `${name}.png`) });
  };
  const assertFits = async (name) => {
    const [content, width] = await page.evaluate(() => [document.documentElement.scrollWidth, screen.width]);
    assert.ok(content <= width, `${name} is ${content}px wide on a ${width}px screen`);
  };
  const button = (name) => page.getByRole('button', { name, exact: true });
  const nodes = page.locator('.react-flow__node');
  const node = (label) => nodes.filter({ hasText: label });

  await page.goto(baseUrl);
  await page.getByText('No drawings yet').waitFor();
  await assertFits('library');
  await button('New drawing').first().tap();
  await page.locator('.react-flow__pane').waitFor();
  await assertFits('editor');
  const canvas = await page.locator('.flow-canvas').boundingBox();
  assert.ok(canvas.width >= 380 && canvas.height >= 400, `canvas is only ${canvas.width}×${canvas.height}`);
  await shot('empty');
  step('library and editor fit the screen');

  for (const type of ['Start', 'Decision', 'End']) await button(`Add ${type}`).tap();
  assert.equal(await nodes.count(), 3);
  await button('Fit to view').tap();
  await page.waitForTimeout(300);
  step('nodes added with the bottom bar');

  await node('Start').tap();
  await button('Connect').tap();
  await node('Start').tap();
  await page.getByText('Tap a different node').waitFor();
  await node('Decision?').tap();
  await node('Decision?').tap();
  await shot('selected');
  await button('Connect Yes').tap();
  await shot('connecting');
  await node('End').tap();
  assert.equal(await page.locator('.react-flow__edge').count(), 2);
  await page.locator('.fs-edge-label', { hasText: 'Yes' }).waitFor();
  step('nodes connected by tapping');

  await node('Decision?').tap();
  await button('Edit').tap();
  const label = page.locator('#node-label');
  assert.equal(await label.evaluate((e) => getComputedStyle(e).fontSize), '16px', 'smaller text makes iOS zoom in');
  await label.fill('Qualified?');
  await page.waitForTimeout(300);
  await shot('editing');
  const sheet = await page.getByRole('region', { name: 'Inspector' }).boundingBox();
  const edited = await node('Qualified?').boundingBox();
  assert.ok(edited.y + edited.height <= sheet.y, 'the edited node stays visible above the sheet');
  await button('Done').tap();
  step('node edited in the bottom sheet');

  const box = await node('End').boundingBox();
  await button('Fit to view').tap();
  await page.waitForTimeout(300);
  const before = await node('End').boundingBox();
  assert.ok(box && before);
  const cdp = await context.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const [cx, cy] = [before.x + before.width / 2, before.y + before.height / 2];
  await touch('touchStart', cx, cy);
  for (let i = 1; i <= 6; i++) await touch('touchMove', cx + i * 10, cy + i * 5);
  await touch('touchEnd');
  const after = await node('End').boundingBox();
  assert.ok(after.x - before.x > 30, `node moved ${after.x - before.x}px`);
  step('node dragged with a finger');

  await button('Duplicate').tap();
  assert.equal(await nodes.count(), 4);
  await button('Delete').tap();
  assert.equal(await nodes.count(), 3);
  await page.locator('header').getByText('Saved').waitFor({ timeout: 5000 });
  await page.reload();
  await node('Qualified?').waitFor();
  assert.equal(await page.locator('.react-flow__edge').count(), 2);
  step('duplicate, delete and autosave work');

  await button('More').tap();
  await shot('more');
  const download = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: /PNG/ }).tap();
  assert.match((await download).suggestedFilename(), /\.png$/);
  await page.locator('.export-overlay').waitFor({ state: 'detached' });
  step('PNG export works');

  await button('Back to library').tap();
  await page.getByRole('button', { name: /^Actions for/ }).tap();
  await page.getByRole('menuitem', { name: 'Rename' }).tap();
  await page.locator('#prompt-input').fill('Phone journey');
  await button('Save').tap();
  await page.locator('article', { hasText: 'Phone journey' }).waitFor();
  await assertFits('library with drawings');
  step('drawing renamed from the library card menu');

  assert.deepEqual(pageErrors, []);
  console.log('\nMobile smoke test passed.');
} catch (error) {
  console.error('\nMobile smoke test FAILED:', error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill();
  await rm(dataDir, { recursive: true, force: true });
}
