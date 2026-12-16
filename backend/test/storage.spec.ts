import 'reflect-metadata';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { DrawingStorageService } from '../src/drawings/drawing-storage.service.js';
import type { Drawing } from '../src/drawings/interfaces/drawing.interface.js';

function makeDrawing(storage: DrawingStorageService, overrides: Partial<Drawing> = {}): Drawing {
  const now = new Date().toISOString();
  return {
    id: storage.newId(),
    name: 'Test',
    description: '',
    version: 1,
    createdAt: now,
    updatedAt: now,
    viewport: { x: 0, y: 0, zoom: 1 },
    nodes: [
      { id: 'a', type: 'start', position: { x: 0, y: 0 }, data: { label: 'Start' } },
      { id: 'b', type: 'end', position: { x: 200, y: 0 }, data: { label: 'End', accent: 'red' } },
    ],
    edges: [{ id: 'e', source: 'a', target: 'b', sourceHandle: null, targetHandle: null }],
    ...overrides,
  };
}

describe('DrawingStorageService', () => {
  let dir: string;
  let storage: DrawingStorageService;

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'flowsketch-storage-'));
    storage = new DrawingStorageService(path.join(dir, 'data'));
  });
  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('creates the data directory automatically', async () => {
    assert.deepEqual(await storage.list(), []);
    await fs.access(path.join(dir, 'data', 'drawings'));
    await fs.access(path.join(dir, 'data', 'index.json'));
  });

  it('writes pretty-printed JSON and an index summary with preview geometry', async () => {
    const d = makeDrawing(storage);
    await storage.write(d);
    const raw = await fs.readFile(path.join(dir, 'data', 'drawings', `${d.id}.json`), 'utf8');
    assert.match(raw, /^\{\n {2}"id"/);
    assert.deepEqual(JSON.parse(raw), d);

    const [summary] = await storage.list();
    assert.equal(summary.id, d.id);
    assert.equal(summary.nodeCount, 2);
    assert.equal(summary.edgeCount, 1);
    assert.deepEqual(summary.preview.edges, [[0, 1]]);
    assert.equal(summary.preview.nodes[1].accent, 'red');
  });

  it('keeps exactly one backup of the previous version', async () => {
    const d = makeDrawing(storage);
    await storage.write(d);
    await storage.write({ ...d, name: 'Second' });
    await storage.write({ ...d, name: 'Third' });
    const file = path.join(dir, 'data', 'drawings', `${d.id}.json`);
    assert.equal(JSON.parse(await fs.readFile(`${file}.bak`, 'utf8')).name, 'Second');
    assert.equal((await storage.read(d.id)).name, 'Third');
    const files = await fs.readdir(path.join(dir, 'data', 'drawings'));
    assert.deepEqual(files.sort(), [`${d.id}.json`, `${d.id}.json.bak`]);
  });

  it('falls back to the backup when the main file is corrupt', async () => {
    const d = makeDrawing(storage);
    await storage.write(d);
    await storage.write({ ...d, name: 'Second' });
    await fs.writeFile(path.join(dir, 'data', 'drawings', `${d.id}.json`), '{ broken');
    assert.equal((await storage.read(d.id)).name, 'Test');
  });

  it('sorts summaries by updatedAt descending', async () => {
    const older = makeDrawing(storage, { name: 'Older', updatedAt: '2026-01-01T00:00:00.000Z' });
    const newer = makeDrawing(storage, { name: 'Newer', updatedAt: '2026-06-01T00:00:00.000Z' });
    await storage.write(older);
    await storage.write(newer);
    assert.deepEqual((await storage.list()).map((s) => s.name), ['Newer', 'Older']);
  });

  it('rebuilds a missing or corrupt index from the drawing files', async () => {
    const d = makeDrawing(storage);
    await storage.write(d);
    await fs.writeFile(path.join(dir, 'data', 'index.json'), 'not json');
    assert.deepEqual((await storage.list()).map((s) => s.id), [d.id]);

    await fs.rm(path.join(dir, 'data', 'index.json'));
    const fresh = new DrawingStorageService(path.join(dir, 'data'));
    assert.deepEqual((await fresh.list()).map((s) => s.id), [d.id]);
  });

  it('deletes the drawing, its backup and its index entry', async () => {
    const d = makeDrawing(storage);
    await storage.write(d);
    await storage.write(d);
    await storage.delete(d.id);
    assert.deepEqual(await fs.readdir(path.join(dir, 'data', 'drawings')), []);
    assert.deepEqual(await storage.list(), []);
    await assert.rejects(storage.read(d.id), { status: 404 });
  });

  it('rejects ids containing path traversal or separators', () => {
    for (const bad of ['..', '../etc/passwd', 'a/b', 'a\\b', '..%2F']) {
      assert.throws(() => storage.assertValidId(bad), { status: 400 }, bad);
    }
    assert.throws(() => storage.assertValidId('not-a-uuid'), { status: 404 });
  });

  it('serialises concurrent writes so the index stays consistent', async () => {
    const drawings = Array.from({ length: 25 }, () => makeDrawing(storage));
    await Promise.all(drawings.map((d) => storage.write(d)));
    assert.equal((await storage.list()).length, 25);
    const leftovers = (await fs.readdir(path.join(dir, 'data', 'drawings'))).filter((f) => f.endsWith('.tmp'));
    assert.deepEqual(leftovers, []);
  });
});
