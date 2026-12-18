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

const ADMIN = ['admin', 's3cret:pass'] as const;

async function startApp(options: { admin?: boolean } = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'flowsketch-auth-'));
  await fs.writeFile(path.join(dir, 'index.html'), '<!doctype html><title>FlowSketch</title>');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule.register({ dataDir: dir })] }).compile();
  const app = moduleRef.createNestApplication({ bodyParser: false });
  configureApp(app, {
    staticDir: dir,
    admin: options.admin === false ? undefined : { user: ADMIN[0], password: ADMIN[1] },
  });
  await app.init();
  return { app, dir, http: request(app.getHttpServer()) };
}

describe('Accounts, sessions and the admin area (e2e)', () => {
  let app: INestApplication;
  let dir: string;
  let http: ReturnType<typeof request>;

  before(async () => {
    ({ app, dir, http } = await startApp());
  });

  after(async () => {
    await app.close();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('answers the health check and serves the UI without credentials', async () => {
    assert.deepEqual((await http.get('/api/health').expect(200)).body, { status: 'ok' });
    assert.match((await http.get('/').expect(200)).text, /FlowSketch/);
  });

  it('requires a session for drawings', async () => {
    const res = await http.get('/api/drawings').expect(401);
    assert.equal(res.body.error, 'Unauthorized');
    await http.post('/api/drawings').send({}).expect(401);
    await http.get('/api/drawings').set('Cookie', 'fs_session=forged.1.9999999999999.abc').expect(401);
    await http.get('/api/auth/me').expect(401);
  });

  it('protects the admin UI and API with Basic Auth', async () => {
    const page = await http.get('/admin/').expect(401);
    assert.match(page.headers['www-authenticate'], /^Basic realm="FlowSketch Admin"/);
    await http.get('/admin/api/users').expect(401);
    await http.get('/admin/api/users').auth(ADMIN[0], 'wrong').expect(401);
    await http.get('/admin/api/drawings').auth('other', ADMIN[1]).expect(401);
    await http.get('/admin').auth(...ADMIN).expect(301).expect('Location', '/admin/');
    assert.match((await http.get('/admin/').auth(...ADMIN).expect(200)).text, /FlowSketch/);
    await http.get('/admin/api/users').auth(...ADMIN).expect(200);
  });

  it('does not let a user session into the admin API', async () => {
    const { cookie } = await signIn(app, 'sneaky@example.com');
    await http.get('/admin/api/users').set('Cookie', cookie).expect(401);
  });

  it('invites a user: one-time token, invite page, passkey options', async () => {
    const created = await http.post('/admin/api/users').auth(...ADMIN).send({ email: '  New.User@Example.com ' }).expect(201);
    const { user, inviteToken } = created.body;
    assert.equal(user.email, 'new.user@example.com');
    assert.equal(user.passkeys.length, 0);
    assert.equal(user.invite.expired, false);
    assert.ok(inviteToken.length >= 40);

    // Only the hash of the token is stored.
    const stored = await fs.readFile(path.join(dir, 'auth', 'users.json'), 'utf8');
    assert.ok(!stored.includes(inviteToken));

    const invite = (await http.get(`/api/auth/invite/${inviteToken}`).expect(200)).body;
    assert.equal(invite.email, 'new.user@example.com');
    await http.get('/api/auth/invite/not-a-real-token-at-all-123456').expect(404);

    const options = (await http.post('/api/auth/register/options').send({ token: inviteToken }).expect(200)).body;
    assert.ok(options.flowId);
    assert.equal(options.options.rp.id, 'localhost');
    assert.equal(options.options.user.name, 'new.user@example.com');
    assert.equal(options.options.authenticatorSelection.residentKey, 'required');

    // A garbage response is refused, and the flow cannot be replayed.
    await http
      .post('/api/auth/register/verify')
      .send({ token: inviteToken, flowId: options.flowId, response: { id: 'x', rawId: 'x', type: 'public-key', response: {} } })
      .expect(400);
    await http.post('/api/auth/register/verify').send({ token: inviteToken, flowId: options.flowId, response: {} }).expect(400);

    // A new invite replaces the old link.
    const again = (await http.post(`/admin/api/users/${user.id}/invite`).auth(...ADMIN).expect(200)).body;
    await http.get(`/api/auth/invite/${inviteToken}`).expect(404);
    await http.get(`/api/auth/invite/${again.inviteToken}`).expect(200);
  });

  it('refuses duplicate and invalid emails', async () => {
    await http.post('/admin/api/users').auth(...ADMIN).send({ email: 'dup@example.com' }).expect(201);
    const dup = await http.post('/admin/api/users').auth(...ADMIN).send({ email: 'DUP@example.com' }).expect(409);
    assert.match(dup.body.message, /already exists/);
    await http.post('/admin/api/users').auth(...ADMIN).send({ email: 'not-an-email' }).expect(400);
  });

  it('starts a sign-in with a discoverable-credential challenge', async () => {
    const res = (await http.post('/api/auth/login/options').expect(200)).body;
    assert.ok(res.flowId);
    assert.ok(res.options.challenge);
    assert.equal(res.options.rpId, 'localhost');
    assert.equal(res.options.allowCredentials, undefined);
    await http.post('/api/auth/login/verify').send({ flowId: res.flowId, response: { id: 'unknown' } }).expect(401);
  });

  it('keeps each account to its own drawings; the admin sees all', async () => {
    const alice = await signIn(app, 'alice@example.com');
    const bob = await signIn(app, 'bob@example.com');
    assert.deepEqual((await http.get('/api/auth/me').set('Cookie', alice.cookie).expect(200)).body, {
      id: alice.userId,
      email: 'alice@example.com',
    });

    const a = (await http.post('/api/drawings').set('Cookie', alice.cookie).send({ name: 'Alice chart' }).expect(201)).body;
    assert.equal(a.ownerId, alice.userId);
    await http.post('/api/drawings').set('Cookie', bob.cookie).send({ name: 'Bob chart' }).expect(201);

    const aliceList = (await http.get('/api/drawings').set('Cookie', alice.cookie).expect(200)).body;
    assert.deepEqual(aliceList.map((d: { name: string }) => d.name), ['Alice chart']);

    // Bob cannot read, change, copy or delete Alice's drawing; it looks as if it did not exist.
    await http.get(`/api/drawings/${a.id}`).set('Cookie', bob.cookie).expect(404);
    await http.patch(`/api/drawings/${a.id}`).set('Cookie', bob.cookie).send({ name: 'Hacked' }).expect(404);
    await http.post(`/api/drawings/${a.id}/duplicate`).set('Cookie', bob.cookie).expect(404);
    await http.delete(`/api/drawings/${a.id}`).set('Cookie', bob.cookie).expect(404);

    const all = (await http.get('/admin/api/drawings').auth(...ADMIN).expect(200)).body;
    const names = all.map((d: { name: string }) => d.name);
    assert.ok(names.includes('Alice chart') && names.includes('Bob chart'));
    assert.equal(all.find((d: { id: string }) => d.id === a.id).ownerEmail, 'alice@example.com');
    await http.get(`/admin/api/drawings/${a.id}`).auth(...ADMIN).expect(200);

    // Transfer to Bob.
    await http.post(`/admin/api/drawings/${a.id}/owner`).auth(...ADMIN).send({ ownerId: bob.userId }).expect(200);
    await http.get(`/api/drawings/${a.id}`).set('Cookie', alice.cookie).expect(404);
    await http.get(`/api/drawings/${a.id}`).set('Cookie', bob.cookie).expect(200);

    const users = (await http.get('/admin/api/users').auth(...ADMIN).expect(200)).body;
    assert.equal(users.find((u: { id: string }) => u.id === bob.userId).drawingCount, 2);
  });

  it('ends sessions on "sign out everywhere" and on delete', async () => {
    const carol = await signIn(app, 'carol@example.com');
    await http.get('/api/drawings').set('Cookie', carol.cookie).expect(200);
    await http.post(`/admin/api/users/${carol.userId}/sign-out`).auth(...ADMIN).expect(204);
    await http.get('/api/drawings').set('Cookie', carol.cookie).expect(401);

    const dave = await signIn(app, 'dave@example.com');
    const d = (await http.post('/api/drawings').set('Cookie', dave.cookie).send({ name: 'Dave chart' }).expect(201)).body;
    await http.delete(`/admin/api/users/${dave.userId}`).auth(...ADMIN).expect(204);
    await http.get('/api/drawings').set('Cookie', dave.cookie).expect(401);
    // The drawing is kept for the admin.
    await http.get(`/admin/api/drawings/${d.id}`).auth(...ADMIN).expect(200);
  });

  it('clears the cookie on logout', async () => {
    const res = await http.post('/api/auth/logout').expect(204);
    assert.match(String(res.headers['set-cookie']), /fs_session=;/);
  });

  it('refuses cross-site state changes', async () => {
    const { cookie } = await signIn(app, 'eve@example.com');
    await http.post('/api/drawings').set('Cookie', cookie).set('Sec-Fetch-Site', 'cross-site').send({}).expect(403);
    await http.post('/admin/api/users').auth(...ADMIN).set('Sec-Fetch-Site', 'cross-site').send({ email: 'x@example.com' }).expect(403);
    await http.post('/api/drawings').set('Cookie', cookie).set('Sec-Fetch-Site', 'same-origin').send({}).expect(201);
  });
});

describe('Admin area switched off (e2e)', () => {
  it('answers 404 when no admin credentials are configured', async () => {
    const { app, dir, http } = await startApp({ admin: false });
    try {
      const res = await http.get('/admin/api/users').auth(...ADMIN).expect(404);
      assert.match(res.body.message, /ADMIN_USER/);
    } finally {
      await app.close();
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
