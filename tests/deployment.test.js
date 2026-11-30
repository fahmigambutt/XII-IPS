import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { createServer as createTCPServer } from 'node:net';
import { createServer } from 'vite';
import sharp from 'sharp';
import { createApp } from '../server/app.js';
import { createAdmin } from '../server/database.js';
import { parsePublicOrigins } from '../server/origins.js';

const listen = (app) => new Promise((resolve) => {
  const server = app.listen(0, '127.0.0.1', () => resolve(server));
});
const close = (server) => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
const freePort = () => new Promise((resolve, reject) => {
  const probe = createTCPServer();
  probe.once('error', reject);
  probe.listen(0, '127.0.0.1', () => {
    const port = probe.address().port;
    probe.close((error) => error ? reject(error) : resolve(port));
  });
});

test('deployment: external proxy preserves login, CMS, moderated messages and uploaded files across restart', async (t) => {
  const dataDir = await mkdtemp(join(tmpdir(), 'yearbook-deployment-'));
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  let app, backend, proxy;
  t.after(async () => {
    if (proxy) await proxy.close();
    if (backend) await close(backend);
    app?.locals.close();
    assert.equal(dirname(resolve(dataDir)), resolve(tmpdir()));
    assert.ok(dataDir.includes('yearbook-deployment-'));
    await rm(dataDir, { recursive: true, force: true });
  });
  const options = { dataDir, production: true, secureCookies: false, publicOrigins: `${origin}, https://kelasips.vercel.app` };
  app = createApp(options);
  await createAdmin(app.locals.db, 'deployment-admin', 'deployment-test-password-759');
  backend = await listen(app);
  const target = `http://127.0.0.1:${backend.address().port}`;
  // External Vercel rewrites send the backend Host while preserving the browser Origin.
  proxy = await createServer({
    configFile: false,
    appType: 'custom',
    logLevel: 'silent',
    server: {
      host: '127.0.0.1', port, strictPort: true, cors: false,
      proxy: {
        '/api': { target, changeOrigin: true },
        '/uploads': { target, changeOrigin: true },
      },
    },
  });
  await proxy.listen();

  const request = (path, { method = 'GET', body, headers = {} } = {}) => fetch(`${origin}${path}`, {
    method,
    headers: { ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...headers },
    ...(body ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}),
  });
  const health = await request('/api/health');
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok', storage: 'sqlite' });
  assert.equal(health.headers.get('cache-control'), 'no-store');

  const login = await request('/api/auth/login', {
    method: 'POST', headers: { Origin: origin },
    body: { username: 'deployment-admin', password: 'deployment-test-password-759' },
  });
  assert.equal(login.status, 200);
  const { csrfToken } = await login.json();
  const setCookie = login.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);
  assert.equal(login.headers.get('access-control-allow-origin'), null);
  const cookie = setCookie.split(';')[0];
  const auth = { Origin: origin, Cookie: cookie, 'x-csrf-token': csrfToken };
  assert.equal((await request('/api/auth/session', { headers: { Cookie: cookie } })).status, 200);

  let content = await (await request('/api/content')).json();
  content.cover.tagline = 'Saved through the production reverse proxy';
  const noCSRF = await request('/api/admin/content', {
    method: 'PUT', headers: { Origin: origin, Cookie: cookie }, body: { content },
  });
  assert.equal(noCSRF.status, 403);
  const saved = await request('/api/admin/content', { method: 'PUT', headers: auth, body: { content } });
  assert.equal(saved.status, 200);
  content = await saved.json();
  assert.equal(content.cover.tagline, 'Saved through the production reverse proxy');

  const invalidOrigins = [
    'https://foreign-origin.example',
    'https://kelasips.vercel.app.attacker.example',
    'http://kelasips.vercel.app',
    'https://kelasips.vercel.app:444',
    'null',
  ];
  for (const rejectedOrigin of invalidOrigins) {
    const result = await request('/api/messages', {
      method: 'POST',
      headers: { Origin: rejectedOrigin, 'x-forwarded-host': 'kelasips.vercel.app' },
      body: { recipientId: 1, body: 'This request must be rejected before it reaches storage.' },
    });
    assert.equal(result.status, 403, `unexpectedly accepted Origin ${rejectedOrigin}`);
  }
  const backendOrigin = await fetch(`${target}/api/messages`, {
    method: 'POST', headers: { Origin: target, 'Content-Type': 'application/json' },
    body: JSON.stringify({ recipientId: 1, body: 'A matching backend Host must not bypass the configured public origin list.' }),
  });
  assert.equal(backendOrigin.status, 403);

  const pending = await request('/api/messages', {
    method: 'POST', headers: { Origin: origin },
    body: { recipientId: 1, body: 'Kenangan ini tersimpan setelah server dimulai ulang.', website: '' },
  });
  assert.equal(pending.status, 201);
  const message = await pending.json();
  assert.equal(message.status, 'pending');
  assert.deepEqual((await (await request('/api/messages')).json()).messages, []);
  const moderated = await request(`/api/admin/messages/${message.id}`, {
    method: 'PATCH', headers: auth, body: { status: 'approved' },
  });
  assert.equal(moderated.status, 200);
  assert.equal((await (await request('/api/messages')).json()).messages[0].id, message.id);

  const image = await sharp({ create: { width: 16, height: 24, channels: 3, background: '#8d422e' } }).png().toBuffer();
  const form = new FormData();
  form.set('file', new Blob([image], { type: 'image/png' }), 'portrait.png');
  const upload = await request('/api/admin/upload', { method: 'POST', headers: auth, body: form });
  assert.equal(upload.status, 201);
  const asset = await upload.json();
  assert.match(asset.url, /^\/uploads\/[a-f0-9-]{36}\.webp$/);
  const downloaded = await request(asset.url);
  assert.equal(downloaded.status, 200);
  assert.equal(downloaded.headers.get('content-type'), 'image/webp');
  const originalBytes = Buffer.from(await downloaded.arrayBuffer());
  assert.ok(originalBytes.length > 0);
  content.teacher.photo = asset.url;
  assert.equal((await request('/api/admin/content', { method: 'PUT', headers: auth, body: { content } })).status, 200);

  await proxy.close(); proxy = null;
  await close(backend); backend = null;
  app.locals.close(); app = null;
  app = createApp(options);
  backend = await listen(app);
  const restartedURL = `http://127.0.0.1:${backend.address().port}`;
  const persisted = await (await fetch(`${restartedURL}/api/content`)).json();
  assert.equal(persisted.cover.tagline, 'Saved through the production reverse proxy');
  assert.equal(persisted.teacher.photo, asset.url);
  assert.equal((await (await fetch(`${restartedURL}/api/messages`)).json()).messages[0].id, message.id);
  assert.deepEqual(Buffer.from(await (await fetch(`${restartedURL}${asset.url}`)).arrayBuffer()), originalBytes);
  assert.equal((await fetch(`${restartedURL}/api/auth/session`, { headers: { Cookie: cookie } })).status, 200);
});

test('deployment: malformed public origins reject startup instead of weakening origin checks', async () => {
  const dataDir = await mkdtemp(join(tmpdir(), 'yearbook-origins-'));
  try {
    for (const publicOrigins of [
      'kelasips.vercel.app',
      '*',
      'ftp://kelasips.vercel.app',
      'https://kelasips.vercel.app/book',
      'https://user:password@kelasips.vercel.app',
      'https://kelasips.vercel.app?query=1',
      'https://kelasips.vercel.app#fragment',
    ]) {
      let app;
      assert.throws(() => { app = createApp({ dataDir, publicOrigins }); }, undefined, `accepted ${publicOrigins}`);
      app?.locals.close();
    }
  } finally {
    assert.equal(dirname(resolve(dataDir)), resolve(tmpdir()));
    assert.ok(dataDir.includes('yearbook-origins-'));
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('deployment: wrangler.jsonc allows ipsbetheone.my.id, www.ipsbetheone.my.id, and kelasips.vercel.app while blocking lookalikes', async (t) => {
  const wranglerConfig = JSON.parse(await readFile(resolve(import.meta.dirname, '../wrangler.jsonc'), 'utf8'));
  const configuredOrigins = parsePublicOrigins(wranglerConfig.vars.PUBLIC_ORIGINS);
  assert.equal(configuredOrigins.has('https://ipsbetheone.my.id'), true);
  assert.equal(configuredOrigins.has('https://www.ipsbetheone.my.id'), true);
  assert.equal(configuredOrigins.has('https://kelasips.vercel.app'), true);

  const dataDir = await mkdtemp(join(tmpdir(), 'yearbook-custom-domain-'));
  const app = createApp({
    dataDir,
    production: true,
    secureCookies: false,
    publicOrigins: wranglerConfig.vars.PUBLIC_ORIGINS,
  });
  const server = await listen(app);
  t.after(async () => {
    await close(server);
    app.locals.close();
    await rm(dataDir, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  for (const allowedOrigin of ['https://ipsbetheone.my.id', 'https://www.ipsbetheone.my.id']) {
    const verifyRes = await fetch(`${base}/api/pavilion/verify-pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: allowedOrigin },
      body: JSON.stringify({ pin: 'adminxiiips' }),
    });
    assert.equal(verifyRes.status, 200, `expected ${allowedOrigin} to be accepted`);
  }

  for (const spoofedOrigin of [
    'http://ipsbetheone.my.id',
    'https://ipsbetheone.my.id.attacker.example',
    'https://evil-ipsbetheone.my.id',
  ]) {
    const spoofRes = await fetch(`${base}/api/pavilion/verify-pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: spoofedOrigin },
      body: JSON.stringify({ pin: 'adminxiiips' }),
    });
    assert.equal(spoofRes.status, 403, `expected ${spoofedOrigin} to be rejected`);
  }
});
