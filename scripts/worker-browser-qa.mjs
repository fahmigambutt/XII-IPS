import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { hashPassword } from '../workers/security.js';

const projectDir = resolve(import.meta.dirname, '..');
const wranglerCLI = join(projectDir, 'node_modules/wrangler/bin/wrangler.js');
const viteCLI = join(projectDir, 'node_modules/vite/bin/vite.js');
const outputDir = join(projectDir, 'docs/qa');
const directory = await mkdtemp(join(tmpdir(), 'afterframe-worker-browser-'));
const persistDir = join(directory, 'state');
const username = 'worker-browser-qa';
const password = randomBytes(24).toString('base64url');
const results = {
  suite: 'isolated-worker-d1-browser',
  startedAt: new Date().toISOString(),
  checks: [],
  browserErrors: [],
};
const childEnv = { ...process.env, CI: 'true', WRANGLER_SEND_METRICS: 'false' };
let worker, workerLog = '', browser;
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function runNode(args) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, args, { cwd: projectDir, env: childEnv, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let log = '';
    const append = (chunk) => { log = (log + chunk.toString()).slice(-24000); };
    child.stdout.on('data', append);
    child.stderr.on('data', append);
    child.once('error', reject);
    child.once('exit', (code) => (code === 0 ? resolvePromise(log) : reject(new Error(`Command failed (${code}): ${log}`))));
  });
}

async function availablePort() {
  return new Promise((resolvePromise, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const port = probe.address().port;
      probe.close((err) => (err ? reject(err) : resolvePromise(port)));
    });
  });
}

async function startWorker(port) {
  workerLog = '';
  worker = spawn(process.execPath, [wranglerCLI, 'dev', '--local', '--ip', '127.0.0.1', '--port', String(port), '--inspector-port', '0', '--persist-to', persistDir], {
    cwd: projectDir,
    env: childEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  const append = (chunk) => { workerLog = (workerLog + chunk.toString()).slice(-24000); };
  worker.stdout.on('data', append);
  worker.stderr.on('data', append);
  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (worker.exitCode !== null) throw new Error(`Wrangler stopped early: ${workerLog}`);
    try {
      const res = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(1500) });
      if (res.ok && (await res.json()).storage === 'd1') return base;
    } catch { /* wait */ }
    await delay(250);
  }
  throw new Error(`Worker did not become healthy: ${workerLog}`);
}

async function stopWorker() {
  const child = worker;
  worker = undefined;
  if (!child || child.exitCode !== null) return;
  const exited = once(child, 'exit').catch(() => {});
  if (process.platform === 'win32') {
    await new Promise((r) => {
      const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
      killer.once('exit', r);
      killer.once('error', r);
    });
  } else child.kill('SIGTERM');
  let timer;
  await Promise.race([exited, new Promise((r) => { timer = setTimeout(r, 10000); timer.unref(); })]);
  clearTimeout(timer);
}

async function check(name, work) {
  const started = performance.now();
  await work();
  results.checks.push({ name, status: 'pass', durationMs: Math.round(performance.now() - started) });
  console.log(`PASS ${name}`);
}

async function launchBrowser() {
  if (process.env.BROWSER_EXECUTABLE) return chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE, headless: true });
  try { return await chromium.launch({ channel: 'chrome', headless: true }); }
  catch { return chromium.launch({ headless: true }); }
}

try {
  await mkdir(outputDir, { recursive: true });
  await check('Vite frontend builds and local D1 migrations/admin seed complete', async () => {
    await runNode([viteCLI, 'build']);
    await runNode([wranglerCLI, 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', persistDir]);
    const { hash, salt } = await hashPassword(password);
    const sqlPath = join(directory, 'admin.sql');
    await writeFile(sqlPath, `INSERT INTO admins(username,password_hash,salt) VALUES ('${username}','${hash}','${salt}');`, { mode: 0o600 });
    await runNode([wranglerCLI, 'd1', 'execute', 'DB', '--local', '--persist-to', persistDir, '--file', sqlPath]);
    await rm(sqlPath);
  });

  const port = await availablePort();
  const base = await startWorker(port);
  browser = await launchBrowser();
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => results.browserErrors.push(e.message));
  page.on('dialog', (d) => d.accept());

  const ready = async () => {
    await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
    const skip = page.locator('[data-intro-skip]');
    if (await skip.isVisible()) await skip.click();
  };
  const nav = (sec) => page.locator(`.ad-sidebar [data-section="${sec}"]`).click();
  const save = async () => {
    await page.getByRole('button', { name: 'Simpan perubahan', exact: true }).click();
    await page.getByText('Perubahan berhasil disimpan dan dipublikasikan.').waitFor();
  };
  const publicContent = async () => (await fetch(`${base}/api/content`)).json();

  await check('Worker serves XII — After the Frame homepage and 32 official students', async () => {
    await page.goto(base);
    await ready();
    assert.equal(await page.locator('#connection-banner').isVisible(), false);
    assert.equal((await publicContent()).students.length, 32);
    await page.screenshot({ path: join(outputDir, 'worker-cover.png') });
  });

  await check('Worker Admin Studio login, 4000x3000 JPEG->WebP D1 upload, and CMS persistence', async () => {
    await page.locator('#admin-nav-link').click();
    await page.getByLabel('Username', { exact: true }).fill(username);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.locator('[data-admin-login] button[type="submit"]').click();
    await page.getByRole('heading', { name: 'Ringkasan', exact: true }).waitFor();

    await nav('identity');
    await page.locator('[data-path="cover.tagline"]').fill('WORKER D1 ARCHIVE CHECK');
    await save();
    assert.equal((await publicContent()).cover.tagline, 'WORKER D1 ARCHIVE CHECK');

    await nav('teacher');
    const jpeg = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: '#3a2d24' } }).jpeg({ quality: 90 }).toBuffer();
    await page.locator('[data-upload="teacher.photo"]').setInputFiles({ name: 'teacher.jpg', mimeType: 'image/jpeg', buffer: jpeg });
    await page.getByText('Media berhasil diunggah. Klik Simpan perubahan untuk menerbitkan.').waitFor();
    await save();
    const teacherPhoto = (await publicContent()).teacher.photo;
    assert.match(teacherPhoto, /^\/uploads\/[a-f0-9-]{36}\.webp$/);
    const meta = await sharp(Buffer.from(await (await fetch(`${base}${teacherPhoto}`)).arrayBuffer())).metadata();
    assert.equal(meta.width, 1800);
    assert.equal(meta.height, 1350);
  });

  assert.deepEqual(results.browserErrors, []);
} catch (error) {
  console.error(error);
  results.failure = error.stack;
  process.exitCode = 1;
} finally {
  await browser?.close();
  await stopWorker();
  await writeFile(join(outputDir, 'worker-results.json'), JSON.stringify(results, null, 2));
  assert.equal(dirname(resolve(directory)), resolve(tmpdir()));
  await rm(directory, { recursive: true, force: true });
}
