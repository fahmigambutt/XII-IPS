import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { createApp } from '../server/app.js';

const projectDir = resolve(import.meta.dirname, '..');
const dataDir = await mkdtemp(join(tmpdir(), 'crimson-pavilion-mobile-touch-'));
const app = createApp({ dataDir });
const backend = await new Promise((r) => {
  const s = app.listen(0, '127.0.0.1', () => r(s));
});
const apiTarget = `http://127.0.0.1:${backend.address().port}`;

const vite = await createServer({
  root: projectDir,
  configFile: join(projectDir, 'vite.config.js'),
  logLevel: 'error',
  server: {
    host: '127.0.0.1',
    port: 0,
    proxy: {
      '/api': { target: apiTarget, changeOrigin: false },
      '/uploads': { target: apiTarget, changeOrigin: false },
    },
  },
});
await vite.listen();
const url = `http://127.0.0.1:${vite.httpServer.address().port}`;

let browser;
try {
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
  } catch {
    browser = await chromium.launch({ headless: true });
  }

  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await page.goto(url);
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');

  // Verify HUD mobile touch targets >= 44x44px
  const soundBtn = page.getByTestId('hud-sound-toggle');
  const adminLink = page.getByTestId('hud-admin-link');
  const soundBox = await soundBtn.boundingBox();
  const adminBox = await adminLink.boundingBox();
  assert.ok(soundBox.width >= 44 && soundBox.height >= 44, 'HUD sound toggle must be >= 44x44px');
  assert.ok(adminBox.width >= 44 && adminBox.height >= 44, 'HUD admin link must be >= 44x44px');

  // Navigate to /admin via tap and verify mobile admin view
  await adminLink.tap();
  await page.getByLabel('PIN / Password Admin').waitFor();
  await page.screenshot({ path: join(projectDir, 'docs/qa/mobile-admin-login.png') });

  console.log('PASS mobile touch navigation & 44px hit targets');
  await writeFile(
    join(projectDir, 'docs/qa/mobile-gestures-results.json'),
    JSON.stringify({ status: 'PASS', soundBox, adminBox }, null, 2),
  );
} finally {
  await browser?.close();
  await vite.close();
  await new Promise((r) => backend.close(r));
  app.locals.close();
  await rm(dataDir, { recursive: true, force: true });
}
