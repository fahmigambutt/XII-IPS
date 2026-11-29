import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { createApp } from '../server/app.js';

const projectDir = resolve(import.meta.dirname, '..');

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

const dataDir = await mkdtemp(join(tmpdir(), 'crimson-pavilion-responsive-'));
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
const baseUrl = `http://127.0.0.1:${vite.httpServer.address().port}`;
await mkdir(join(projectDir, 'docs/qa'), { recursive: true });

let browser;
const report = [];

try {
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
  } catch {
    browser = await chromium.launch({ headless: true });
  }

  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.isMobile,
      hasTouch: vp.isMobile,
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    for (const route of ['/', '/admin']) {
      await page.goto(`${baseUrl}${route}`);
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
      await page.goto(`${baseUrl}/`);
      await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
      await page.evaluate(() => window.scrollTo(0, Math.round(window.innerHeight * 1.9)));
      await page.waitForTimeout(300);
      await page.screenshot({ path: join(projectDir, `docs/qa/responsive-${vp.label}.png`) });
    }

    assert.deepEqual(pageErrors, []);
    report.push({ viewport: vp.label, width: vp.width, height: vp.height, status: 'PASS' });
    console.log(`PASS responsive ${vp.label} (${vp.width}x${vp.height})`);
    await context.close();
  }

  await writeFile(
    join(projectDir, 'docs/qa/mobile-results.json'),
    JSON.stringify({ suite: 'responsive-matrix', viewports: report }, null, 2),
  );
} finally {
  await browser?.close();
  await vite.close();
  await new Promise((r) => backend.close(r));
  app.locals.close();
  await rm(dataDir, { recursive: true, force: true });
}
