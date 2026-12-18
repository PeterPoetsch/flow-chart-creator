import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { signIn } from './helpers.js';

const validBody = {
  name: 'Customer onboarding journey',
  description: '',
  viewport: { x: 10, y: 20, zoom: 1.5 },
  nodes: [
    { id: 'n1', type: 'start', position: { x: 0, y: 0 }, data: { label: 'Sign up' } },
    {
      id: 'n2',
      type: 'decision',
      position: { x: 260, y: 180 },
      data: { label: 'Does the user qualify?', description: 'Eligibility check', accent: 'amber' },
    },
    { id: 'n3', type: 'end', position: { x: 500, y: 180 }, data: { label: 'Done' } },
  ],
  edges: [
    { id: 'e1', source: 'n1', target: 'n2', sourceHandle: 'output', targetHandle: 'input' },
    { id: 'e2', source: 'n2', target: 'n3', sourceHandle: 'yes', targetHandle: 'input', label: 'Yes', style: 'straight' },
  ],
};

describe('Drawings API (e2e)', () => {
  let app: INestApplication;
  let dir: string;
  let http: ReturnType<typeof request>;
  let cookie: string;

  before(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'flowsketch-e2e-'));
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.register({ dataDir: dir })],
    }).compile();
    app = moduleRef.createNestApplication({ bodyParser: false });
    configureApp(app, { corsOrigin: 'http://localhost:5173' });
    await app.init();
    http = request(app.getHttpServer());
    ({ cookie } = await signIn(app, 'owner@example.com'));
  });

  after(async () => {
    await app.close();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('creates a drawing with server-generated fields and defaults', async () => {
    const res = await http.post('/api/drawings').set('Cookie', cookie).send({}).expect(201);
    assert.match(res.body.id, /^[0-9a-f-]{36}$/);
    assert.equal(res.body.name, 'Untitled drawing');
    assert.equal(res.body.version, 1);
    assert.deepEqual(res.body.nodes, []);
    assert.deepEqual(res.body.edges, []);
    assert.deepEqual(res.body.viewport, { x: 0, y: 0, zoom: 1 });
  });

  it('replaces drawing state with PUT and ignores server-owned fields', async () => {
    const created = (await http.post('/api/drawings').set('Cookie', cookie).send({ name: 'First' }).expect(201)).body;
    const res = await http.put(`/api/drawings/${created.id}`).set('Cookie', cookie)
      .send({
        ...validBody,
        id: 'attacker-id',
        createdAt: '1999-01-01T00:00:00.000Z',
        updatedAt: '1999-01-01T00:00:00.000Z',
        version: 99,
        nodes: validBody.nodes.map((n) => ({ ...n, selected: true, measured: { width: 1, height: 1 } })),
      })
      .expect(200);
    assert.equal(res.body.id, created.id);
    assert.equal(res.body.createdAt, created.createdAt);
    assert.equal(res.body.version, 1);
    assert.ok(res.body.updatedAt > created.updatedAt);
    assert.equal(res.body.nodes[0].selected, undefined);
    assert.equal(res.body.nodes[0].measured, undefined);

    const fetched = (await http.get(`/api/drawings/${created.id}`).set('Cookie', cookie).expect(200)).body;
    assert.equal(fetched.name, validBody.name);
    assert.equal(fetched.nodes.length, 3);
    assert.equal(fetched.edges[1].label, 'Yes');
    assert.equal(fetched.edges[1].style, 'straight');
    assert.equal(fetched.edges[0].style, 'smoothstep');
    assert.deepEqual(fetched.viewport, validBody.viewport);
  });

  it('lists summaries sorted by updatedAt descending', async () => {
    const a = (await http.post('/api/drawings').set('Cookie', cookie).send({ name: 'A' })).body;
    const b = (await http.post('/api/drawings').set('Cookie', cookie).send({ name: 'B' })).body;
    await http.put(`/api/drawings/${a.id}`).set('Cookie', cookie).send({ ...validBody, name: 'A' }).expect(200);
    const list = (await http.get('/api/drawings').set('Cookie', cookie).expect(200)).body;
    const names = list.map((s: { name: string }) => s.name);
    assert.ok(names.indexOf('A') < names.indexOf('B'));
    const summary = list.find((s: { id: string }) => s.id === a.id);
    assert.equal(summary.nodeCount, 3);
    assert.equal(summary.edgeCount, 2);
    assert.equal(summary.preview.nodes.length, 3);
    assert.equal(summary.nodes, undefined);
    assert.ok(b.id);
  });

  it('renames with PATCH', async () => {
    const d = (await http.post('/api/drawings').set('Cookie', cookie).send({})).body;
    const res = await http.patch(`/api/drawings/${d.id}`).set('Cookie', cookie).send({ name: 'Renamed' }).expect(200);
    assert.equal(res.body.name, 'Renamed');
    await http.patch(`/api/drawings/${d.id}`).set('Cookie', cookie).send({ name: '' }).expect(400);
  });

  it('duplicates a drawing with a new id and a "Copy" suffix', async () => {
    const d = (await http.post('/api/drawings').set('Cookie', cookie).send({ name: 'Journey' })).body;
    await http.put(`/api/drawings/${d.id}`).set('Cookie', cookie).send({ ...validBody, name: 'Journey' }).expect(200);
    const copy = (await http.post(`/api/drawings/${d.id}/duplicate`).set('Cookie', cookie).expect(201)).body;
    assert.notEqual(copy.id, d.id);
    assert.equal(copy.name, 'Journey Copy');
    assert.equal(copy.nodes.length, 3);
  });

  it('deletes a drawing and its backup', async () => {
    const d = (await http.post('/api/drawings').set('Cookie', cookie).send({})).body;
    await http.put(`/api/drawings/${d.id}`).set('Cookie', cookie).send(validBody).expect(200);
    await http.delete(`/api/drawings/${d.id}`).set('Cookie', cookie).expect(204);
    await http.get(`/api/drawings/${d.id}`).set('Cookie', cookie).expect(404);
    await http.delete(`/api/drawings/${d.id}`).set('Cookie', cookie).expect(404);
    const files = await fs.readdir(path.join(dir, 'drawings'));
    assert.ok(!files.some((f) => f.startsWith(d.id)));
  });

  it('returns 404 with the consistent error shape for missing drawings', async () => {
    const res = await http.get('/api/drawings/00000000-0000-4000-8000-000000000000').set('Cookie', cookie).expect(404);
    assert.deepEqual(Object.keys(res.body).sort(), ['error', 'message', 'statusCode']);
    assert.equal(res.body.statusCode, 404);
    assert.equal(res.body.error, 'Not Found');
    assert.equal(typeof res.body.message, 'string');
  });

  it('returns 400 for invalid payloads', async () => {
    const d = (await http.post('/api/drawings').set('Cookie', cookie).send({})).body;
    const cases: Array<Record<string, unknown>> = [
      { ...validBody, nodes: 'nope' },
      { ...validBody, name: '' },
      { ...validBody, viewport: { x: 0, y: 0 } },
      { ...validBody, nodes: [{ ...validBody.nodes[0], type: 'process' }] },
      { ...validBody, nodes: [{ ...validBody.nodes[0], data: { label: 'x', accent: '#ff0000' } }] },
      { ...validBody, edges: [{ ...validBody.edges[0], target: 'missing' }] },
      { ...validBody, nodes: [validBody.nodes[0], validBody.nodes[0]], edges: [] },
      { ...validBody, edges: [{ ...validBody.edges[0], style: 'curvy' }] },
    ];
    for (const body of cases) {
      const res = await http.put(`/api/drawings/${d.id}`).set('Cookie', cookie).send(body);
      assert.equal(res.status, 400, JSON.stringify(body).slice(0, 120));
      assert.equal(res.body.error, 'Bad Request');
      assert.equal(typeof res.body.message, 'string');
    }
    const malformed = await http.put(`/api/drawings/${d.id}`).set('Cookie', cookie)
      .set('content-type', 'application/json')
      .send('{bad json');
    assert.equal(malformed.status, 400);
  });

  it('rejects path traversal in ids', async () => {
    await http.get('/api/drawings/..%2F..%2Fetc%2Fpasswd').set('Cookie', cookie).expect(400);
    await http.get('/api/drawings/..').set('Cookie', cookie).expect((res) => assert.ok([400, 404].includes(res.status)));
  });

  it('allows CORS only for the configured origin', async () => {
    const ok = await http.get('/api/drawings').set('Cookie', cookie).set('Origin', 'http://localhost:5173');
    assert.equal(ok.headers['access-control-allow-origin'], 'http://localhost:5173');
    const other = await http.get('/api/drawings').set('Cookie', cookie).set('Origin', 'http://evil.example');
    assert.notEqual(other.headers['access-control-allow-origin'], 'http://evil.example');
    assert.notEqual(other.headers['access-control-allow-origin'], '*');
  });
});
