import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { createApp } from '../server/app.js';

const dataDir = await mkdtemp(join(tmpdir(), 'afterframe-mobile-nav-'));
const app = createApp({ dataDir });
const backend = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
const apiTarget = `http://127.0.0.1:${backend.address().port}`;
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
const url = `http://127.0.0.1:${vite.httpServer.address().port}`;

let browser;
try {
  try { browser = await chromium.launch({ channel: 'chrome', headless: true }); }
  catch { browser = await chromium.launch({ headless: true }); }

  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.goto(url);
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
  const skip = page.locator('[data-intro-skip]');
  if (await skip.isVisible()) await skip.tap();

  // Mobile menu button >= 44x44px and opens/closes cleanly
  const btn = page.locator('#mobile-menu-btn');
  const box = await btn.boundingBox();
  assert.ok(box.width >= 44 && box.height >= 44, 'Mobile menu touch target must be >= 44x44px');
  await btn.tap();
  assert.equal(await btn.getAttribute('aria-expanded'), 'true');
  await page.locator('[data-nav-link="people"]').tap();
  assert.equal(await btn.getAttribute('aria-expanded'), 'false');
  assert.match(await page.locator('#people-heading').textContent(), /32 Anggota/);

  console.log('PASS mobile touch navigation & 44px hit targets');
  await writeFile('docs/qa/mobile-gestures-results.json', JSON.stringify({ status: 'PASS', touchTarget: box }, null, 2));
} finally {
  await browser?.close();
  await vite.close();
  await new Promise((resolve) => backend.close(resolve));
  app.locals.close();
  await rm(dataDir, { recursive: true, force: true });
}
