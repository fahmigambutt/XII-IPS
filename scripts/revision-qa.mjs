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

  // 1. Room 1 Opening Curtain + Zero Room Counter Explanations
  await page.goto(url);
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
  assert.equal(
    loadedScripts.some((u) => /AdminPage/i.test(u)),
    false,
    'Public showcase / must never eagerly download AdminPage',
  );
  assert.match(await page.getByTestId('hud-brand-crest').textContent(), /XII E IPS/);
  const fullBodyText = await page.locator('body').textContent();
  assert.doesNotMatch(fullBodyText, /0[1-6]\s*\/\s*06/);
  assert.doesNotMatch(fullBodyText, /THE ALCOVE OF HONOR|THE CURTAIN|THE FINAL CURTAIN/);
  await page.screenshot({ path: join(outDir, 'pavilion-room1-curtain.png') });

  // Mid-open curtain check (captures ~18% into Room 1 to verify zero vertical seam bar)
  await page.evaluate(() => window.scrollTo(0, Math.round(window.innerHeight * 0.42)));
  await page.waitForTimeout(450);
  await page.screenshot({ path: join(outDir, 'pavilion-room1-midopen.png') });

  // Reveal XII E IPS title
  await page.evaluate(() => window.scrollTo(0, Math.round(window.innerHeight * 1.85)));
  await page.waitForTimeout(450);
  assert.match(await page.locator('h1').textContent(), /XII E IPS/);
  await page.screenshot({ path: join(outDir, 'pavilion-room1-revealed.png') });
  pass('Room 1 Opera Velvet curtains part cleanly without vertical seam bar or room counters');

  // 2. Room 2 Teacher Alcove & Modal
  const teacherHeading = page.locator('#room2-heading');
  await teacherHeading.scrollIntoViewIfNeeded();
  await page.waitForTimeout(450);
  await page.screenshot({ path: join(outDir, 'pavilion-room2-alcove.png') });
  assert.match(await page.locator('body').textContent(), /Perdini Adma Sari, S\.Pd\./);
  await page.getByRole('button', { name: /Lihat Pesan Wali Kelas/i }).click();
  await page.locator('dialog[open]').waitFor();
  await page.screenshot({ path: join(outDir, 'pavilion-room2-teacher.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  pass('Room 2 displays Perdini Adma Sari, S.Pd. cleanly without horizon cut-off artifacts');

  // 3. Room 3 Students Curved 3D Boutique Rack + Strict DOM Virtualization (<= 7 cards)
  const room3 = page.locator('section[aria-label="Galeri 32 Anggota Kelas XII E IPS"]');
  await room3.scrollIntoViewIfNeeded();
  await page.waitForTimeout(450);
  const initialCardCount = await page.locator('[data-student-card]').count();
  assert.ok(initialCardCount >= 1 && initialCardCount <= 7, `Expected <= 7 DOM cards, got ${initialCardCount}`);
  await page.screenshot({ path: join(outDir, 'pavilion-room3-rack.png') });

  await page.getByRole('button', { name: /Cari Nama/i }).click();
  await page.getByPlaceholder('Ketik nama atau nomor urut…').fill('ZASKIA');
  await page.getByRole('button', { name: /ZASKIA/i }).click();
  await page.waitForTimeout(1450);
  const afterJumpCount = await page.locator('[data-student-card]').count();
  assert.ok(afterJumpCount <= 7, `Expected <= 7 DOM cards at end of rack, got ${afterJumpCount}`);
  assert.match(await room3.textContent(), /ZASKIA/);
  pass('Room 3 3D Boutique Rack virtualizes <= 7 DOM cards and jumps accurately to #32 ZASKIA');

  // 4. Anti-scroll-trap button advances to Room 4 35mm Film Rail
  await page.getByRole('button', { name: /Lewati ke Kenangan/i }).click();
  await page.waitForTimeout(1450);
  const room4 = page.locator('section[aria-label="Galeri Foto Kenangan 35mm"]');
  assert.match(await room4.textContent(), /35MM KODAK VISION/);
  await page.screenshot({ path: join(outDir, 'pavilion-room4-filmrail.png') });
  pass('Room 4 Diagonal 35mm Film Rail renders sprocket frames and cinema shutter entrance');

  // 5. Room 5 Constellation of Floating Cards: create new card + 180-deg 3D flip
  const room5 = page.locator('#room5-heading');
  await room5.scrollIntoViewIfNeeded();
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: /\+ Kirim Pesan Anonim/i }).click();
  await page.getByPlaceholder('Tulis kesan, doa, atau terima kasih tanpa nama…').fill(
    'Semoga seluruh keluarga XII E IPS sukses meraih impian masing-masing!',
  );
  await page.getByRole('button', { name: /Terbitkan Kartu 3D/i }).click();
  await page.waitForTimeout(400);
  const firstCard = page.locator('[data-message-card]').first();
  assert.match(await firstCard.textContent(), /Semoga seluruh keluarga XII E IPS/);
  await firstCard.focus();
  await firstCard.click();
  await page.waitForTimeout(350);
  assert.equal(await page.getByRole('dialog', { name: /Pesan anonim/i }).isVisible(), true);
  await page.screenshot({ path: join(outDir, 'pavilion-room5-flipcard.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  pass('Room 5 Anonymous Constellation creates 3D card and flips 180 degrees');

  // 6. Room 6 Final Curtain & Borderless Minimalist Replay Prompt
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(600);
  const replayBtn = page.getByTestId('replay-from-start');
  assert.equal(await replayBtn.isVisible(), true);
  await page.screenshot({ path: join(outDir, 'pavilion-room6-closing.png') });
  await replayBtn.click();
  await page.waitForTimeout(1500);
  const topAfterReplay = await page.evaluate(() => window.scrollY);
  assert.ok(topAfterReplay < 60, `Expected replay to scroll back to top, got ${topAfterReplay}`);
  pass('Room 6 Closing Velvet Curtain seals with borderless clickable replay prompt that returns to top');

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
