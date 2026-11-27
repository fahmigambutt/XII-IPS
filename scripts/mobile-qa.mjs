import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { createServer } from 'vite';
import { createApp } from '../server/app.js';
import { createAdmin } from '../server/database.js';

const VIEWPORTS = [
  { label: 'mobile-320', width: 320, height: 640, isMobile: true },
  { label: 'mobile-375', width: 375, height: 812, isMobile: true },
  { label: 'mobile-390', width: 390, height: 844, isMobile: true },
  { label: 'mobile-430', width: 430, height: 932, isMobile: true },
  { label: 'tablet-768', width: 768, height: 1024, isMobile: false },
  { label: 'laptop-1024', width: 1024, height: 768, isMobile: false },
  { label: 'desktop-1440', width: 1440, height: 900, isMobile: false },
  { label: 'ultrawide-1920', width: 1920, height: 1080, isMobile: false },
];

const dataDir = await mkdtemp(join(tmpdir(), 'afterframe-responsive-'));
const app = createApp({ dataDir });
await createAdmin(app.locals.db, 'resp-admin', 'responsive-password-2026');
const backend = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
const apiTarget = `http://127.0.0.1:${backend.address().port}`;

// Populate 4 authentic test frames so responsive rails & grids are exercised
const loginRes = await fetch(`${apiTarget}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'resp-admin', password: 'responsive-password-2026' }),
});
const cookie = loginRes.headers.get('set-cookie').split(';')[0];
const { csrfToken } = await loginRes.json();
const imgBuf = await sharp({ create: { width: 960, height: 640, channels: 3, background: '#221f1b' } }).png().toBuffer();
const form = new FormData();
form.set('file', new Blob([imgBuf], { type: 'image/png' }), 'frame.png');
const uploaded = await (await fetch(`${apiTarget}/api/admin/upload`, {
  method: 'POST',
  headers: { Cookie: cookie, 'x-csrf-token': csrfToken },
  body: form,
})).json();
const content = await (await fetch(`${apiTarget}/api/admin/content`, { headers: { Cookie: cookie } })).json();
content.experience.introEnabled = false;
content.memories = Array.from({ length: 4 }, (_, i) => ({
  id: `resp-${i + 1}`,
  title: `Dokumentasi Kelas #${i + 1}`,
  caption: 'Momen kebersamaan XII IPS.',
  category: i % 2 === 0 ? 'everyday' : 'activities',
  photo: uploaded.url,
  date: `2026-08-0${i + 1}`,
  ratio: 1.5,
  featured: i < 2,
  published: true,
  people: [1, i + 2],
  order: i,
}));
await fetch(`${apiTarget}/api/admin/content`, {
  method: 'PUT',
  headers: { Cookie: cookie, 'x-csrf-token': csrfToken, 'Content-Type': 'application/json' },
  body: JSON.stringify({ content }),
});

const vite = await createServer({
  configFile: false,
  logLevel: 'error',
  server: {
    host: '127.0.0.1',
    port: 0,
    proxy: { '/api': { target: apiTarget, changeOrigin: false }, '/uploads': { target: apiTarget, changeOrigin: false } },
  },
});
await vite.listen();
const baseUrl = `http://127.0.0.1:${vite.httpServer.address().port}`;
await mkdir('docs/qa', { recursive: true });

let browser;
const report = [];

try {
  try { browser = await chromium.launch({ channel: 'chrome', headless: true }); }
  catch { browser = await chromium.launch({ headless: true }); }

  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.isMobile,
      hasTouch: vp.isMobile,
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    for (const route of ['#home', '#archive', '#videos', '#people']) {
      await page.goto(`${baseUrl}/${route}`);
      await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      assert.ok(
        overflow.scrollWidth <= overflow.innerWidth + 1,
        `${vp.label} ${route} overflowed horizontally: ${overflow.scrollWidth} > ${overflow.innerWidth}`,
      );
    }

    if (vp.width === 390 || vp.width === 1440) {
      await page.goto(`${baseUrl}/#home`);
      await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
      await page.screenshot({ path: `docs/qa/responsive-${vp.label}.png` });
    }

    assert.deepEqual(pageErrors, []);
    report.push({ viewport: vp.label, width: vp.width, height: vp.height, status: 'PASS' });
    console.log(`PASS responsive ${vp.label} (${vp.width}x${vp.height})`);
    await context.close();
  }

  await writeFile('docs/qa/mobile-results.json', JSON.stringify({ suite: 'responsive-matrix', viewports: report }, null, 2));
} finally {
  await browser?.close();
  await vite.close();
  await new Promise((resolve) => backend.close(resolve));
  app.locals.close();
  await rm(dataDir, { recursive: true, force: true });
}
