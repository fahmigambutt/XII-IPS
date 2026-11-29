import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createApp } from '../server/app.js';

const projectDir = resolve(import.meta.dirname, '..');
const dataDir = await mkdtemp(join(tmpdir(), 'crimson-pavilion-production-'));
const app = createApp({ dataDir, production: true, secureCookies: false });
const server = await new Promise((r) => {
  const s = app.listen(0, '127.0.0.1', () => r(s));
});
const url = `http://127.0.0.1:${server.address().port}`;

let browser;
const results = [];
const errors = [];
const pass = (name, detail = '') => {
  results.push({ name, status: 'PASS', detail });
  console.log(`PASS ${name}${detail ? ': ' + detail : ''}`);
};

try {
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
  } catch {
    browser = await chromium.launch({ headless: true });
  }

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (/Refused to|Content Security Policy/i.test(m.text())) errors.push(m.text());
  });

  await page.addInitScript(() => {
    window.__perf = { cls: 0, lcp: 0 };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) window.__perf.cls += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((list) => {
      const last = list.getEntries().at(-1);
      if (last) window.__perf.lcp = last.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  });

  // 1. Built dist/ serves / under strict production CSP with low CLS and zeroAdminPage load
  const showcaseScripts = [];
  page.on('request', (req) => {
    if (req.resourceType() === 'script') showcaseScripts.push(req.url());
  });
  const response = await page.goto(url);
  assert.ok(response.headers()['content-security-policy']);
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
  assert.equal(
    showcaseScripts.some((u) => /AdminPage/i.test(u)),
    false,
    'Built / must not request AdminPage chunk',
  );
  await page.screenshot({ path: join(projectDir, 'docs/qa/production-cover.png') });

  const perf = await page.evaluate(() => window.__perf);
  assert.ok(perf.cls <= 0.1, `CLS exceeded 0.1: ${perf.cls}`);
  pass('Built dist serves / under production CSP with low CLS', `CLS=${perf.cls.toFixed(4)}`);

  // 2. Direct SPA navigation to /admin never loads vendor-three or vendor-motion chunks
  const adminPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const adminScripts = [];
  adminPage.on('request', (req) => {
    if (req.resourceType() === 'script') adminScripts.push(req.url());
  });
  adminPage.on('pageerror', (e) => errors.push(e.message));
  await adminPage.goto(`${url}/admin`);
  await adminPage.getByLabel('PIN / Password Admin').waitFor();
  assert.equal(
    adminScripts.some((u) => /vendor-three|vendor-motion|ShowcasePage/i.test(u)),
    false,
    `Built /admin must never request vendor-three or vendor-motion chunks: ${adminScripts.join(', ')}`,
  );
  await adminPage.getByLabel('PIN / Password Admin').fill('adminxiiips');
  await adminPage.getByRole('button', { name: 'Masuk Dashboard' }).click();
  await adminPage.getByRole('heading', { name: 'XII E IPS ADMIN' }).waitFor();
  await adminPage.getByRole('button', { name: 'Penutup & Backup' }).click();
  const quoteInput = adminPage.locator('input[type="text"]').nth(3);
  await quoteInput.fill('Until our paths cross again');
  await adminPage.getByRole('button', { name: 'Simpan Pengaturan' }).click();
  await adminPage.getByRole('status').waitFor();
  assert.equal(
    (await (await fetch(`${url}/api/pavilion`)).json()).closing.closingQuote,
    'Until our paths cross again',
  );
  pass('Production /admin SPA route isolates chunks and persists updates to SQLite');

  assert.deepEqual(errors, []);
  await writeFile(
    join(projectDir, 'docs/qa/production-results.json'),
    JSON.stringify({ suite: 'production-qa', perf, results, errors }, null, 2),
  );
} finally {
  await browser?.close();
  await new Promise((r) => server.close(r));
  app.locals.close();
  await rm(dataDir, { recursive: true, force: true });
}
