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

describe('Basic auth and health check (e2e)', () => {
  let app: INestApplication;
  let dir: string;
  let http: ReturnType<typeof request>;

  before(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'flowsketch-auth-'));
    await fs.writeFile(path.join(dir, 'index.html'), '<!doctype html><title>FlowSketch</title>');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule.register({ dataDir: dir })] }).compile();
    app = moduleRef.createNestApplication({ bodyParser: false });
    configureApp(app, { staticDir: dir, basicAuth: { user: 'team', password: 's3cret:pass' } });
    await app.init();
    http = request(app.getHttpServer());
  });

  after(async () => {
    await app.close();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('answers the health check without credentials', async () => {
    const res = await http.get('/api/health').expect(200);
    assert.deepEqual(res.body, { status: 'ok' });
  });

  it('asks for credentials on the API and the UI', async () => {
    const api = await http.get('/api/drawings').expect(401);
    assert.match(api.headers['www-authenticate'], /^Basic realm="FlowSketch"/);
    assert.equal(api.body.statusCode, 401);
    await http.get('/').expect(401);
  });

  it('rejects wrong credentials', async () => {
    await http.get('/api/drawings').auth('team', 'wrong').expect(401);
    await http.get('/api/drawings').auth('other', 's3cret:pass').expect(401);
  });

  it('accepts the right credentials (passwords may contain colons)', async () => {
    await http.get('/api/drawings').auth('team', 's3cret:pass').expect(200);
    const page = await http.get('/').auth('team', 's3cret:pass').expect(200);
    assert.match(page.text, /FlowSketch/);
  });
});
