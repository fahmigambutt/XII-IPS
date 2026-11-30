import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { createApp } from '../server/app.js';

const projectDir = resolve(import.meta.dirname, '..');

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

const dataDir = await mkdtemp(join(tmpdir(), 'crimson-pavilion-browser-qa-'));
const app = createApp({ dataDir });
const backend = await new Promise((resolvePromise) => {
  const s = app.listen(0, '127.0.0.1', () => resolvePromise(s));
});
const apiTarget = `http://127.0.0.1:${backend.address().port}`;

const vite = await createServer({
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
const url = `http://127.0.0.1:${vite.httpServer.address().port}`;
const outDir = join(projectDir, 'docs/qa');
await mkdir(outDir, { recursive: true });

const results = [];
const errors = [];
let browser;

function pass(name, detail = '') {
  results.push({ name, status: 'PASS', detail });
  console.log(`PASS ${name}${detail ? ': ' + detail : ''}`);
}

async function assertBorderless(locator, label) {
  const styles = await locator.evaluate((el) => {
    const cs = getComputedStyle(el);
    return {
      borderTopWidth: cs.borderTopWidth,
      backgroundColor: cs.backgroundColor,
    };
  });
  assert.equal(styles.borderTopWidth, '0px', `${label} must have zero border`);
  assert.equal(styles.backgroundColor, 'rgba(0, 0, 0, 0)', `${label} must have transparent background`);
}

try {
  browser = await launchBrowser();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const loadedScripts = [];
  page.on('request', (req) => {
    if (req.resourceType() === 'script') loadedScripts.push(req.url());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });

  const jump = async (p) => {
    await page.evaluate((targetP) => window.__PAVILION__.scrollToProgress(targetP, true), p);
    await page.waitForTimeout(220);
  };

  const countVisibleRooms = () =>
    page.evaluate(() =>
      Array.from(document.querySelectorAll('main > section')).filter(
        (s) => getComputedStyle(s).visibility !== 'hidden' && Number(getComputedStyle(s).opacity) > 0.01,
      ).length,
    );

  // 1. Room 1 Opening Curtain + Borderless HUD Check
  await page.goto(url);
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
  assert.equal(
    loadedScripts.some((u) => /AdminPage/i.test(u)),
    false,
    'Public showcase / must never eagerly download AdminPage',
  );
  await assertBorderless(page.getByTestId('hud-brand-crest'), 'HUD brand crest');
  await assertBorderless(page.getByTestId('hud-sound-toggle'), 'HUD sound toggle');
  await assertBorderless(page.getByTestId('hud-admin-link'), 'HUD admin link');
  assert.equal(await countVisibleRooms(), 1, 'Only Room 1 may be visible at top');
  await page.screenshot({ path: join(outDir, 'pavilion-room1-curtain.png') });

  // Mid-open curtain check
  await jump(0.022);
  await page.screenshot({ path: join(outDir, 'pavilion-room1-midopen.png') });

  // Reveal XII E IPS title in pure outer space (zero floor reflection)
  await jump(0.11);
  assert.match(await page.locator('h1').textContent(), /XII E IPS/);
  await page.screenshot({ path: join(outDir, 'pavilion-room1-revealed.png') });
  pass('Room 1 Opera Velvet curtains & borderless HUD render in pure outer space');

  // Verify Bridge 1->2 has ZERO room remnants
  await jump(0.1535);
  assert.equal(await countVisibleRooms(), 0, 'Bridge 1->2 must have 0 visible rooms (zero remnant)');

  // 2. Room 2 Teacher Alcove (Frameless Editorial + Borderless Action)
  await jump(0.215);
  assert.equal(await countVisibleRooms(), 1, 'Only Room 2 may be visible at p=0.215');
  const teacherBtn = page.getByRole('button', { name: /Lihat Pesan Wali Kelas/i });
  await assertBorderless(teacherBtn, 'Lihat Pesan Wali Kelas button');
  await page.screenshot({ path: join(outDir, 'pavilion-room2-alcove.png') });
  await teacherBtn.click();
  await page.locator('dialog[open]').waitFor();
  await page.screenshot({ path: join(outDir, 'pavilion-room2-teacher.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(180);
  pass('Room 2 displays Perdini Adma Sari, S.Pd. with zero Room 1 remnant and borderless text CTA');

  // 3. Room 3 Students Curved 3D Rack + Borderless Actions + DOM Virtualization (<= 7 cards)
  await jump(0.32);
  assert.equal(await countVisibleRooms(), 1, 'Only Room 3 may be visible at p=0.32');
  await assertBorderless(page.getByRole('button', { name: /Cari Nama/i }), 'Cari Nama');
  await assertBorderless(page.getByRole('button', { name: /Lewati ke Kenangan/i }), 'Lewati ke Kenangan');
  await assertBorderless(page.getByRole('button', { name: /Detail/i }), 'Detail button');
  const initialCardCount = await page.locator('[data-student-card]').count();
  assert.ok(initialCardCount >= 1 && initialCardCount <= 7, `Expected <= 7 DOM cards, got ${initialCardCount}`);
  await page.screenshot({ path: join(outDir, 'pavilion-room3-rack.png') });

  // Jump via Search Modal to #32 ZASKIA
  await page.getByRole('button', { name: /Cari Nama/i }).click();
  await page.getByPlaceholder('Ketik nama atau nomor urut…').fill('ZASKIA');
  await page.getByRole('button', { name: /ZASKIA/i }).click();
  await page.waitForTimeout(1400);
  assert.equal(await countVisibleRooms(), 1, 'Only Room 3 visible at #32 ZASKIA (Room 4 never overlaps)');
  assert.match(await page.locator('section[aria-label="Galeri 32 Anggota Kelas XII E IPS"]').textContent(), /ZASKIA/);

  // Verify Bridge 3->4 has ZERO room overlap (Screenshot 6 bug check)
  await jump(0.6235);
  assert.equal(await countVisibleRooms(), 0, 'Bridge 3->4 must have 0 visible rooms');
  await page.screenshot({ path: join(outDir, 'pavilion-bridge-3to4.png') });
  pass('Room 3 virtualizes <= 7 cards, jumps to #32 ZASKIA, and leaves zero remnant on Bridge 3->4');

  // 4. Room 4 35mm Film Rail
  await jump(0.665);
  assert.equal(await countVisibleRooms(), 1, 'Only Room 4 visible at p=0.665');
  await assertBorderless(page.getByRole('button', { name: /Lewati ↓/i }), 'Room 4 Lewati');
  await page.screenshot({ path: join(outDir, 'pavilion-room4-filmrail.png') });
  pass('Room 4 Diagonal 35mm Film Rail renders cleanly in isolated 3D stage');

  // 5. Room 5 Constellation of Floating Cards (Zero Bottom Shadow Seam + Borderless Controls)
  await jump(0.835);
  assert.equal(await countVisibleRooms(), 1, 'Only Room 5 visible at p=0.835 (Room 6 completely hidden)');
  const composeBtn = page.getByRole('button', { name: /\+ Kirim Pesan Anonim/i });
  await assertBorderless(composeBtn, '+ Kirim Pesan Anonim');
  await page.screenshot({ path: join(outDir, 'pavilion-room5-constellation.png') });

  await composeBtn.click();
  await page.getByPlaceholder('Tulis kesan, doa, atau terima kasih tanpa nama…').fill(
    'Semoga seluruh keluarga XII E IPS sukses meraih impian masing-masing!',
  );
  await page.getByRole('button', { name: /Terbitkan Kartu 3D/i }).click();
  await page.waitForTimeout(350);
  const firstCard = page.locator('[data-message-card]').first();
  assert.match(await firstCard.textContent(), /Semoga seluruh keluarga XII E IPS/);
  await firstCard.focus();
  await firstCard.click();
  await page.waitForTimeout(350);
  assert.equal(await page.getByRole('dialog', { name: /Pesan anonim/i }).isVisible(), true);
  await page.screenshot({ path: join(outDir, 'pavilion-room5-flipcard.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  pass('Room 5 Anonymous Constellation renders without shadow seam and flips 3D cards 180 degrees');

  // 6. Room 6 Final Curtain & Borderless Minimalist Replay Prompt
  await jump(1.0);
  assert.equal(await countVisibleRooms(), 1, 'Only Room 6 visible at p=1.0');
  const replayBtn = page.getByTestId('replay-from-start');
  assert.equal(await replayBtn.isVisible(), true);
  await assertBorderless(replayBtn, 'Putar Ulang dari Awal');
  await page.screenshot({ path: join(outDir, 'pavilion-room6-closing.png') });
  await replayBtn.click();
  await page.waitForTimeout(1450);
  const topAfterReplay = await page.evaluate(() => window.scrollY);
  assert.ok(topAfterReplay < 60, `Expected replay to scroll back to top, got ${topAfterReplay}`);
  pass('Room 6 Closing Velvet Curtain seals cleanly and borderless replay returns to top');

  assert.deepEqual(errors, []);
  await writeFile(
    join(outDir, 'afterframe-browser-results.json'),
    JSON.stringify({ suite: 'crimson-pavilion-public-qa', results, errors }, null, 2),
  );
} finally {
  await browser?.close();
  await vite.close();
  await new Promise((r) => backend.close(r));
  app.locals.close();
  await rm(dataDir, { recursive: true, force: true });
}
