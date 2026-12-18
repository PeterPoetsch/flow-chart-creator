/**
 * End-to-end smoke test against the production build.
 *
 *   npm run build && npm run test:smoke
 *
 * Starts the NestJS server (which serves the built frontend) with a temporary data
 * directory, then: admin invites a user → the user creates a passkey (Chromium's virtual
 * authenticator) → creates a drawing → adds and connects nodes → waits for autosave →
 * reloads → checks everything persisted → signs out and in again with the passkey →
 * a second user cannot see the drawing → the admin area shows every drawing.
 *
 * Needs a Chromium for Playwright: `npx playwright install chromium`
 * (or set PLAYWRIGHT_CHROMIUM_PATH to an existing Chromium binary).
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = 3900 + Math.floor(Math.random() * 90);
// Passkeys need a domain (not an IP address) as relying party: use localhost.
const baseUrl = `http://localhost:${port}`;
const apiUrl = `http://127.0.0.1:${port}`;
const admin = { username: 'smoke-admin', password: 'smoke-pass' };
const adminAuth = 'Basic ' + Buffer.from(`${admin.username}:${admin.password}`).toString('base64');

if (!existsSync(path.join(root, 'backend/dist/main.js')) || !existsSync(path.join(root, 'frontend/dist/index.html'))) {
  console.error('Build first: npm run build');
  process.exit(1);
}

const dataDir = await mkdtemp(path.join(os.tmpdir(), 'flowsketch-smoke-'));
const server = spawn(process.execPath, ['backend/dist/main.js'], {
  cwd: root,
  env: {
    ...process.env,
    HOST: '127.0.0.1',
    PORT: String(port),
    DATA_DIR: dataDir,
    APP_ORIGIN: baseUrl,
    ADMIN_USER: admin.username,
    ADMIN_PASSWORD: admin.password,
    BASIC_AUTH_USER: '',
    BASIC_AUTH_PASSWORD: '',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', (d) => (serverLog += d));
server.stderr.on('data', (d) => (serverLog += d));

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(`${apiUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Server did not start:\n${serverLog}`);
}

const step = (msg) => console.log(`  ✔ ${msg}`);

/** Creates an account through the admin API and returns its invite link. */
async function invite(email) {
  const res = await fetch(`${apiUrl}/admin/api/users`, {
    method: 'POST',
    headers: { Authorization: adminAuth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  assert.equal(res.status, 201, await res.clone().text());
  const { inviteToken } = await res.json();
  return `${baseUrl}/#/invite/${inviteToken}`;
}

/** A browser profile with a platform authenticator that stores passkeys and always says yes. */
async function newPasskeyContext(browser) {
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  return { context, page };
}
let browser;
try {
  await waitForServer();
  step('server started');

  const unauthenticated = await fetch(`${apiUrl}/api/drawings`);
  assert.equal(unauthenticated.status, 401);
  assert.equal((await fetch(`${apiUrl}/admin/api/users`)).status, 401);
  step('drawings need a session; the admin API needs Basic Auth');

  browser = await chromium.launch(
    process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {},
  );
  const { page } = await newPasskeyContext(browser);
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.goto(baseUrl);
  await page.getByRole('button', { name: 'Sign in with passkey' }).waitFor();
  step('signed-out visitors see the sign-in screen');

  await page.goto(await invite('alice@example.com'));
  await page.getByText('alice@example.com').waitFor();
  await page.getByRole('button', { name: 'Create passkey' }).click();
  await page.getByText('No drawings yet').waitFor();
  step('invite link → passkey created → signed in; empty library shown');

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

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  await page.getByRole('menuitem', { name: /JSON file/ }).click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), 'smoke-test-journey.json');
  const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
  assert.equal(exported.format, 'flowsketch');
  assert.equal(exported.nodes.length, 3);
  assert.equal(exported.edges.length, 2);
  step('editor exports the drawing as JSON');

  await page.getByRole('button', { name: 'Back to library' }).click();
  const card = page.locator('article', { hasText: 'Smoke test journey' });
  await card.waitFor();
  assert.match(await card.innerText(), /3 nodes/);
  assert.equal(await card.locator('svg polygon').count(), 1, 'preview shows the decision diamond');
  step('library card shows name, node count and preview');

  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await page.getByLabel('JSON', { exact: true }).fill(JSON.stringify({ ...exported, name: 'Re-imported journey' }));
  await page.getByText('3 nodes, 2 connections').waitFor();
  await page.getByRole('button', { name: 'Import as new drawing' }).click();
  await page.locator('.react-flow__node').first().waitFor();
  assert.equal(await page.locator('.react-flow__node').count(), 3);
  assert.equal(await page.locator('.react-flow__edge').count(), 2);
  assert.equal(await page.getByLabel('Drawing name').inputValue(), 'Re-imported journey');
  step('JSON export imports back as a new drawing');

  await page.getByRole('button', { name: 'Back to library' }).click();
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await page.getByRole('tab', { name: 'Mermaid' }).click();
  await page
    .getByLabel('Mermaid flowchart')
    .fill('flowchart LR\n  A([Visit]) --> B{Buy?}\n  B -->|Yes| C([Order])\n  B -->|No| D[Newsletter] --> A2([Bye])');
  await page.getByText('5 nodes, 4 connections').waitFor();
  await page.getByRole('button', { name: 'Import as new drawing' }).click();
  await page.locator('.react-flow__node').first().waitFor();
  assert.equal(await page.locator('.react-flow__node').count(), 5);
  await page.locator('.fs-edge-label', { hasText: 'Yes' }).waitFor();
  step('Mermaid flowchart imports with automatic layout');
  await page.getByRole('button', { name: 'Back to library' }).click();

  await page.getByRole('button', { name: 'Account' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await page.getByRole('button', { name: 'Sign in with passkey' }).click();
  await page.locator('article', { hasText: 'Smoke test journey' }).waitFor();
  step('signed out and back in with the passkey');

  const bob = await newPasskeyContext(browser);
  await bob.page.goto(await invite('bob@example.com'));
  await bob.page.getByRole('button', { name: 'Create passkey' }).click();
  await bob.page.getByText('No drawings yet').waitFor();
  await bob.context.close();
  step("a second user does not see the first user's drawing");

  const adminContext = await browser.newContext({ httpCredentials: admin });
  const adminPage = await adminContext.newPage();
  await adminPage.goto(`${baseUrl}/admin/`);
  const adminCard = adminPage.locator('article', { hasText: 'Smoke test journey' });
  await adminCard.waitFor();
  assert.match(await adminCard.innerText(), /alice@example\.com/);
  await adminPage.getByRole('link', { name: 'Users' }).click();
  await adminPage.getByRole('cell', { name: 'bob@example.com', exact: true }).waitFor();
  await adminContext.close();
  step('admin area lists every drawing with its owner, and the users');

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
