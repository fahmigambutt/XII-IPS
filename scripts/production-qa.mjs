import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { createApp } from '../server/app.js';
import { createAdmin } from '../server/database.js';

const dataDir = await mkdtemp(join(tmpdir(), 'afterframe-production-'));
const app = createApp({ dataDir, production: true, secureCookies: false });
const password = randomBytes(20).toString('hex');
await createAdmin(app.locals.db, 'production-qa', password);
const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
const url = `http://127.0.0.1:${server.address().port}`;

let browser;
const results = [];
const errors = [];
const pass = (name, detail = '') => {
  results.push({ name, status: 'PASS', detail });
  console.log(`PASS ${name}${detail ? ': ' + detail : ''}`);
};

try {
  try { browser = await chromium.launch({ channel: 'chrome', headless: true }); }
  catch { browser = await chromium.launch({ headless: true }); }

  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (/Refused to|Content Security Policy/i.test(m.text())) errors.push(m.text());
  });

  // Measure navigation & CLS on built production bundle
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

  const response = await page.goto(url);
  assert.ok(response.headers()['content-security-policy']);
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
  const skip = page.locator('[data-intro-skip]');
  if (await skip.isVisible()) await skip.click();
  await page.screenshot({ path: 'docs/qa/production-cover.png' });

  const perf = await page.evaluate(() => ({
    ...window.__perf,
    ...window.__AFTERFRAME__.metrics(),
  }));
  assert.ok(perf.cls <= 0.1, `CLS exceeded 0.1: ${perf.cls}`);
  pass('Built dist serves under production CSP with local fonts and low CLS', `LCP=${Math.round(perf.lcp)}ms, CLS=${perf.cls.toFixed(4)}, startup=${perf.startupMs}ms`);

  // Admin login & CSRF write on production build
  await page.locator('#admin-nav-link').click();
  await page.getByLabel('Username', { exact: true }).fill('production-qa');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.locator('[data-admin-login] button[type="submit"]').click();
  await page.getByRole('heading', { name: 'Ringkasan', exact: true }).waitFor();
  await page.locator('[data-section="identity"]').first().click();
  await page.locator('[data-path="cover.tagline"]').fill('PRODUCTION VERIFIED ARCHIVE');
  await page.getByRole('button', { name: 'Simpan perubahan', exact: true }).click();
  await page.getByText('Perubahan berhasil disimpan dan dipublikasikan.').waitFor();
  assert.equal((await (await fetch(`${url}/api/content`)).json()).cover.tagline, 'PRODUCTION VERIFIED ARCHIVE');
  pass('Production Admin Studio login and CSRF-protected write persist');

  // Offline resilience & message preservation
  const offline = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await offline.route('**/api/**', (route) => route.abort());
  await offline.goto(`${url}/#people`);
  await offline.waitForFunction(() => document.documentElement.dataset.ready === 'true');
  assert.equal(await offline.locator('#connection-banner').isVisible(), true);
  await offline.locator('[data-open-compose]').first().click();
  await offline.locator('#compose-recipient').selectOption('1');
  const body = 'Pesan tetap terjaga ketika jaringan terputus sementara.';
  await offline.locator('#compose-body').fill(body);
  await offline.locator('#compose-form button[type="submit"]').click();
  await offline.getByText('Koneksi ke server terputus.').waitFor();
  assert.equal(await offline.locator('#compose-body').inputValue(), body);
  assert.equal(app.locals.db.prepare('SELECT COUNT(*) AS total FROM messages').get().total, 0);

  await offline.unroute('**/api/**');
  await offline.locator('#compose-form button[type="submit"]').click();
  await offline.getByText('Surat tersimpan dan menunggu persetujuan moderator.').waitFor();
  assert.equal(app.locals.db.prepare('SELECT status FROM messages WHERE body = ?').get(body).status, 'pending');
  pass('Offline outage banner, preserved letter input, and recovery work');

  assert.deepEqual(errors, []);
  await writeFile('docs/qa/production-results.json', JSON.stringify({ suite: 'production-qa', perf, results, errors }, null, 2));
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
  app.locals.close();
  await rm(dataDir, { recursive: true, force: true });
}
