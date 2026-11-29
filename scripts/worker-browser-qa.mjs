import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const projectDir = resolve(import.meta.dirname, '..');
const wranglerCLI = join(projectDir, 'node_modules/wrangler/bin/wrangler.js');
const viteCLI = join(projectDir, 'node_modules/vite/bin/vite.js');
const outputDir = join(projectDir, 'docs/qa');
const directory = await mkdtemp(join(tmpdir(), 'crimson-pavilion-worker-qa-'));
const persistDir = join(directory, 'state');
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
    const child = spawn(process.execPath, args, {
      cwd: projectDir,
      env: childEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let log = '';
    const append = (chunk) => {
      log = (log + chunk.toString()).slice(-24000);
    };
    child.stdout.on('data', append);
    child.stderr.on('data', append);
    child.once('error', reject);
    child.once('exit', (code) =>
      code === 0 ? resolvePromise(log) : reject(new Error(`Command failed (${code}): ${log}`)),
    );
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
  worker = spawn(
    process.execPath,
    [
      wranglerCLI,
      'dev',
      '--local',
      '--ip',
      '127.0.0.1',
      '--port',
      String(port),
      '--inspector-port',
      '0',
      '--persist-to',
      persistDir,
    ],
    {
      cwd: projectDir,
      env: childEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    },
  );
  const append = (chunk) => {
    workerLog = (workerLog + chunk.toString()).slice(-24000);
  };
  worker.stdout.on('data', append);
  worker.stderr.on('data', append);
  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (worker.exitCode !== null) throw new Error(`Wrangler stopped early: ${workerLog}`);
    try {
      const res = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(1500) });
      if (res.ok && (await res.json()).storage === 'd1') return base;
    } catch {
      /* wait */
    }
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
      const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      });
      killer.once('exit', r);
      killer.once('error', r);
    });
  } else child.kill('SIGTERM');
  let timer;
  await Promise.race([
    exited,
    new Promise((r) => {
      timer = setTimeout(r, 10000);
      timer.unref();
    }),
  ]);
  clearTimeout(timer);
}

async function check(name, work) {
  const started = performance.now();
  await work();
  results.checks.push({ name, status: 'pass', durationMs: Math.round(performance.now() - started) });
  console.log(`PASS ${name}`);
}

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

try {
  await mkdir(outputDir, { recursive: true });
  await check('Vite frontend builds and local D1 migrations apply', async () => {
    await runNode([viteCLI, 'build']);
    await runNode([wranglerCLI, 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', persistDir]);
  });

  const port = await availablePort();
  const base = await startWorker(port);
  browser = await launchBrowser();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => results.browserErrors.push(e.message));
  page.on('dialog', (d) => d.accept());

  await check('Worker serves Crimson Pavilion / and exposes 32 official students via /api/pavilion', async () => {
    await page.goto(base);
    await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
    const pub = await (await fetch(`${base}/api/pavilion`)).json();
    assert.equal(pub.students.length, 32);
    assert.equal(pub.teacher.name, 'Perdini Adma Sari, S.Pd.');
    await page.screenshot({ path: join(outputDir, 'worker-cover.png') });
  });

  await check('Worker SPA /admin login, WebP D1 upload, and D1 persistence work end-to-end', async () => {
    await page.goto(`${base}/admin`);
    await page.getByLabel('PIN / Password Admin').fill('adminxiiips');
    await page.getByRole('button', { name: 'Masuk Dashboard' }).click();
    await page.getByRole('heading', { name: 'XII E IPS ADMIN' }).waitFor();

    const jpeg = await sharp({
      create: { width: 1600, height: 2000, channels: 3, background: '#5C0711' },
    })
      .jpeg({ quality: 88 })
      .toBuffer();
    await page.locator('input[type="file"]').first().setInputFiles({
      name: 'teacher.jpg',
      mimeType: 'image/jpeg',
      buffer: jpeg,
    });
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: 'Simpan Wali Kelas' }).click();
    await page.getByRole('status').waitFor();

    const pub = await (await fetch(`${base}/api/pavilion`)).json();
    assert.match(pub.teacher.photo, /^\/uploads\/[a-f0-9-]{36}\.webp$/);
    const assetRes = await fetch(`${base}${pub.teacher.photo}`);
    assert.equal(assetRes.status, 200);
    assert.equal(assetRes.headers.get('content-type'), 'image/webp');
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
