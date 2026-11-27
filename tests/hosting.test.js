import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';
import { createApp } from '../server/app.js';
import { checkBackend } from '../scripts/check-backend.mjs';

test('hosting: preflight accepts the real API and rejects static HTML mistaken for an API', async (t) => {
  const dataDir = await mkdtemp(join(tmpdir(), 'yearbook-hosting-'));
  const app = createApp({ dataDir });
  const api = await new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
  });
  const staticSite = createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end('<!doctype html><title>Frontend only</title>');
  });
  await new Promise((resolve) => staticSite.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await Promise.all([api, staticSite].map((server) => new Promise((resolve) => server.close(resolve))));
    app.locals.close();
    await rm(dataDir, { recursive: true, force: true });
  });
  await checkBackend(`http://127.0.0.1:${api.address().port}`);
  await assert.rejects(checkBackend(`http://127.0.0.1:${staticSite.address().port}`), /bukan JSON/);
});

test('hosting: Vercel cannot build another frontend-only deployment without a backend', () => {
  const env = { ...process.env, VERCEL: '1', YEARBOOK_API_URL: '' };
  const check = spawnSync(process.execPath, ['scripts/check-backend.mjs'], { env, encoding: 'utf8' });
  assert.equal(check.status, 1);
  assert.match(check.stderr, /YEARBOOK_API_URL belum diatur/);
  const config = spawnSync(process.execPath, ['--input-type=module', '-e', "await import('./vercel.mjs')"], { env, encoding: 'utf8' });
  assert.equal(config.status, 1);
  assert.match(config.stderr, /YEARBOOK_API_URL belum diatur/);
});
