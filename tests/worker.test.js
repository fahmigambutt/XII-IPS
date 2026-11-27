import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import sharp from 'sharp';
import { officialNames } from '../server/seed.js';
import { hashPassword } from '../workers/security.js';

const require = createRequire(import.meta.url);
const projectDir = resolve(import.meta.dirname, '..');
const origin = 'https://yearbook-test.workers.dev';
const frontendOrigin = 'https://kelasips.vercel.app';

async function bundleWorker(directory) {
  const scriptPath = join(directory, 'worker.mjs');
  await build({
    entryPoints: [join(projectDir, 'workers/index.js')],
    outfile: scriptPath,
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    external: ['node:*', 'cloudflare:*'],
    logLevel: 'silent',
    plugins: [{
      name: 'workerd-wasm-modules',
      setup(builder) {
        builder.onResolve({ filter: /\.wasm(?:\?.*)?$/ }, async ({ path, resolveDir }) => {
          const specifier = path.replace(/\?.*$/, '');
          const source = specifier.startsWith('.') || /^(?:[A-Za-z]:|\/)/.test(specifier)
            ? resolve(resolveDir, specifier)
            : require.resolve(specifier, { paths: [resolveDir] });
          const contents = await readFile(source);
          const filename = `${createHash('sha256').update(contents).digest('hex').slice(0,12)}-${basename(source)}`;
          await writeFile(join(directory, filename), contents);
          return { path: `./${filename}`, external: true };
        });
      },
    }],
  });
  return scriptPath;
}

async function migrate(db) {
  for (const name of (await readdir(join(projectDir, 'migrations'))).filter((name) => name.endsWith('.sql')).sort()) {
    const sql = await readFile(join(projectDir, 'migrations', name), 'utf8');
    for (const statement of sql.split(';').map((statement) => statement.trim()).filter(Boolean)) await db.prepare(statement).run();
  }
}

async function workerRequest(mf, path, { method = 'GET', body, headers = {} } = {}) {
  let requestHeaders = { ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...headers };
  let payload = body instanceof FormData ? body : body ? JSON.stringify(body) : undefined;
  // Serialize through the native Request so Miniflare's separate Undici
  // implementation receives bytes and the real multipart boundary.
  if (body instanceof FormData) {
    const serialized = new Request(`${origin}${path}`, { method, headers: requestHeaders, body });
    requestHeaders = Object.fromEntries(serialized.headers);
    payload = await serialized.arrayBuffer();
  }
  const response = await mf.dispatchFetch(`${origin}${path}`, {
    method,
    headers: requestHeaders,
    ...(payload ? { body: payload } : {}),
  });
  const contentType = response.headers.get('content-type') || '';
  return {
    status: response.status,
    headers: response.headers,
    body: contentType.includes('application/json') ? await response.json() : Buffer.from(await response.arrayBuffer()),
  };
}

test('Worker D1/R2: real API authentication, moderation, CMS, upload, backup and restart persistence', { timeout: 120_000 }, async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'yearbook-worker-'));
  let mf;
  t.after(async () => {
    if (mf) await mf.dispose();
    assert.equal(dirname(resolve(directory)), resolve(tmpdir()));
    assert.ok(directory.includes('yearbook-worker-'));
    await rm(directory, { recursive: true, force: true });
  });
  const scriptPath = await bundleWorker(directory);
  const options = convertV4MiniflareOptions({
    modules: [
      { type: 'ESModule', path: scriptPath },
      ...(await readdir(directory)).filter((name) => name.endsWith('.wasm')).map((name) => ({ type: 'CompiledWasm', path: join(directory, name) })),
    ],
    modulesRoot: directory,
    compatibilityDate: '2026-11-13',
    compatibilityFlags: ['nodejs_compat'],
    d1Databases: { DB: 'yearbook-integration-db' },
    r2Buckets: ['UPLOADS'],
    resourcePersistencePath: join(directory, 'state'),
    bindings: { PUBLIC_ORIGINS: frontendOrigin },
  });
  mf = new Miniflare(options);
  await mf.ready;
  const db = await mf.getD1Database('DB');
  await migrate(db);
  const request = (path, options) => workerRequest(mf, path, options);
  let content, auth, messageId, assetURL, assetBytes, backup;

  await t.test('D1 seed exposes the official roster and JSON API without SPA masking', async () => {
    const health = await request('/api/health');
    assert.equal(health.status, 200);
    assert.deepEqual(health.body, { status: 'ok', storage: 'd1-r2' });
    assert.equal(health.headers.get('cache-control'), 'no-store');
    const response = await request('/api/content');
    assert.equal(response.status, 200);
    content = response.body;
    assert.deepEqual(content.students.map((student) => student.name), officialNames);
    assert.equal(content.students.length, 32);
    assert.equal(content.teacher.name, 'Perdini Adma Sari, S.Pd.');
    assert.equal((await request('/api/missing')).status, 404);
    assert.equal((await request('/uploads/does-not-exist.webp')).status, 404);
  });

  await t.test('PBKDF2 admin login survives cross-host proxy while enforcing CSRF and exact origins', async () => {
    const password = 'worker-integration-password-475';
    const { hash, salt } = await hashPassword(password);
    assert.match(hash, /^pbkdf2-sha256\$[0-9]+\$/);
    assert.notEqual(hash, password);
    await db.prepare('INSERT INTO admins(username,password_hash,salt) VALUES(?,?,?)').bind('worker-admin', hash, salt).run();
    assert.equal((await request('/api/admin/content')).status, 401);
    for (const rejectedOrigin of [
      'https://attacker.example',
      'https://kelasips.vercel.app.attacker.example',
      'http://kelasips.vercel.app',
      'https://kelasips.vercel.app:444',
      'null',
    ]) {
      const rejected = await request('/api/auth/login', {
        method: 'POST', headers: { Origin: rejectedOrigin, 'x-forwarded-host': 'kelasips.vercel.app' },
        body: { username: 'worker-admin', password },
      });
      assert.equal(rejected.status, 403, `unexpectedly accepted ${rejectedOrigin}`);
    }
    const login = await request('/api/auth/login', {
      method: 'POST', headers: { Origin: frontendOrigin }, body: { username: 'worker-admin', password },
    });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
    assert.match(cookie, /; Secure/);
    assert.equal(login.headers.get('access-control-allow-origin'), null);
    auth = { Origin: frontendOrigin, Cookie: cookie.split(';')[0], 'x-csrf-token': login.body.csrfToken };
    assert.equal((await request('/api/auth/session', { headers: auth })).body.username, 'worker-admin');
    assert.equal((await request('/api/admin/content', {
      method: 'PUT', headers: { Origin: frontendOrigin, Cookie: auth.Cookie }, body: { content },
    })).status, 403);
  });

  await t.test('D1 performs atomic version checks for concurrent CMS saves', async () => {
    const a = structuredClone(content), b = structuredClone(content);
    a.cover.tagline = 'First concurrent edit';
    b.cover.tagline = 'Second concurrent edit';
    const results = await Promise.all([
      request('/api/admin/content', { method: 'PUT', headers: auth, body: { content: a } }),
      request('/api/admin/content', { method: 'PUT', headers: auth, body: { content: b } }),
    ]);
    assert.deepEqual(results.map((result) => result.status).sort(), [200,409]);
    const saved = results.find((result) => result.status === 200).body;
    assert.equal(saved.version, content.version + 1);
    assert.equal((await request('/api/content')).body.cover.tagline, saved.cover.tagline);
    content = saved;
  });

  await t.test('anonymous messages stay pending until server-side moderation', async () => {
    const body = { recipientId: 32, body: 'Terima kasih untuk kenangan kelas yang selalu tersimpan.', website: '' };
    const sent = await request('/api/messages', { method: 'POST', headers: { Origin: origin }, body });
    assert.equal(sent.status, 201);
    assert.equal(sent.body.status, 'pending');
    messageId = sent.body.id;
    assert.deepEqual((await request('/api/messages')).body.messages, []);
    assert.equal((await request('/api/messages', { method: 'POST', headers: { Origin: origin }, body })).status, 409);
    const adminMessages = await request('/api/admin/messages', { headers: auth });
    assert.equal(adminMessages.body.messages[0].recipientName, 'ZASKIA');
    assert.equal((await request(`/api/admin/messages/${messageId}`, {
      method: 'PATCH', headers: auth, body: { status: 'approved' },
    })).status, 200);
    const publicMessage = (await request('/api/messages')).body.messages[0];
    assert.equal(publicMessage.id, messageId);
    assert.deepEqual(Object.keys(publicMessage).sort(), ['body','createdAt','id','recipientId','recipientName']);
  });

  await t.test('Worker converts multipart images to WebP and stores actual bytes in R2', async () => {
    const image = await sharp({ create: { width: 16, height: 24, channels: 3, background: '#8d422e' } }).png().toBuffer();
    const form = new FormData();
    form.set('file', new Blob([image], { type: 'image/png' }), 'portrait.png');
    const uploaded = await request('/api/admin/upload', { method: 'POST', headers: auth, body: form });
    assert.equal(uploaded.status, 201, JSON.stringify(uploaded.body));
    assert.equal(uploaded.body.mime, 'image/webp');
    assetURL = uploaded.body.url;
    assert.match(assetURL, /^\/uploads\/[a-f0-9-]{36}\.webp$/);
    const fetched = await request(assetURL);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.headers.get('content-type'), 'image/webp');
    assetBytes = fetched.body;
    const metadata = await sharp(assetBytes).metadata();
    assert.equal(metadata.format, 'webp');
    assert.equal(metadata.exif, undefined);
    const bucket = await mf.getR2Bucket('UPLOADS');
    const stored = await bucket.get(assetURL.slice('/uploads/'.length));
    assert.ok(stored);
    assert.deepEqual(Buffer.from(await stored.arrayBuffer()), assetBytes);
    const fake = new FormData();
    fake.set('file', new Blob(['<svg onload="alert(1)"></svg>'], { type: 'image/png' }), 'fake.png');
    assert.equal((await request('/api/admin/upload', { method: 'POST', headers: auth, body: fake })).status, 400);
    content.teacher.photo = assetURL;
    const saved = await request('/api/admin/content', { method: 'PUT', headers: auth, body: { content } });
    assert.equal(saved.status, 200);
    content = saved.body;
  });

  await t.test('backup restores D1 content and moderated messages with R2 assets', async () => {
    const exported = await request('/api/admin/backup', { headers: auth });
    assert.equal(exported.status, 200);
    backup = exported.body;
    assert.equal(backup.format, 'xii-ips-yearbook/v1');
    assert.equal(backup.assets.length, 1);
    assert.equal(backup.messages[0].status, 'approved');
    const conflictingBackup = structuredClone(backup);
    const conflictingImage = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#ffffff' } }).webp().toBuffer();
    conflictingBackup.assets[0].data = conflictingImage.toString('base64');
    assert.equal((await request('/api/admin/restore', { method: 'POST', headers: auth, body: { backup: conflictingBackup } })).status, 409);
    assert.deepEqual((await request(assetURL)).body, assetBytes);
    const before = content.version;
    const changed = structuredClone(content);
    changed.teacher.name = 'Perubahan sementara';
    const saved = await request('/api/admin/content', { method: 'PUT', headers: auth, body: { content: changed } });
    assert.equal(saved.status, 200);
    assert.equal((await request(`/api/admin/messages/${messageId}`, { method: 'DELETE', headers: auth })).status, 200);
    const restored = await request('/api/admin/restore', { method: 'POST', headers: auth, body: { backup } });
    assert.equal(restored.status, 200);
    content = (await request('/api/content')).body;
    assert.equal(content.version, before + 2);
    assert.equal(content.teacher.name, 'Perdini Adma Sari, S.Pd.');
    assert.equal(content.teacher.photo, assetURL);
    assert.equal((await request('/api/messages')).body.messages[0].id, messageId);
    const invalidBackup = { ...backup, assets: [{ name: '../escape.webp', data: 'YWJj' }] };
    assert.equal((await request('/api/admin/restore', { method: 'POST', headers: auth, body: { backup: invalidBackup } })).status, 400);
  });

  await t.test('account replacement changes PBKDF2 credentials and revokes the old session', async () => {
    const oldAuth = auth;
    const replacement = await request('/api/admin/account', {
      method: 'POST', headers: auth,
      body: {
        currentPassword: 'worker-integration-password-475',
        newUsername: 'new-worker-admin',
        newPassword: 'new-worker-integration-password-851',
      },
    });
    assert.equal(replacement.status, 200);
    assert.equal(replacement.body.username, 'new-worker-admin');
    assert.notEqual(replacement.body.csrfToken, oldAuth['x-csrf-token']);
    auth = {
      Origin: frontendOrigin,
      Cookie: replacement.headers.get('set-cookie').split(';')[0],
      'x-csrf-token': replacement.body.csrfToken,
    };
    assert.equal((await request('/api/auth/session', { headers: oldAuth })).status, 401);
    assert.equal((await request('/api/auth/session', { headers: auth })).body.username, 'new-worker-admin');
    const currentDB = await mf.getD1Database('DB');
    assert.equal(await currentDB.prepare('SELECT username FROM admins WHERE username=?').bind('worker-admin').first(), null);
    const stored = await currentDB.prepare('SELECT password_hash FROM admins WHERE username=?').bind('new-worker-admin').first();
    assert.match(stored.password_hash, /^pbkdf2-sha256\$[0-9]+\$/);
  });

  await t.test('D1 records, admin sessions and R2 files remain after workerd restarts', async () => {
    await mf.dispose();
    mf = new Miniflare(options);
    await mf.ready;
    const persisted = await request('/api/content');
    assert.equal(persisted.body.version, content.version);
    assert.equal(persisted.body.cover.tagline, content.cover.tagline);
    assert.equal(persisted.body.teacher.photo, assetURL);
    assert.equal((await request('/api/messages')).body.messages[0].id, messageId);
    assert.deepEqual((await request(assetURL)).body, assetBytes);
    assert.equal((await request('/api/auth/session', { headers: auth })).status, 200);
    assert.equal((await request('/api/auth/logout', { method: 'POST', headers: auth })).status, 200);
    assert.equal((await request('/api/admin/content', { headers: auth })).status, 401);
  });
});

test('Worker D1-only: file upload, byte ranges, backup and restart work without an R2 binding', { timeout: 120_000 }, async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'yearbook-worker-d1-files-'));
  let mf;
  t.after(async () => {
    if (mf) await mf.dispose();
    assert.equal(dirname(resolve(directory)), resolve(tmpdir()));
    assert.ok(directory.includes('yearbook-worker-d1-files-'));
    await rm(directory, { recursive: true, force: true });
  });
  const scriptPath = await bundleWorker(directory);
  const options = convertV4MiniflareOptions({
    modules: [
      { type: 'ESModule', path: scriptPath },
      ...(await readdir(directory)).filter((name) => name.endsWith('.wasm')).map((name) => ({ type: 'CompiledWasm', path: join(directory, name) })),
    ],
    modulesRoot: directory,
    compatibilityDate: '2026-11-13',
    compatibilityFlags: ['nodejs_compat'],
    d1Databases: { DB: 'yearbook-d1-files-db' },
    resourcePersistencePath: join(directory, 'state'),
    bindings: { PUBLIC_ORIGINS: frontendOrigin },
  });
  mf = new Miniflare(options);
  await mf.ready;
  const db = await mf.getD1Database('DB');
  await migrate(db);
  const request = (path, options) => workerRequest(mf, path, options);
  assert.deepEqual((await request('/api/health')).body, { status: 'ok', storage: 'd1' });
  let content = (await request('/api/content')).body;
  const password = 'd1-storage-integration-password-478';
  const { hash, salt } = await hashPassword(password);
  await db.prepare('INSERT INTO admins(username,password_hash,salt) VALUES(?,?,?)').bind('d1-admin', hash, salt).run();
  const login = await request('/api/auth/login', { method: 'POST', headers: { Origin: frontendOrigin }, body: { username: 'd1-admin', password } });
  assert.equal(login.status, 200);
  const auth = { Origin: frontendOrigin, Cookie: login.headers.get('set-cookie').split(';')[0], 'x-csrf-token': login.body.csrfToken };
  const image = await sharp({ create: { width: 24, height: 36, channels: 3, background: '#a14d35' } }).png().toBuffer();
  const form = new FormData();
  form.set('file', new Blob([image], { type: 'image/png' }), 'photo.png');
  const upload = await request('/api/admin/upload', { method: 'POST', headers: auth, body: form });
  assert.equal(upload.status, 201, JSON.stringify(upload.body));
  const assetURL = upload.body.url;
  const full = await request(assetURL);
  assert.equal(full.status, 200);
  assert.equal((await sharp(full.body).metadata()).format, 'webp');
  const partial = await request(assetURL, { headers: { Range: 'bytes=0-15' } });
  assert.equal(partial.status, 206);
  assert.deepEqual(partial.body, full.body.subarray(0,16));
  assert.equal(partial.headers.get('content-range'), `bytes 0-15/${full.body.length}`);
  const suffix = await request(assetURL, { headers: { Range: 'bytes=-8' } });
  assert.equal(suffix.status, 206);
  assert.deepEqual(suffix.body, full.body.subarray(-8));
  const impossibleRange = await request(assetURL, { headers: { Range: `bytes=${full.body.length}-` } });
  assert.equal(impossibleRange.status, 416);
  // A real PCM WAV larger than one 512 KiB storage chunk exercises assembly
  // and ranges that span the boundary between database rows.
  const wav = Buffer.alloc(44 + 700_000);
  wav.write('RIFF',0); wav.writeUInt32LE(wav.length-8,4); wav.write('WAVE',8);
  wav.write('fmt ',12); wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(22050,24); wav.writeUInt32LE(44100,28); wav.writeUInt16LE(2,32); wav.writeUInt16LE(16,34);
  wav.write('data',36); wav.writeUInt32LE(wav.length-44,40);
  for (let i=44; i<wav.length; i++) wav[i]=i%251;
  const audioForm = new FormData();
  audioForm.set('file', new Blob([wav], { type: 'audio/wav' }), 'memory-audio.wav');
  const audioUpload = await request('/api/admin/upload', { method: 'POST', headers: auth, body: audioForm });
  assert.equal(audioUpload.status, 201, JSON.stringify(audioUpload.body));
  const audioURL = audioUpload.body.url;
  assert.deepEqual((await request(audioURL)).body, wav);
  assert.deepEqual(await db.prepare('SELECT DISTINCT encoding,typeof(data) AS type FROM asset_chunks WHERE name=?').bind(audioURL.slice('/uploads/'.length)).all().then(result=>result.results),[{encoding:'base64',type:'text'}]);
  const rangeStart=512*1024-8, rangeEnd=512*1024+8;
  const crossChunk = await request(audioURL, { headers: { Range: `bytes=${rangeStart}-${rangeEnd}` } });
  assert.equal(crossChunk.status, 206);
  assert.deepEqual(crossChunk.body, wav.subarray(rangeStart,rangeEnd+1));
  content.teacher.photo = assetURL;
  content.settings.audioUrl = audioURL;
  const saved = await request('/api/admin/content', { method: 'PUT', headers: auth, body: { content } });
  assert.equal(saved.status, 200);
  content = saved.body;
  const exported = await request('/api/admin/backup', { headers: auth });
  assert.equal(exported.status, 200);
  assert.equal(exported.body.assets.length, 2);
  const imageBackup = exported.body.assets.find((asset) => `/uploads/${asset.name}` === assetURL);
  const audioBackup = exported.body.assets.find((asset) => `/uploads/${asset.name}` === audioURL);
  assert.deepEqual(Buffer.from(imageBackup.data, 'base64'), full.body);
  assert.deepEqual(Buffer.from(audioBackup.data, 'base64'), wav);
  const oversizedRestore = structuredClone(exported.body);
  for (let i=1; i<=46; i++) {
    oversizedRestore.assets.push({name:`00000000-0000-4000-8000-${String(i).padStart(12,'0')}.webp`,data:full.body.toString('base64')});
  }
  const refusedRestore = await request('/api/admin/restore',{method:'POST',headers:auth,body:{backup:oversizedRestore}});
  assert.equal(refusedRestore.status,413,JSON.stringify(refusedRestore.body));
  assert.equal((await request('/api/content')).body.version,content.version);
  assert.equal((await request('/uploads/00000000-0000-4000-8000-000000000001.webp')).status,404);
  const legacyName='ffffffff-ffff-4fff-8fff-ffffffffffff.webp';
  const legacyURL=`/uploads/${legacyName}`;
  const createdAt=new Date().toISOString();
  const legacyBytes=full.body.buffer.slice(full.body.byteOffset,full.body.byteOffset+full.body.byteLength);
  await db.batch([
    db.prepare('INSERT INTO asset_objects(name,mime,bytes,etag,uploaded_at) VALUES(?,?,?,?,?)').bind(legacyName,'image/webp',full.body.length,createHash('sha256').update(full.body).digest('hex'),createdAt),
    // Omitting encoding matches the old schema and migration default.
    db.prepare('INSERT INTO asset_chunks(name,chunk_index,data) VALUES(?,?,?)').bind(legacyName,0,legacyBytes),
    db.prepare('INSERT INTO assets(name,mime,bytes,created_at) VALUES(?,?,?,?)').bind(legacyName,'image/webp',full.body.length,createdAt),
  ]);
  assert.deepEqual(await db.prepare('SELECT encoding,typeof(data) AS type FROM asset_chunks WHERE name=?').bind(legacyName).first(),{encoding:'binary',type:'blob'});
  assert.deepEqual((await request(legacyURL)).body,full.body);
  const legacyRange=await request(legacyURL,{headers:{Range:'bytes=0-15'}});
  assert.equal(legacyRange.status,206);
  assert.deepEqual(legacyRange.body,full.body.subarray(0,16));
  await mf.dispose();
  mf = new Miniflare(options);
  await mf.ready;
  assert.equal((await request('/api/content')).body.teacher.photo, assetURL);
  assert.equal((await request('/api/content')).body.version, content.version);
  assert.deepEqual((await request(assetURL)).body, full.body);
  assert.equal((await request('/api/content')).body.settings.audioUrl, audioURL);
  assert.deepEqual((await request(audioURL)).body, wav);
  assert.deepEqual((await request(legacyURL)).body,full.body);
  assert.equal((await request('/api/auth/session', { headers: auth })).status, 200);
  await mf.dispose();
  mf = new Miniflare(convertV4MiniflareOptions({
    modules: [
      {type:'ESModule',path:scriptPath},
      ...(await readdir(directory)).filter(name=>name.endsWith('.wasm')).map(name=>({type:'CompiledWasm',path:join(directory,name)})),
    ],
    modulesRoot:directory,
    compatibilityDate:'2026-11-13',compatibilityFlags:['nodejs_compat'],
    d1Databases:{DB:'yearbook-d1-files-db'},r2Buckets:['UPLOADS'],
    resourcePersistencePath:join(directory,'state'),bindings:{PUBLIC_ORIGINS:frontendOrigin},
  }));
  await mf.ready;
  assert.deepEqual((await request('/api/health')).body,{status:'ok',storage:'d1-r2'});
  assert.deepEqual((await request(assetURL)).body,full.body);
  assert.deepEqual((await request(audioURL)).body,wav);
  assert.deepEqual((await request(legacyURL)).body,full.body);
  const nextImage = new FormData();
  nextImage.set('file',new Blob([image],{type:'image/png'}),'next-photo.png');
  const nextUpload = await request('/api/admin/upload',{method:'POST',headers:auth,body:nextImage});
  assert.equal(nextUpload.status,201,JSON.stringify(nextUpload.body));
  const bucket = await mf.getR2Bucket('UPLOADS');
  assert.equal(await bucket.get(assetURL.slice('/uploads/'.length)),null);
  assert.ok(await bucket.get(nextUpload.body.url.slice('/uploads/'.length)));
  const hybridBackup = await request('/api/admin/backup',{headers:auth});
  assert.equal(hybridBackup.status,200,JSON.stringify(hybridBackup.body));
  assert.equal(hybridBackup.body.assets.length,4);
});
