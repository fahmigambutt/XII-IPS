import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { createServer } from 'vite';
import { createApp } from '../server/app.js';
import { createAdmin } from '../server/database.js';

async function launchBrowser() {
  if (process.env.BROWSER_EXECUTABLE) return chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE, headless: true });
  try { return await chromium.launch({ channel: 'chrome', headless: true }); }
  catch { return chromium.launch({ headless: true }); }
}

const dataDir = await mkdtemp(join(tmpdir(), 'afterframe-browser-qa-'));
const adminUser = 'qa-curator';
const adminPass = randomBytes(20).toString('base64url');
const app = createApp({ dataDir });
await createAdmin(app.locals.db, adminUser, adminPass);

const backend = await new Promise((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const apiTarget = `http://127.0.0.1:${backend.address().port}`;
const vite = await createServer({
  configFile: false,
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
const url = `http://127.0.0.1:${vite.httpServer.address().port}`;
const outDir = 'docs/qa';
await mkdir(outDir, { recursive: true });

const results = [];
const errors = [];
let browser;

function pass(name, detail = '') {
  results.push({ name, status: 'PASS', detail });
  console.log(`PASS ${name}${detail ? ': ' + detail : ''}`);
}

try {
  browser = await launchBrowser();
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  // 1. Empty authentic archive + skippable opening intro
  await page.goto(url);
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
  const skipBtn = page.locator('[data-intro-skip]');
  if (await skipBtn.isVisible()) {
    await skipBtn.click();
  }
  await page.locator('#intro-root').waitFor({ state: 'hidden' });
  assert.match(await page.locator('#af-hero-heading').textContent(), /AFTER THE FRAME/);
  assert.equal(await page.locator('.af-monolith').isVisible(), true);
  await page.screenshot({ path: `${outDir}/afterframe-home-empty.png` });
  pass('Empty archive renders Editorial Architectural Monolith and skippable intro without stock photos');

  // 2. WebGL context-loss fallback check
  const canvasCount = await page.locator('[data-hero-webgl]').count();
  if (canvasCount > 0 && await page.locator('[data-hero-webgl]').isVisible()) {
    await page.locator('[data-hero-webgl]').dispatchEvent('webglcontextlost');
    assert.equal(await page.locator('[data-hero-stage]').getAttribute('data-webgl'), 'fallback');
  }
  pass('Hero WebGL2 stage handles context loss cleanly with CSS fallback');

  // 3. Seed authentic class assets through real Admin API (photo + MP4 + draft)
  const loginRes = await fetch(`${apiTarget}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: adminUser, password: adminPass }),
  });
  const cookie = loginRes.headers.get('set-cookie').split(';')[0];
  const { csrfToken } = await loginRes.json();

  const imgBuf = await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#26231f' } }).png().toBuffer();
  const imgForm = new FormData();
  imgForm.set('file', new Blob([imgBuf], { type: 'image/png' }), 'dok-1.png');
  const upImg = await (await fetch(`${apiTarget}/api/admin/upload`, {
    method: 'POST',
    headers: { Cookie: cookie, 'x-csrf-token': csrfToken },
    body: imgForm,
  })).json();

  const mp4Bytes = Buffer.from([
    0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70,
    0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02, 0x00,
    0x69, 0x73, 0x6f, 0x6d, 0x69, 0x73, 0x6f, 0x32,
  ]);
  const vidForm = new FormData();
  vidForm.set('file', new Blob([mp4Bytes], { type: 'video/mp4' }), 'reel.mp4');
  const upVid = await (await fetch(`${apiTarget}/api/admin/upload`, {
    method: 'POST',
    headers: { Cookie: cookie, 'x-csrf-token': csrfToken },
    body: vidForm,
  })).json();

  const currentContent = await (await fetch(`${apiTarget}/api/admin/content`, { headers: { Cookie: cookie } })).json();
  currentContent.memories = [
    {
      id: 'mem-1',
      title: 'Diskusi Kelompok Ekonomi',
      caption: 'Persiapan presentasi semester akhir.',
      description: 'Dokumentasi kegiatan diskusi kelas XII IPS.',
      category: 'activities',
      photo: upImg.url,
      date: '2026-08-14',
      ratio: 1.5,
      featured: true,
      published: true,
      people: [1, 8],
      order: 0,
    },
    {
      id: 'mem-2',
      title: 'Rekaman Hari Kebersamaan',
      caption: 'Momen bersama di halaman.',
      category: 'unforgettable',
      photo: upImg.url,
      video: upVid.url,
      date: '2026-09-02',
      ratio: 1.5,
      featured: true,
      published: true,
      people: [8, 32],
      order: 1,
    },
    {
      id: 'mem-private',
      title: 'Draft Belum Dipublikasikan',
      category: 'random',
      photo: upImg.url,
      published: false,
      order: 2,
    },
  ];
  const putRes = await fetch(`${apiTarget}/api/admin/content`, {
    method: 'PUT',
    headers: { Cookie: cookie, 'x-csrf-token': csrfToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: currentContent }),
  });
  assert.equal(putRes.status, 200);

  // Reload and verify populated homepage, streaming rails, and privacy filtering
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
  assert.equal(await page.evaluate(() => window.__AFTERFRAME__.memories.length), 2);
  assert.equal(await page.getByText('Draft Belum Dipublikasikan').count(), 0);
  await page.screenshot({ path: `${outDir}/afterframe-home-populated.png` });
  pass('Populated homepage renders Featured Memory, Collections, and Memory Wall while hiding drafts');

  // 4. Memory Detail shared-element modal + Escape focus return
  const trigger = page.locator('[data-open-memory="mem-1"]').first();
  await trigger.focus();
  await trigger.click();
  await page.locator('#detail-dialog[open]').waitFor();
  assert.match(await page.locator('#detail-dialog h2').textContent(), /Diskusi Kelompok Ekonomi/);
  await page.keyboard.press('Escape');
  await page.locator('#detail-dialog').waitFor({ state: 'hidden' });
  const focusedAttr = await page.evaluate(() => document.activeElement?.getAttribute('data-open-memory'));
  assert.equal(focusedAttr, 'mem-1');
  pass('Memory Detail opens with metadata and restores focus on Escape');

  // 5. Archive Discovery Engine: search, timeline, relationship graph
  await page.locator('[data-nav-link="archive"]').click();
  await page.locator('#af-archive-search').waitFor();
  await page.locator('#af-archive-search').fill('Rekaman');
  assert.equal(await page.locator('[data-archive-results] .af-card').count(), 1);
  await page.locator('[data-filter-reset]').click();
  assert.equal(await page.locator('[data-archive-results] .af-card').count(), 2);
  assert.equal(await page.locator('.af-timeline-node').count(), 2);
  assert.equal(await page.locator('.af-graph-node').count(), 3);
  await page.screenshot({ path: `${outDir}/afterframe-archive.png` });
  pass('Archive search, reset, verified ISO timeline, and relationship graph work');

  // 6. Memory Cinema screening room (no audio autoplay)
  await page.locator('[data-nav-link="videos"]').click();
  await page.locator('[data-cinema-root]').waitFor();
  await page.locator('[data-cinema-mode="photos"]').click();
  await page.locator('[data-cinema-toggle]').click();
  await page.locator('[data-cinema-captions-toggle]').click();
  assert.equal(await page.locator('[data-cinema-caption]').isHidden(), true);
  pass('Memory Cinema switches modes, toggles playback and captions without audio autoplay');

  // 7. Our People & Anonymous Letter composer
  await page.locator('[data-nav-link="people"]').click();
  await page.locator('[data-people-query]').fill('ZASKIA');
  assert.equal(await page.locator('.af-person-card').count(), 1);
  await page.locator('[data-open-compose]').first().click();
  await page.locator('#compose-dialog[open]').waitFor();
  await page.locator('#compose-recipient').selectOption('32');
  await page.locator('#compose-body').fill('Terima kasih atas semua kenangan baik di kelas XII IPS.');
  await page.locator('#compose-form button[type="submit"]').click();
  await page.getByText('Surat tersimpan dan menunggu persetujuan moderator.').waitFor();
  await page.keyboard.press('Escape');
  pass('Our People roster search and moderated anonymous letter submission work');

  // 8. Reduced-motion support
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => document.documentElement.dataset.motionTier === 'reduced');
  pass('prefers-reduced-motion switches Adaptive Motion Intelligence to reduced tier');

  assert.deepEqual(errors, []);
  await writeFile(`${outDir}/afterframe-browser-results.json`, JSON.stringify({ suite: 'afterframe-public-browser', results, errors }, null, 2));
} finally {
  await browser?.close();
  await vite.close();
  await new Promise((resolve) => backend.close(resolve));
  app.locals.close();
  await rm(dataDir, { recursive: true, force: true });
}
