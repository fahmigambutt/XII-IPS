import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import express from 'express';
import sharp from 'sharp';
import { createServer } from 'vite';
import { createApp } from '../server/app.js';
import { createAdmin } from '../server/database.js';
import { officialNames } from '../server/seed.js';

const projectDir = fileURLToPath(new URL('../', import.meta.url));
const outputDir = join(projectDir, 'docs', 'qa');
const dataDir = await mkdtemp(join(tmpdir(), 'xii-afterframe-admin-qa-'));
const username = 'qa-admin';
const password = randomBytes(24).toString('base64url');
const results = { suite: 'isolated-admin-studio', startedAt: new Date().toISOString(), checks: [], browserErrors: [] };

let backend, vite, server, browser;

async function check(name, work) {
  const started = performance.now();
  try {
    await work();
    results.checks.push({ name, status: 'pass', durationMs: Math.round(performance.now() - started) });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.checks.push({ name, status: 'fail', durationMs: Math.round(performance.now() - started), error: error.message });
    throw error;
  }
}

async function launchBrowser() {
  if (process.env.BROWSER_EXECUTABLE) return chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE, headless: true });
  try { return await chromium.launch({ channel: 'chrome', headless: true }); }
  catch { return chromium.launch({ headless: true }); }
}

try {
  await mkdir(outputDir, { recursive: true });
  backend = createApp({ dataDir });
  await createAdmin(backend.locals.db, username, password);
  vite = await createServer({ root: projectDir, configFile: false, appType: 'custom', server: { middlewareMode: true, hmr: false } });
  const fixture = express();
  fixture.get('/admin-qa', (_req, res) =>
    res.type('html').send(`<!doctype html><html lang="id"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Admin QA</title></head><body style="margin:0"><div id="admin"></div><script type="module">
      import { mountAdmin } from '/src/admin.js';
      window.savedSnapshots = [];
      window.admin = await mountAdmin(document.querySelector('#admin'), { onSaved: c => window.savedSnapshots.push(c) });
    </script></body></html>`),
  );
  fixture.use(vite.middlewares);
  fixture.use(backend);
  server = await new Promise((done) => { const listener = fixture.listen(0, '127.0.0.1', () => done(listener)); });
  const base = `http://127.0.0.1:${server.address().port}`;

  browser = await launchBrowser();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(15000);
  page.on('pageerror', (error) => results.browserErrors.push(error.message));
  page.on('dialog', async (dialog) => { await dialog.accept(); });

  const nav = (sec) => page.locator(`.ad-sidebar [data-section="${sec}"]`).click();
  const getPublic = async () => (await fetch(`${base}/api/content`)).json();
  const getPublicMessages = async () => (await fetch(`${base}/api/messages`)).json();
  const save = async () => {
    await page.getByRole('button', { name: 'Simpan perubahan', exact: true }).click();
    await page.getByText('Perubahan berhasil disimpan dan dipublikasikan.').waitFor();
  };

  const png = await sharp({ create: { width: 320, height: 400, channels: 3, background: '#3a352c' } }).png().toBuffer();

  await check('Session protection, labeled login and password visibility toggle', async () => {
    await page.goto(`${base}/admin-qa`);
    await page.getByLabel('Username', { exact: true }).fill(username);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.locator('[data-action="show-password"]').click();
    assert.equal(await page.getByLabel('Password', { exact: true }).getAttribute('type'), 'text');
    assert.equal((await page.request.get(`${base}/api/admin/content`)).status(), 401);
    await page.locator('[data-admin-login] button[type="submit"]').click();
    await page.getByRole('heading', { name: 'Ringkasan', exact: true }).waitFor();
  });

  await check('All eight Admin Content Studio menus render cleanly', async () => {
    for (const sec of ['overview', 'identity', 'memories', 'teacher', 'students', 'messages', 'settings', 'backup']) {
      await nav(sec);
      assert.equal(await page.locator('.ad-notice.is-error:visible').count(), 0);
      assert.equal(await page.locator('.ad-header h1').count(), 1);
    }
  });

  await check('Identity draft preview, beforeunload guard, and persistent save', async () => {
    await nav('identity');
    await page.getByLabel('Tagline Utama', { exact: true }).fill('ARCHIVED BY XII IPS');
    assert.equal(await page.evaluate(() => window.admin.hasUnsavedChanges), true);
    assert.equal(
      await page.evaluate(() => {
        const ev = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(ev);
        return ev.defaultPrevented;
      }),
      true,
    );
    await page.getByRole('button', { name: 'Preview', exact: true }).click();
    await page.locator('dialog[open]').waitFor();
    await page.locator('[data-close-preview]').click();
    await save();
    assert.equal((await getPublic()).experience.tagline, 'ARCHIVED BY XII IPS');
    assert.equal(await page.evaluate(() => window.admin.hasUnsavedChanges), false);
  });

  await check('Teacher edit and 32 official students search + WebP photo upload + crop', async () => {
    await nav('teacher');
    await page.getByLabel('Mata pelajaran / peran', { exact: true }).fill('Ilmu Pengetahuan Sosial');
    await save();
    assert.equal((await getPublic()).teacher.subject, 'Ilmu Pengetahuan Sosial');

    await nav('students');
    assert.deepEqual(await page.locator('.ad-student-item strong').allTextContents(), officialNames);
    await page.locator('[data-student-search]').fill('ZASKIA');
    assert.equal(await page.locator('.ad-student-item').count(), 1);
    await page.locator('.ad-student-item').click();
    await page.locator('[data-upload="students.31.photo"]').setInputFiles({ name: 'zaskia.png', mimeType: 'image/png', buffer: png });
    await page.getByText('Media berhasil diunggah. Klik Simpan perubahan untuk menerbitkan.').waitFor();
    await page.locator('[data-crop][data-axis="0"]').fill('20');
    await save();
    const pub = await getPublic();
    assert.match(pub.students[31].photo, /^\/uploads\/.+\.webp$/);
    assert.equal(pub.students[31].position, '20% 50%');
  });

  await check('Memories Studio: add photo/video memory, tag students, and enforce publish consent toggle', async () => {
    await nav('memories');
    await page.locator('[data-action="add-memory"]').click();
    await page.getByLabel('Judul Dokumentasi', { exact: true }).fill('Momen Kelas Uji');
    await page.getByLabel('Koleksi / Kategori', { exact: true }).selectOption('unforgettable');
    await page.getByLabel('Tanggal Terverifikasi (opsional)', { exact: true }).fill('2026-10-05');
    await page.locator('[data-upload="memories.0.photo"]').setInputFiles({ name: 'mem.png', mimeType: 'image/png', buffer: png });
    await page.getByText('Media berhasil diunggah. Klik Simpan perubahan untuk menerbitkan.').waitFor();
    await page.locator('[data-memory-person="1"]').check();
    await page.locator('[data-memory-person="32"]').check();

    // Unpublish first -> hidden from public
    await page.locator('[data-path="memories.0.published"]').uncheck();
    await save();
    assert.equal((await getPublic()).memories.length, 0);

    // Publish -> visible in public with ratio & student tags
    await page.locator('[data-path="memories.0.published"]').check();
    await save();
    const pub = await getPublic();
    assert.equal(pub.memories.length, 1);
    assert.equal(pub.memories[0].title, 'Momen Kelas Uji');
    assert.deepEqual(pub.memories[0].people, [1, 32]);
    assert.ok(pub.memories[0].ratio > 0);
  });

  await check('Anonymous message moderation workflow', async () => {
    const res = await fetch(`${base}/api/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipientId: 32, body: 'Pesan uji moderasi studio.' }),
    });
    assert.equal(res.status, 201);
    await nav('messages');
    await page.locator('[data-action="refresh-messages"]').click();
    await page.locator('[data-status="approved"]').first().click();
    await page.getByText('Status pesan diperbarui.').waitFor();
    assert.equal((await getPublicMessages()).messages.length, 1);
    await page.locator('[data-delete-message]').first().click();
    await page.getByText('Pesan dihapus.').waitFor();
    assert.equal((await getPublicMessages()).messages.length, 0);
  });

  await check('Admin credential rotation works end-to-end', async () => {
    await nav('settings');
    const nextPass = 'updated-studio-password-2026!';
    await page.getByLabel('ID admin baru', { exact: true }).fill('chief-curator');
    await page.getByLabel('Password saat ini', { exact: true }).fill(password);
    await page.getByLabel('Password baru', { exact: true }).fill(nextPass);
    await page.getByLabel('Ulangi password baru', { exact: true }).fill(nextPass);
    await page.locator('[data-admin-account] button[type="submit"]').click();
    await page.getByText('ID dan password admin berhasil diperbarui.').waitFor();
  });

  assert.deepEqual(results.browserErrors, []);
  await page.screenshot({ path: join(outputDir, 'afterframe-admin-studio.png') });
  await writeFile(join(outputDir, 'admin-studio-results.json'), JSON.stringify(results, null, 2));
} finally {
  await browser?.close();
  await vite?.close();
  if (server) await new Promise((done) => server.close(done));
  backend?.locals?.close();
  await rm(dataDir, { recursive: true, force: true });
}
