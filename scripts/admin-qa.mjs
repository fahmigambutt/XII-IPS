import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { createServer } from 'vite';
import { createApp } from '../server/app.js';
import { OFFICIAL_STUDENT_NAMES } from '../src/data/classData.js';

const projectDir = resolve(import.meta.dirname, '..');
const outputDir = join(projectDir, 'docs', 'qa');
const dataDir = await mkdtemp(join(tmpdir(), 'crimson-pavilion-admin-qa-'));
const results = {
  suite: 'isolated-lightweight-admin',
  startedAt: new Date().toISOString(),
  checks: [],
  browserErrors: [],
};

let backend, server, vite, browser;

async function waitForApi(apiUrl, predicate, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const json = await (await fetch(`${apiUrl}/api/pavilion`)).json();
    if (predicate(json)) return json;
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error('Timed out waiting for /api/pavilion state update');
}

async function check(name, work) {
  const started = performance.now();
  await work();
  results.checks.push({ name, status: 'pass', durationMs: Math.round(performance.now() - started) });
  console.log(`PASS ${name}`);
}

async function launchBrowser() {
  if (process.env.BROWSER_EXECUTABLE) {
    return chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE, headless: true });
  }
  try {
    return await chromium.launch({ channel: 'chrome', headless: true });
  } catch {
    return chromium.launch({ headless: true });
  }
}

try {
  await mkdir(outputDir, { recursive: true });
  backend = createApp({ dataDir });
  server = await new Promise((done) => {
    const s = backend.listen(0, '127.0.0.1', () => done(s));
  });
  const apiTarget = `http://127.0.0.1:${server.address().port}`;

  vite = await createServer({
    root: projectDir,
    configFile: join(projectDir, 'vite.config.js'),
    logLevel: 'error',
    server: {
      host: '127.0.0.1',
      port: 0,
      strictPort: false,
      proxy: {
        '/api': { target: apiTarget, changeOrigin: false },
        '/uploads': { target: apiTarget, changeOrigin: false },
      },
    },
  });
  await vite.listen();
  const base = `http://127.0.0.1:${vite.httpServer.address().port}`;

  browser = await launchBrowser();
  const page = await browser.newPage({ viewport: { width: 1440, height: 920 } });
  const loadedModules = [];
  page.on('request', (req) => {
    if (req.resourceType() === 'script') loadedModules.push(req.url());
  });
  page.on('pageerror', (err) => results.browserErrors.push(err.message));
  page.on('dialog', (d) => d.accept());

  const png = await sharp({
    create: { width: 600, height: 800, channels: 3, background: '#5C0711' },
  })
    .png()
    .toBuffer();

  await check('/admin loads lightweight UI without Three.js, GSAP, or Lenis', async () => {
    await page.goto(`${base}/admin`);
    await page.getByLabel('PIN / Password Admin').waitFor();
    const heavyLoaded = loadedModules.filter((u) =>
      /three|SpaceEngine|gsap|lenis|ShowcasePage/i.test(u),
    );
    assert.deepEqual(heavyLoaded, [], `Heavy 3D modules leaked into /admin: ${heavyLoaded.join(', ')}`);
  });

  await check('Admin PIN login rejects wrong PIN and authenticates default PIN adminxiiips', async () => {
    await page.getByLabel('PIN / Password Admin').fill('salah-pin');
    await page.getByRole('button', { name: 'Masuk Dashboard' }).click();
    await page.getByRole('alert').waitFor();
    await page.getByLabel('PIN / Password Admin').fill('adminxiiips');
    await page.getByRole('button', { name: 'Masuk Dashboard' }).click();
    await page.getByRole('heading', { name: 'XII E IPS ADMIN' }).waitFor();
    await page.screenshot({ path: join(outputDir, 'pavilion-admin-dashboard.png') });
  });

  await check('Wali Kelas WebP compression + cloud upload + save', async () => {
    await page.locator('input[type="file"]').first().setInputFiles({
      name: 'wali-kelas.png',
      mimeType: 'image/png',
      buffer: png,
    });
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'Simpan Wali Kelas' }).click();
    await page.getByRole('status').waitFor();
    const pub = await (await fetch(`${apiTarget}/api/pavilion`)).json();
    assert.match(pub.teacher.photo, /^\/uploads\/.+\.webp$/);
  });

  await check('32 Official Students tab lists exact roster and auto-saves tall portrait photo + quote', async () => {
    await page.getByRole('button', { name: '32 Murid' }).click();
    assert.equal(OFFICIAL_STUDENT_NAMES.length, 32);
    await page.getByPlaceholder('Cari dari 32 siswa…').fill('ZASKIA');
    await page.getByRole('button', { name: /ZASKIA/ }).click();

    // Tall 900x2400 smartphone portrait photo must compress cleanly and auto-save immediately without clicking Simpan
    const tallPhonePortrait = await sharp({
      create: { width: 900, height: 2400, channels: 3, background: '#4A0815' },
    })
      .jpeg()
      .toBuffer();
    await page.locator('input[type="file"]').first().setInputFiles({
      name: 'IMG_2026_PORTRAIT.jpg',
      mimeType: 'image/jpeg',
      buffer: tallPhonePortrait,
    });
    await page.locator('img[alt="ZASKIA"]').waitFor({ timeout: 10000 });
    const afterPhotoOnly = await waitForApi(apiTarget, (j) => Boolean(j.students?.[31]?.photo));
    assert.match(afterPhotoOnly.students[31].photo, /^\/uploads\/.+\.webp$/);

    await page.getByPlaceholder('Pesan atau kutipan siswa…').fill('Sampai jumpa di puncak kesuksesan!');
    await page.getByRole('button', { name: 'Simpan Data 32 Murid' }).click();
    const pub = await waitForApi(
      apiTarget,
      (j) => j.students?.[31]?.quote === 'Sampai jumpa di puncak kesuksesan!',
    );
    assert.equal(pub.students[31].name, 'ZASKIA');
    assert.equal(pub.students[31].quote, 'Sampai jumpa di puncak kesuksesan!');
  });

  await check('Foto Kenangan, Audio 4.13MB upload, & Moderasi Pesan tabs auto-save and persist', async () => {
    await page.getByRole('button', { name: 'Foto Kenangan' }).click();
    await page.getByRole('button', { name: 'Tambah Momen' }).click();
    await page.locator('input[type="file"]').first().setInputFiles({
      name: 'kenangan-kelas.png',
      mimeType: 'image/png',
      buffer: png,
    });
    const afterMemUpload = await waitForApi(apiTarget, (j) => Boolean(j.memories?.[0]?.photo));
    assert.match(afterMemUpload.memories[0].photo, /^\/uploads\/.+\.webp$/);

    // Upload the real 4.13MB ftypdash song disguised as .mp3 in Settings tab
    await page.getByRole('button', { name: 'Penutup & Backup' }).click();
    const realThemeSong = await readFile(join(projectDir, 'public/audio/theme-song.m4a'));
    await page.locator('input[type="file"]').first().setInputFiles({
      name: 'tujuh-belas.mp3',
      mimeType: 'audio/mpeg',
      buffer: realThemeSong,
    });
    await page.getByText(/Lagu berhasil diunggah/i).waitFor({ timeout: 15000 });
    const afterSongUpload = await (await fetch(`${apiTarget}/api/pavilion`)).json();
    assert.match(afterSongUpload.meta.audioUrl, /^\/uploads\/.+\.m4a$/);

    await page.getByRole('button', { name: 'Moderasi Pesan' }).click();
    const initialCount = (await (await fetch(`${apiTarget}/api/pavilion`)).json()).messages.length;

    // Edit first message body & theme inline and verify immediate persistence
    await page.getByRole('button', { name: 'Edit' }).first().click();
    await page.getByLabel('Edit isi pesan').fill('Pesan setelah diedit kata-katanya oleh admin.');
    await page.getByLabel('Edit tema kartu').selectOption('Gold');
    await page.getByRole('button', { name: 'Simpan Edit' }).click();
    await page.getByRole('status').waitFor();

    const afterEdit = await (await fetch(`${apiTarget}/api/pavilion`)).json();
    assert.equal(afterEdit.messages[0].body, 'Pesan setelah diedit kata-katanya oleh admin.');
    assert.equal(afterEdit.messages[0].theme, 'Gold');

    // Delete first message and verify immediate persistence
    await page.getByRole('button', { name: 'Hapus' }).first().click();
    await page.waitForTimeout(300);
    const afterDelete = await (await fetch(`${apiTarget}/api/pavilion`)).json();
    assert.equal(afterDelete.messages.length, initialCount - 1);
  });

  assert.deepEqual(results.browserErrors, []);
  await writeFile(join(outputDir, 'admin-studio-results.json'), JSON.stringify(results, null, 2));
} finally {
  await browser?.close();
  await vite?.close();
  if (server) await new Promise((done) => server.close(done));
  backend?.locals?.close();
  await rm(dataDir, { recursive: true, force: true });
}
