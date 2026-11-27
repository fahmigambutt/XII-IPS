import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { hashPassword } from '../workers/security.js';

const projectDir = resolve(import.meta.dirname, '..');
const wranglerCLI = join(projectDir, 'node_modules/wrangler/bin/wrangler.js');
const viteCLI = join(projectDir, 'node_modules/vite/bin/vite.js');
const outputDir = join(projectDir, 'docs/qa');
const directory = await mkdtemp(join(tmpdir(), 'yearbook-worker-browser-'));
const persistDir = join(directory, 'state');
const username = 'worker-browser-qa';
const password = randomBytes(24).toString('base64url');
const results = {
  suite: 'isolated-worker-d1-browser',
  startedAt: new Date().toISOString(),
  checks: [], browserErrors: [], screenshots: [],
  limits: ['Local Wrangler workerd runtime with real D1 files; public HTTPS deployment is verified separately.'],
};
const childEnv = { ...process.env, CI: 'true', WRANGLER_SEND_METRICS: 'false' };
let worker, workerLog = '', browser;
const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

async function runNode(args) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, args, { cwd: projectDir, env: childEnv, stdio: ['ignore','pipe','pipe'], windowsHide: true });
    let log = '';
    const append = chunk => { log = (log + chunk.toString()).slice(-24000); };
    child.stdout.on('data', append); child.stderr.on('data', append);
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolvePromise(log) : reject(new Error(`Local command failed (${code}): ${log}`)));
  });
}

async function availablePort() {
  return new Promise((resolvePromise, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const port = probe.address().port;
      probe.close(error => error ? reject(error) : resolvePromise(port));
    });
  });
}

async function startWorker(port) {
  workerLog = '';
  worker = spawn(process.execPath, [wranglerCLI,'dev','--local','--ip','127.0.0.1','--port',String(port),'--inspector-port','0','--persist-to',persistDir], {
    cwd: projectDir, env: childEnv, stdio: ['ignore','pipe','pipe'], windowsHide: true,
  });
  worker.once('error', error => { workerLog += `\n${error.message}`; });
  const append = chunk => { workerLog = (workerLog + chunk.toString()).slice(-24000); };
  worker.stdout.on('data', append); worker.stderr.on('data', append);
  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now()+45000;
  while (Date.now() < deadline) {
    if (worker.exitCode !== null) throw new Error(`Local Wrangler stopped before startup: ${workerLog}`);
    try {
      const response = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(1500) });
      if (response.ok && (await response.json()).storage === 'd1') return base;
    } catch { /* Wait for the local Worker to start. */ }
    await delay(250);
  }
  throw new Error(`Local Worker did not become healthy: ${workerLog}`);
}

async function stopWorker() {
  const child = worker; worker = undefined;
  if (!child || child.exitCode !== null) return;
  const exited = once(child,'exit').catch(() => {});
  if (process.platform === 'win32') {
    await new Promise(resolvePromise => {
      const killer = spawn('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true});
      killer.once('exit', resolvePromise); killer.once('error', resolvePromise);
    });
  } else child.kill('SIGTERM');
  let timer;
  await Promise.race([exited, new Promise(resolvePromise => { timer=setTimeout(resolvePromise,10000); timer.unref(); })]);
  clearTimeout(timer);
}

async function check(name, work) {
  const started = performance.now();
  try {
    await work();
    results.checks.push({ name, status: 'pass', durationMs: Math.round(performance.now()-started) });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.checks.push({ name, status: 'fail', error: error.message });
    throw error;
  }
}

async function launchBrowser() {
  if (process.env.BROWSER_EXECUTABLE) return chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE, headless:true });
  try { return await chromium.launch({ channel:'chrome', headless:true }); }
  catch { return chromium.launch({ headless:true }); }
}

try {
  await mkdir(outputDir,{recursive:true});
  await check('Current Vite frontend builds and local D1 migrations/admin seed complete', async () => {
    await runNode([viteCLI,'build']);
    await runNode([wranglerCLI,'d1','migrations','apply','DB','--local','--persist-to',persistDir]);
    const { hash, salt } = await hashPassword(password);
    const sqlPath = join(directory,'admin.sql');
    await writeFile(sqlPath,`INSERT INTO admins(username,password_hash,salt) VALUES ('${username}','${hash}','${salt}');`,{mode:0o600});
    await runNode([wranglerCLI,'d1','execute','DB','--local','--persist-to',persistDir,'--file',sqlPath]);
    await rm(sqlPath);
  });
  const port = await availablePort();
  const base = await startWorker(port);
  browser = await launchBrowser();
  const page = await browser.newPage({viewport:{width:1440,height:960}});
  page.setDefaultTimeout(20000);
  page.on('pageerror',error=>results.browserErrors.push(error.message));
  page.on('console',message=>{if(/Refused to|Content Security Policy/i.test(message.text()))results.browserErrors.push(message.text());});
  page.on('dialog',dialog=>dialog.accept());
  const ready = async () => {
    await page.waitForFunction(()=>document.documentElement.dataset.ready==='true');
    await page.locator('#loading').waitFor({state:'hidden'});
  };
  const openBook = async () => {
    await page.locator('[data-open-book]').click();
    await page.waitForFunction(()=>window.__YEARBOOK__.state==='READING'&&window.__YEARBOOK__.page===2);
  };
  const closeBook = async () => {
    await page.locator('#close-book').click();
    await page.waitForFunction(()=>window.__YEARBOOK__.state==='CLOSED_IDLE');
  };
  const nav = section => page.locator(`.ad-sidebar [data-section="${section}"]`).click();
  const save = async () => {
    await page.getByRole('button',{name:'Simpan perubahan',exact:true}).click();
    await page.getByText('Perubahan berhasil disimpan dan diterapkan ke yearbook.').waitFor();
    await page.waitForFunction(()=>document.querySelector('[data-unsaved]')?.textContent==='Tersimpan di database');
  };
  const publicContent = async () => (await fetch(`${base}/api/content`)).json();

  await check('Worker serves the online cover and interactive 3D navigation', async () => {
    await page.goto(base); await ready();
    assert.equal(await page.locator('#connection-status').isVisible(),false);
    assert.equal(await page.locator('#fallback-note').isVisible(),false);
    assert.equal((await publicContent()).students.length,32);
    await page.screenshot({path:join(outputDir,'worker-cover.png')});
    results.screenshots.push('docs/qa/worker-cover.png');
    await openBook();
    await page.locator('#next').click();
    await page.waitForFunction(()=>window.__YEARBOOK__.state==='READING'&&window.__YEARBOOK__.page===4);
    await page.locator('#prev').click();
    await page.waitForFunction(()=>window.__YEARBOOK__.state==='READING'&&window.__YEARBOOK__.page===2);
    await closeBook();
  });

  await check('Browser admin login and CSRF-protected CMS changes persist in D1 after reload', async () => {
    await page.locator('#admin-link').click();
    await page.getByLabel('Username',{exact:true}).fill(username);
    await page.getByLabel('Password',{exact:true}).fill(password);
    await page.getByRole('button',{name:'Masuk dashboard'}).click();
    await page.getByRole('heading',{name:'Ringkasan',exact:true}).waitFor();
    await nav('cover');
    await page.getByLabel('Tagline',{exact:true}).fill('OUR WORKER BROWSER CHECK');
    await save();
    assert.equal((await publicContent()).cover.tagline,'OUR WORKER BROWSER CHECK');
    await page.reload(); await ready();
    await page.getByRole('heading',{name:'Ringkasan',exact:true}).waitFor();
    await nav('cover');
    assert.equal(await page.getByLabel('Tagline',{exact:true}).inputValue(),'OUR WORKER BROWSER CHECK');
  });

  let uploadedURL;
  await check('4000×3000 JPEG dashboard upload becomes a <=1800px WebP stored in D1', async () => {
    await nav('teacher');
    const jpeg = await sharp({create:{width:4000,height:3000,channels:3,background:'#8d422e'}}).jpeg({quality:92}).toBuffer();
    const uploaded = page.waitForResponse(response=>response.url()===`${base}/api/admin/upload`&&response.request().method()==='POST');
    await page.locator('[data-upload="teacher.photo"]').setInputFiles({name:'large-class-photo.jpg',mimeType:'image/jpeg',buffer:jpeg});
    const upload = await uploaded;
    assert.equal(upload.status(),201,await upload.text());
    const asset = await upload.json();
    assert.equal(asset.mime,'image/webp');
    uploadedURL = asset.url;
    assert.match(uploadedURL,/^\/uploads\/[a-f0-9-]{36}\.webp$/);
    await page.getByText('File diunggah. Klik Simpan perubahan untuk menerapkannya ke buku.').waitFor();
    await save();
    assert.equal((await publicContent()).teacher.photo,uploadedURL);
    const response = await fetch(`${base}${uploadedURL}`);
    assert.equal(response.status,200);
    assert.match(response.headers.get('content-type'),/image\/webp/);
    const metadata = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
    assert.equal(metadata.format,'webp');
    assert.equal(metadata.width,1800); assert.equal(metadata.height,1350);
    results.upload={input:{width:4000,height:3000,mime:'image/jpeg'},output:{width:metadata.width,height:metadata.height,mime:asset.mime,bytes:asset.bytes}};
    await page.locator('[data-action="exit"]').last().click();
    await page.locator('#experience').waitFor({state:'visible'});
    await openBook();
    await page.waitForFunction(url=>window.__YEARBOOK__.rig.textures.photoHotspots.get(3)?.some(photo=>photo.url===url),uploadedURL);
    const rendered = await page.evaluate(async url=>{
      const textures=window.__YEARBOOK__.rig.textures;
      const image=await textures.images.get(url);
      return {width:image?.naturalWidth,height:image?.naturalHeight,textureReady:!!textures.cache.get('page-3')?.image};
    },uploadedURL);
    assert.deepEqual(rendered,{width:1800,height:1350,textureReady:true});
  });

  const messageBody = 'Surat dari pengujian browser Workers, menunggu persetujuan admin.';
  await check('Public letter form writes a pending D1 message and dashboard moderation publishes it', async () => {
    for (const next of [4,6,8,10]) {
      await page.locator('#next').click();
      await page.waitForFunction(next=>window.__YEARBOOK__.page===next&&window.__YEARBOOK__.state==='READING',next);
    }
    await page.locator('#write-letter').click();
    await page.getByLabel('Surat ini untuk').selectOption('1');
    await page.getByLabel('Yang ingin kamu sampaikan').fill(messageBody);
    await page.getByRole('button',{name:'Kirim surat'}).click();
    await page.getByText('Surat tersimpan. Pesanmu menunggu persetujuan admin.').waitFor();
    assert.equal((await (await fetch(`${base}/api/messages`)).json()).messages.length,0);
    await page.locator('#letter-dialog [data-dialog-close]').click();
    await closeBook();
    await page.locator('#admin-link').click();
    await page.getByRole('heading',{name:'Ringkasan',exact:true}).waitFor();
    await nav('messages');
    const pending = page.locator('.ad-message').filter({hasText:messageBody});
    await pending.locator('[data-moderate][data-status="approved"]').click();
    await page.getByText('Status pesan berhasil diperbarui.').waitFor();
    const messages = (await (await fetch(`${base}/api/messages`)).json()).messages;
    assert.equal(messages.length,1); assert.equal(messages[0].body,messageBody);
  });

  await check('Worker restart preserves browser session, edited cover, photo and moderated letter', async () => {
    await stopWorker();
    await startWorker(port);
    await page.reload(); await ready();
    await page.getByRole('heading',{name:'Ringkasan',exact:true}).waitFor();
    const content = await publicContent();
    assert.equal(content.cover.tagline,'OUR WORKER BROWSER CHECK');
    assert.equal(content.teacher.photo,uploadedURL);
    await page.locator('[data-action="exit"]').last().click();
    await page.locator('#experience').waitFor({state:'visible'});
    await openBook();
    for (const next of [4,6,8,10]) {
      await page.locator('#next').click();
      await page.waitForFunction(next=>window.__YEARBOOK__.page===next&&window.__YEARBOOK__.state==='READING',next);
    }
    await page.locator('#view-letters').click();
    await page.locator('#approved-letters').getByText(messageBody,{exact:true}).waitFor();
    assert.equal(await page.locator('#connection-status').isVisible(),false);
    assert.deepEqual(results.browserErrors,[]);
  });
} catch (error) {
  console.error(error);
  results.failure = error.stack;
  process.exitCode=1;
} finally {
  if (browser) await browser.close();
  await stopWorker();
  results.finishedAt=new Date().toISOString();
  await mkdir(outputDir,{recursive:true});
  await writeFile(join(outputDir,'worker-results.json'),JSON.stringify(results,null,2));
  assert.equal(dirname(resolve(directory)),resolve(tmpdir()));
  assert.ok(directory.includes('yearbook-worker-browser-'));
  await rm(directory,{recursive:true,force:true});
}
