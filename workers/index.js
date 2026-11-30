import { createSeed } from '../server/seed.js';
import { normalizeContent, publicContent } from '../server/content-model.js';
import { inspectAudio, inspectVideo } from '../server/media-types.js';
import { InputError, validateContent, validateMessage, validateBackup } from '../server/validation.js';
import { createDefaultClassData } from '../src/data/classData.js';
import {
  DEFAULT_PAVILION_PIN,
  publicPavilionView,
  sanitizePavilionState,
  validatePavilionMessage,
} from '../server/pavilion-model.js';
import { normalizeImage, inspectImage } from './images.js';
import { randomHex, sha256, hmac, hashPassword, checkPassword, validateCredentials, checkOrigin, sessionCookie, getVisitorIP } from './security.js';
import { D1Storage, HybridStorage, D1_CHUNK_BYTES, D1_FILE_MAX_BYTES } from './storage.js';

const encoder = new TextEncoder();
const twelveMB = 12 * 1024 * 1024;
const maxBackupBytes = 20 * 1024 * 1024;
const maxRestoreBytes = 32 * 1024 * 1024;
const maxBackupAssets = 200;
const sessionLifetime = 8 * 60 * 60 * 1000;
const assetName = /^[a-f0-9-]{36}\.(webp|mp3|m4a|wav|ogg|mp4|webm)$/;
const initialized = new WeakMap();
const contentSecurityPolicy = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; media-src 'self' data: blob: https:; connect-src 'self' https://xii-ips.fahmigambutt.workers.dev; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'";

function json(value, status = 200, extraHeaders) {
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(value), { status, headers });
}

function secureResponse(response, request) {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'same-origin');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (!headers.has('Content-Security-Policy')) headers.set('Content-Security-Policy', contentSecurityPolicy);
  if (new URL(request.url).pathname.startsWith('/api/')) headers.set('Cache-Control', 'no-store');
  return new Response(request.method === 'HEAD' ? null : response.body, { status: response.status, statusText: response.statusText, headers });
}

async function initialize(env) {
  if (!env.DB?.prepare || !env.UPLOADS?.get) throw new InputError('Penyimpanan Cloudflare belum dikonfigurasi. Hubungkan D1 dan R2, lalu jalankan migrasi database.', 503);
  let ready = initialized.get(env.DB);
  if (!ready) {
    ready = env.DB.batch([
      env.DB.prepare('INSERT INTO content(id,json) VALUES(1,?) ON CONFLICT(id) DO NOTHING').bind(JSON.stringify(createSeed())),
      env.DB.prepare("INSERT INTO metadata(key,value) VALUES('ip-salt',?) ON CONFLICT(key) DO NOTHING").bind(randomHex()),
    ]);
    initialized.set(env.DB, ready);
  }
  try { await ready; }
  catch (error) {
    initialized.delete(env.DB);
    console.error('[Worker storage]', error.message);
    throw new InputError('Database belum siap. Jalankan migrasi D1 sebelum membuka situs.', 503);
  }
}

async function contentRow(db) {
  const row = await db.prepare('SELECT json FROM content WHERE id=1').first();
  if (!row) throw new InputError('Konten belum tersedia. Coba muat ulang situs.', 503);
  return row;
}

async function loadContent(db) {
  return normalizeContent(JSON.parse((await contentRow(db)).json));
}

async function readBytes(request, limit) {
  const declared = request.headers.get('Content-Length');
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > limit)) throw new InputError('Ukuran permintaan terlalu besar.', 413);
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) { await reader.cancel(); throw new InputError('Ukuran permintaan terlalu besar.', 413); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

async function readJSON(request, limit = 512 * 1024) {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type') || '')) throw new InputError('Kirim permintaan sebagai JSON.', 415);
  const bytes = await readBytes(request, limit);
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); }
  catch { throw new InputError('JSON tidak valid.'); }
}

async function ipKey(request, db, env) {
  const salt = await db.prepare("SELECT value FROM metadata WHERE key='ip-salt'").first();
  return hmac(salt.value, await getVisitorIP(request, env.VERCEL_PROXY_SECRET));
}

async function rateLimit(request, db, env, label, limit, windowMS, time) {
  const key = `${label}:${await ipKey(request, db, env)}`;
  const row = await db.prepare(`INSERT INTO rate_limits(key,count,reset_at) VALUES(?,1,?)
    ON CONFLICT(key) DO UPDATE SET
      count=CASE WHEN rate_limits.reset_at>? THEN rate_limits.count+1 ELSE 1 END,
      reset_at=CASE WHEN rate_limits.reset_at>? THEN rate_limits.reset_at ELSE excluded.reset_at END
    RETURNING count,reset_at`).bind(key, time + windowMS, time, time).first();
  if (row.count > limit) throw new InputError('Terlalu banyak percobaan. Silakan coba lagi beberapa saat lagi.', 429);
  await db.prepare('DELETE FROM rate_limits WHERE reset_at<?').bind(time - 24 * 60 * 60 * 1000).run();
  return key;
}

async function authenticate(request, db, time) {
  const cookie = request.headers.get('Cookie')?.split(';').map(value => value.trim()).find(value => value.startsWith('yearbook_session='))?.slice('yearbook_session='.length);
  if (!cookie || !/^[a-f0-9]{64}$/.test(cookie)) throw new InputError('Silakan masuk sebagai admin.', 401);
  const session = await db.prepare('SELECT * FROM sessions WHERE token_hash=? AND expires_at>?').bind(await sha256(cookie), time).first();
  if (!session) throw new InputError('Sesi berakhir. Silakan masuk kembali.', 401);
  if (!['GET', 'HEAD'].includes(request.method) && request.headers.get('x-csrf-token') !== session.csrf_token) throw new InputError('Token keamanan tidak valid. Muat ulang dashboard.', 403);
  return session;
}

async function newSession(db, username, time) {
  const token = randomHex();
  const csrfToken = randomHex();
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(time),
    db.prepare('INSERT INTO sessions(token_hash,username,csrf_token,expires_at) VALUES(?,?,?,?)').bind(await sha256(token), username, csrfToken, time + sessionLifetime),
  ]);
  return { token, csrfToken };
}

async function messages(db, status, withNames = true) {
  const result = status
    ? await db.prepare('SELECT * FROM messages WHERE status=? ORDER BY id DESC LIMIT 1000').bind(status).all()
    : await db.prepare('SELECT * FROM messages ORDER BY id DESC LIMIT 10000').all();
  const students = withNames ? (await loadContent(db)).students : [];
  return result.results.map(row => ({ id: row.id, recipientId: row.recipient_id, ...(withNames ? { recipientName: students.find(student => student.id === row.recipient_id)?.name || '' } : {}), body: row.body, status: row.status, createdAt: row.created_at }));
}

async function upload(request, env, time) {
  const type = request.headers.get('Content-Type') || '';
  if (!/^multipart\/form-data(?:;|$)/i.test(type)) throw new InputError('Kirim berkas melalui formulir unggahan.', 415);
  const bytes = await readBytes(request, twelveMB + 64 * 1024);
  let form;
  try { form = await new Response(bytes, { headers: { 'Content-Type': type } }).formData(); }
  catch { throw new InputError('Formulir unggahan tidak valid.'); }
  const files = [...form.entries()].filter(([, value]) => typeof value !== 'string');
  const file = form.get('file');
  if (files.length !== 1 || [...form.entries()].length > 3 || form.getAll('file').length !== 1 || !file || typeof file === 'string') throw new InputError('Pilih satu JPEG, PNG, WebP, MP4, WebM, MP3, WAV, atau OGG (maksimal 12 MB).');
  if (file.size > twelveMB) throw new InputError('Ukuran file maksimal 12 MB.');
  if (!file.size) throw new InputError('Berkas kosong tidak dapat diunggah.');
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'application/ogg', 'application/octet-stream', ''];
  const fileMime = (file.type || '').toLowerCase();
  const fileName = (file.name || '').toLowerCase();
  const looksImage = fileMime.startsWith('image/') || (!fileMime || fileMime === 'application/octet-stream') && /\.(jpe?g|png|webp)$/.test(fileName);
  const looksVideo = fileMime.startsWith('video/') || (!fileMime || fileMime === 'application/octet-stream') && /\.(mp4|webm)$/.test(fileName);
  const looksAudio = fileMime.startsWith('audio/') || fileMime === 'application/ogg' || (!fileMime || fileMime === 'application/octet-stream') && /\.(mp3|m4a|aac|wav|ogg)$/.test(fileName);
  if (!allowed.includes(fileMime) || (!looksImage && !looksVideo && !looksAudio)) throw new InputError('Pilih JPEG, PNG, WebP, MP4, WebM, MP3, M4A, WAV, atau OGG (maksimal 10 MB).');
  let buffer = new Uint8Array(await file.arrayBuffer());
  let media;
  if (looksImage) {
    try {
      const normalized = await normalizeImage(buffer);
      buffer = normalized.buffer;
      media = { extension: 'webp', mime: 'image/webp' };
    } catch (error) {
      if (error instanceof InputError) throw error;
      throw new InputError('Gambar rusak, terlalu besar, atau format tidak didukung.');
    }
  } else if (looksVideo) {
    media = inspectVideo(buffer);
    if (!media) throw new InputError('Isi file video tidak valid. Gunakan MP4 (H.264) atau WebM.');
  } else {
    media = inspectAudio(buffer);
    if (!media) throw new InputError('Isi file audio tidak valid.');
  }
  if (buffer.byteLength > twelveMB) throw new InputError('Ukuran hasil unggahan maksimal 12 MB.');
  const name = `${crypto.randomUUID()}.${media.extension}`;
  const stored = await env.UPLOADS.put(name, buffer, { httpMetadata: { contentType: media.mime } });
  if (!stored) throw new InputError('Nama aset sudah digunakan. Coba unggah kembali.', 409);
  try {
    await env.DB.prepare('INSERT INTO assets(name,mime,bytes,created_at) VALUES(?,?,?,?)').bind(name, media.mime, buffer.byteLength, new Date(time).toISOString()).run();
  } catch (error) {
    await env.UPLOADS.delete(name).catch(() => {});
    throw error;
  }
  return json({ url: `/uploads/${name}`, bytes: buffer.byteLength, mime: media.mime }, 201);
}

function rangeFor(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2]) || size < 1) return null;
  let start, end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix < 1) return null;
    start = Math.max(0, size - suffix); end = size - 1;
  } else {
    start = Number(match[1]); end = match[2] ? Number(match[2]) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || start >= size) return null;
    end = Math.min(end, size - 1);
  }
  return { offset: start, length: end - start + 1, end };
}

async function serveUpload(request, env, name) {
  if (!assetName.test(name)) throw new InputError('Berkas tidak ditemukan.', 404);
  if (!['GET', 'HEAD'].includes(request.method)) return json({ error: 'Metode tidak didukung.' }, 405, { Allow: 'GET, HEAD' });
  const metadata = await env.DB.prepare('SELECT mime,bytes FROM assets WHERE name=?').bind(name).first();
  const object = metadata ? await env.UPLOADS.head(name) : null;
  if (!object) throw new InputError('Berkas tidak ditemukan.', 404);
  const headers = new Headers({ 'Content-Type': metadata.mime, 'Content-Length': String(object.size), 'Cache-Control': 'public, max-age=31536000, immutable', 'Accept-Ranges': 'bytes', 'Content-Security-Policy': "default-src 'none'", ETag: object.httpEtag });
  if (object.uploaded) headers.set('Last-Modified', object.uploaded.toUTCString());
  const etags = request.headers.get('If-None-Match')?.split(',').map(value => value.trim().replace(/^W\//, ''));
  if (etags?.includes(object.httpEtag) || etags?.includes('*')) {
    headers.delete('Content-Length');
    return new Response(null, { status: 304, headers });
  }
  let rangeHeader = request.headers.get('Range');
  const ifRange = request.headers.get('If-Range');
  if (rangeHeader && ifRange && ifRange !== object.httpEtag && !(object.uploaded && Number.isFinite(Date.parse(ifRange)) && object.uploaded.getTime() <= Date.parse(ifRange))) rangeHeader = null;
  let range;
  if (rangeHeader) {
    range = rangeFor(rangeHeader, object.size);
    if (!range) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${object.size}`, 'Cache-Control': 'no-store' } });
    headers.set('Content-Range', `bytes ${range.offset}-${range.end}/${object.size}`);
    headers.set('Content-Length', String(range.length));
  }
  if (request.method === 'HEAD') return new Response(null, { status: range ? 206 : 200, headers });
  const result = await env.UPLOADS.get(name, range ? { range: { offset: range.offset, length: range.length } } : undefined);
  if (!result) throw new InputError('Berkas tidak ditemukan.', 404);
  return new Response(result.body, { status: range ? 206 : 200, headers });
}

async function exportBackup(env, time) {
  // Content and the bounded asset list fit comfortably in one D1 row. Keep
  // messages in their own query so thousands of letters don't hit row limits.
  const snapshot = await env.DB.prepare(`SELECT json AS content,
    (SELECT json_group_array(json_object('name',name,'bytes',bytes)) FROM (SELECT name,bytes FROM assets ORDER BY name LIMIT 201)) AS assets
    FROM content WHERE id=1`).first();
  const rows = JSON.parse(snapshot.assets);
  if (rows.length > maxBackupAssets || rows.reduce((total, row) => total + Number(row.bytes), 0) > maxBackupBytes) throw new InputError('Backup Workers dibatasi 200 berkas dan 20 MB aset. Cadangkan penyimpanan secara terpisah untuk data yang lebih besar.', 413);
  if (env.storageKind === 'd1' && rows.length > 45) throw new InputError('Backup D1 melalui dashboard dibatasi 45 berkas. Gunakan ekspor D1 melalui CLI Cloudflare untuk backup lengkap.', 413);
  if (env.storageKind === 'd1-r2' && (await env.UPLOADS.legacyKeys(rows.map(row => row.name))).size > 44) throw new InputError('Backup ini masih berisi terlalu banyak berkas lama pada D1. Gunakan ekspor D1 melalui CLI Cloudflare untuk backup lengkap.', 413);
  const backup = { format: 'xii-ips-yearbook/v1', createdAt: new Date(time).toISOString(), content: JSON.parse(snapshot.content), messages: await messages(env.DB, undefined, false), assets: [] };
  for (const row of rows) {
    const object = await env.UPLOADS.get(row.name);
    if (!object || object.size !== Number(row.bytes)) throw new InputError('Ada aset yang hilang. Periksa R2 sebelum membuat backup.', 409);
    backup.assets.push({ name: row.name, data: Buffer.from(await object.arrayBuffer()).toString('base64') });
  }
  const body = JSON.stringify(backup);
  if (encoder.encode(body).byteLength > maxRestoreBytes) throw new InputError('Backup JSON melebihi batas Workers 32 MB. Cadangkan D1 dan R2 secara terpisah.', 413);
  return new Response(body, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Disposition': 'attachment; filename="xii-ips-backup.json"' } });
}

function chunks(values, size) {
  const result = [];
  for (let i = 0; i < values.length; i += size) result.push(values.slice(i, i + size));
  return result;
}

async function restoreBackup(request, env, time) {
  const input = await readJSON(request, maxRestoreBytes);
  // Check encoded totals before validateBackup allocates all decoded assets.
  if (Array.isArray(input?.backup?.assets)) {
    if (input.backup.assets.length > maxBackupAssets) throw new InputError('Backup Workers dibatasi maksimal 200 berkas.', 413);
    const encoded = input.backup.assets.reduce((total, asset) => total + (typeof asset?.data === 'string' ? asset.data.length : 0), 0);
    if (encoded > Math.ceil(maxBackupBytes / 3) * 4) throw new InputError('Batas aset backup Workers adalah 20 MB.', 413);
  }
  const backup = validateBackup(input?.backup);
  if (backup.assets.reduce((total, asset) => total + asset.buffer.byteLength, 0) > maxBackupBytes) throw new InputError('Batas aset backup Workers adalah 20 MB.', 413);
  const names = new Set(backup.assets.map(asset => asset.name));
  const urls = [backup.content.cover.image, backup.content.teacher.photo, backup.content.farewell.photo, backup.content.settings.audioUrl, ...backup.content.students.map(student => student.photo), ...backup.content.memories.flatMap(memory => [memory.photo, memory.thumb, memory.video]), ...backup.content.pages.map(page => page.photo)];
  for (const url of urls.filter(Boolean)) if (!names.has(url.slice('/uploads/'.length))) throw new InputError('Backup tidak lengkap: aset yang dirujuk tidak ditemukan.');
  const assets = [];
  for (const asset of backup.assets) {
    const extension = asset.name.split('.').pop();
    let mime;
    if (extension === 'webp') {
      let image;
      try { image = inspectImage(asset.buffer); } catch { /* Validation error below is safe for visitors. */ }
      if (!image || image.format !== 'webp') throw new InputError('Gambar dalam backup tidak valid.');
      mime = 'image/webp';
    } else if (extension === 'mp4' || extension === 'webm') {
      const video = inspectVideo(asset.buffer);
      if (!video || video.extension !== extension) throw new InputError('Video dalam backup tidak valid.');
      mime = video.mime;
    } else {
      const audio = inspectAudio(asset.buffer);
      if (!audio || audio.extension !== extension) throw new InputError('Audio dalam backup tidak valid.');
      mime = audio.mime;
    }
    assets.push({ ...asset, mime });
  }
  let knownNames;
  if (env.storageKind === 'd1') {
    for (const asset of assets) if (asset.buffer.byteLength > D1_FILE_MAX_BYTES) throw new InputError('Penyimpanan D1 menerima file maksimal 4 MB. Aktifkan R2 untuk file hingga 12 MB.', 413);
    knownNames = new Set((await env.UPLOADS.describeMany(assets.map(asset => asset.name))).map(asset => asset.key));
    // Reserve cold initialization, authentication, classification, final
    // content/message/asset updates, and a concurrent conditional-put retry.
    const fileQueries = assets.reduce((total, asset) => total + (knownNames.has(asset.name) ? 1 : 2 + Math.ceil(asset.buffer.byteLength / D1_CHUNK_BYTES)), 0);
    const queries = 6 + fileQueries + Math.ceil(backup.messages.length / 250) + Math.ceil(assets.length / 500);
    if (queries > 40) throw new InputError('Restore D1 melebihi batas 40 operasi database per permintaan. Gunakan CLI Cloudflare untuk pemulihan lengkap, atau aktifkan R2.', 413);
  } else {
    const legacy = await env.UPLOADS.legacyKeys(assets.map(asset => asset.name));
    const queries = 6 + legacy.size + Math.ceil(backup.messages.length / 250) + Math.ceil(assets.length / 500);
    if (queries > 50) throw new InputError('Restore dengan berkas lama D1 melebihi batas operasi database. Gunakan CLI Cloudflare untuk pemulihan lengkap.', 413);
  }
  for (const asset of assets) {
    const existing = knownNames && !knownNames.has(asset.name) ? null : await env.UPLOADS.get(asset.name);
    if (existing && (existing.size !== asset.buffer.byteLength || await sha256(await existing.arrayBuffer()) !== await sha256(asset.buffer))) throw new InputError('Aset backup bertentangan dengan aset yang ada.', 409);
    asset.exists = !!existing;
  }
  for (const asset of assets) {
    if (asset.exists) continue;
    const stored = await env.UPLOADS.put(asset.name, asset.buffer, { onlyIf: new Headers({ 'If-None-Match': '*' }), httpMetadata: { contentType: asset.mime } });
    if (!stored) {
      const existing = await env.UPLOADS.get(asset.name);
      if (!existing || existing.size !== asset.buffer.byteLength || await sha256(await existing.arrayBuffer()) !== await sha256(asset.buffer)) throw new InputError('Aset backup bertentangan dengan aset yang ada.', 409);
    }
  }
  const statements = [
    env.DB.prepare("UPDATE content SET json=json_set(?,'$.version',json_extract(json,'$.version')+1) WHERE id=1 RETURNING json").bind(JSON.stringify(backup.content)),
    env.DB.prepare('DELETE FROM messages'),
  ];
  // JSON arrays keep each statement below D1's parameter limit and keep a
  // 10,000-message restore within the per-request query limit.
  for (const group of chunks(backup.messages, 250)) statements.push(env.DB.prepare(`INSERT INTO messages(id,recipient_id,body,status,created_at)
    SELECT json_extract(value,'$.id'),json_extract(value,'$.recipientId'),json_extract(value,'$.body'),json_extract(value,'$.status'),json_extract(value,'$.createdAt') FROM json_each(?)`).bind(JSON.stringify(group)));
  const assetMetadata = assets.map(asset => ({ name: asset.name, mime: asset.mime, bytes: asset.buffer.byteLength, createdAt: new Date(time).toISOString() }));
  for (const group of chunks(assetMetadata, 500)) statements.push(env.DB.prepare(`INSERT OR IGNORE INTO assets(name,mime,bytes,created_at)
    SELECT json_extract(value,'$.name'),json_extract(value,'$.mime'),json_extract(value,'$.bytes'),json_extract(value,'$.createdAt') FROM json_each(?)`).bind(JSON.stringify(group)));
  // D1 batch is atomic. R2 objects remain immutable; a failed D1 batch may
  // leave unindexed objects, but must never delete another request's assets.
  const results = await env.DB.batch(statements);
  const saved = results[0].results?.[0];
  return json({ success: true, version: saved ? JSON.parse(saved.json).version : (await loadContent(env.DB)).version });
}

async function getPavilionPin(db, env) {
  const row = await db.prepare("SELECT value FROM metadata WHERE key='pavilion-pin'").first();
  return row?.value || env.ADMIN_PIN || DEFAULT_PAVILION_PIN;
}

async function requirePavilionPin(request, db, env) {
  const provided = String(request.headers.get('x-admin-pin') || '').trim();
  if (!provided || provided !== await getPavilionPin(db, env)) {
    throw new InputError('PIN/Password admin tidak sesuai.', 401);
  }
}

async function loadPavilion(db) {
  const row = await db.prepare("SELECT value FROM metadata WHERE key='pavilion-state'").first();
  if (!row?.value) return createDefaultClassData();
  try { return sanitizePavilionState(JSON.parse(row.value)); }
  catch { return createDefaultClassData(); }
}

async function savePavilion(db, state) {
  await db.prepare("INSERT INTO metadata(key,value) VALUES('pavilion-state',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value")
    .bind(JSON.stringify(state))
    .run();
  return state;
}

async function handleAPI(request, env, url) {
  const db = env.DB;
  const path = url.pathname;
  const method = request.method === 'HEAD' ? 'GET' : request.method;
  const time = Date.now();
  if (method === 'OPTIONS') {
    const corsHeaders = { 'Cache-Control': 'no-store' };
    if (path === '/api/pavilion/upload' && request.headers.get('Origin')) {
      checkOrigin(new Request(request.url, { method: 'POST', headers: request.headers }), env.PUBLIC_ORIGINS);
      corsHeaders['Access-Control-Allow-Origin'] = request.headers.get('Origin');
      corsHeaders['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
      corsHeaders['Access-Control-Allow-Headers'] = 'Content-Type, x-admin-pin';
      corsHeaders['Vary'] = 'Origin';
    }
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  let session;
  if (path.startsWith('/api/admin/') || path === '/api/admin' || path === '/api/auth/session' || path === '/api/auth/logout') session = await authenticate(request, db, time);
  if (path === '/api/health' && method === 'GET') return json({ status: 'ok', storage: env.storageKind || 'd1-r2' });
  if (path === '/api/pavilion' && method === 'GET') {
    const state = await loadPavilion(db);
    if (url.searchParams.get('admin') === '1') {
      await requirePavilionPin(request, db, env);
      return json(state);
    }
    return json(publicPavilionView(state));
  }
  if (path === '/api/pavilion/verify-pin' && method === 'POST') {
    const rateKey = await rateLimit(request, db, env, 'pavilion-login', 8, 15 * 60 * 1000, time);
    const body = await readJSON(request) || {};
    const pin = String(body.pin || '').trim();
    if (!pin || pin !== await getPavilionPin(db, env)) throw new InputError('PIN/Password salah.', 401);
    await db.prepare('DELETE FROM rate_limits WHERE key=?').bind(rateKey).run();
    return json({ ok: true });
  }
  if (path === '/api/pavilion/change-pin' && method === 'POST') {
    const rateKey = await rateLimit(request, db, env, 'pavilion-pin', 5, 15 * 60 * 1000, time);
    const body = await readJSON(request) || {};
    const currentPin = String(body.currentPin || request.headers.get('x-admin-pin') || '').trim();
    if (!currentPin || currentPin !== await getPavilionPin(db, env)) throw new InputError('PIN/Password saat ini salah.', 401);
    const newPin = String(body.newPin || '').trim();
    if (newPin.length < 4 || newPin.length > 64) throw new InputError('PIN/Password baru harus 4–64 karakter.');
    await db.prepare("INSERT INTO metadata(key,value) VALUES('pavilion-pin',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(newPin).run();
    await db.prepare('DELETE FROM rate_limits WHERE key=?').bind(rateKey).run();
    return json({ ok: true });
  }
  if (path === '/api/pavilion' && method === 'PUT') {
    await requirePavilionPin(request, db, env);
    const body = await readJSON(request, 8 * 1024 * 1024);
    const current = await loadPavilion(db);
    const next = sanitizePavilionState(body?.data);
    next.version = (Number(current.version) || 1) + 1;
    return json(await savePavilion(db, next));
  }
  if (path === '/api/pavilion/messages' && method === 'POST') {
    await rateLimit(request, db, env, 'pavilion-msg', 8, 10 * 60 * 1000, time);
    const body = await readJSON(request);
    const message = validatePavilionMessage(body);
    const current = await loadPavilion(db);
    current.messages = [message, ...(current.messages || [])].slice(0, 500);
    current.version = (Number(current.version) || 1) + 1;
    await savePavilion(db, current);
    return json({ message }, 201);
  }
  if (path === '/api/pavilion/upload' && method === 'POST') {
    await requirePavilionPin(request, db, env);
    const uploaded = await upload(request, env, time);
    const reqOrigin = request.headers.get('Origin');
    if (reqOrigin) {
      const hdrs = new Headers(uploaded.headers);
      hdrs.set('Access-Control-Allow-Origin', reqOrigin);
      hdrs.set('Vary', 'Origin');
      return new Response(uploaded.body, { status: uploaded.status, headers: hdrs });
    }
    return uploaded;
  }
  if (path === '/api/content' && method === 'GET') return json(publicContent(await loadContent(db)));
  if (path === '/api/auth/session' && method === 'GET') return json({ username: session.username, csrfToken: session.csrf_token });
  if (path === '/api/auth/login' && method === 'POST') {
    const rateKey = await rateLimit(request, db, env, 'login', 5, 15 * 60 * 1000, time);
    const { username, password } = await readJSON(request) || {};
    if (typeof username !== 'string' || username.length > 80 || typeof password !== 'string' || password.length > 256) throw new InputError('Username atau password salah.', 401);
    const admin = await db.prepare('SELECT * FROM admins WHERE username=?').bind(username).first();
    const valid = await checkPassword(password, admin?.salt, admin?.password_hash);
    if (!admin || !valid) throw new InputError('Username atau password salah.', 401);
    const created = await newSession(db, username, time);
    await db.prepare('DELETE FROM rate_limits WHERE key=?').bind(rateKey).run();
    return json({ username, csrfToken: created.csrfToken }, 200, { 'Set-Cookie': sessionCookie(request, created.token, sessionLifetime / 1000) });
  }
  if (path === '/api/auth/logout' && method === 'POST') {
    await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(session.token_hash).run();
    return json({ success: true }, 200, { 'Set-Cookie': sessionCookie(request, '', 0) });
  }
  if (path === '/api/messages' && method === 'GET') return json({ messages: (await messages(db, 'approved')).map(({ status, ...message }) => message) });
  if (path === '/api/messages' && method === 'POST') {
    if (!(await loadContent(db)).settings.messagesEnabled) throw new InputError('Pengiriman pesan sedang dinonaktifkan.', 403);
    await rateLimit(request, db, env, 'message', 5, 10 * 60 * 1000, time);
    const body = await readJSON(request);
    if (body?.website) throw new InputError('Pesan tidak dapat dikirim.');
    const message = validateMessage(body);
    const key = `duplicate:${await ipKey(request, db, env)}:${await sha256(`${message.recipientId}:${message.body.toLowerCase()}`)}`;
    const duplicate = await db.prepare(`INSERT INTO rate_limits(key,count,reset_at) VALUES(?,1,?)
      ON CONFLICT(key) DO UPDATE SET count=1,reset_at=excluded.reset_at WHERE rate_limits.reset_at<=? RETURNING key`).bind(key, time + 10 * 60 * 1000, time).first();
    if (!duplicate) throw new InputError('Pesan ini sudah dikirim. Tunggu moderasi admin.', 409);
    const row = await db.prepare("INSERT INTO messages(recipient_id,body,status,created_at) VALUES(?,?,'pending',?) RETURNING id").bind(message.recipientId, message.body, new Date(time).toISOString()).first();
    return json({ id: row.id, status: 'pending', message: 'Pesan terkirim dan menunggu persetujuan admin.' }, 201);
  }
  if (path === '/api/admin/account' && method === 'POST') {
    const rateKey = await rateLimit(request, db, env, 'account', 5, 15 * 60 * 1000, time);
    const { currentPassword, newUsername, newPassword } = await readJSON(request) || {};
    if (typeof currentPassword !== 'string' || currentPassword.length > 256) throw new InputError('Password saat ini tidak benar.', 401);
    validateCredentials(newUsername, newPassword);
    const current = await db.prepare('SELECT * FROM admins WHERE username=?').bind(session.username).first();
    if (!current || !await checkPassword(currentPassword, current.salt, current.password_hash)) throw new InputError('Password saat ini tidak benar.', 401);
    if (newUsername !== session.username && await db.prepare('SELECT username FROM admins WHERE username=?').bind(newUsername).first()) throw new InputError('Username tersebut sudah digunakan.', 409);
    const password = await hashPassword(newPassword);
    const token = randomHex(), csrfToken = randomHex();
    const results = await db.batch([
      db.prepare('UPDATE admins SET username=?,password_hash=?,salt=? WHERE username=? AND password_hash=? AND salt=? RETURNING username').bind(newUsername, password.hash, password.salt, session.username, current.password_hash, current.salt),
      db.prepare('DELETE FROM sessions WHERE username=? AND EXISTS(SELECT 1 FROM admins WHERE username=? AND password_hash=? AND salt=?)').bind(newUsername, newUsername, password.hash, password.salt),
      db.prepare('INSERT INTO sessions(token_hash,username,csrf_token,expires_at) SELECT ?,username,?,? FROM admins WHERE username=? AND password_hash=? AND salt=?').bind(await sha256(token), csrfToken, time + sessionLifetime, newUsername, password.hash, password.salt),
    ]);
    if (!results[0].results?.length) throw new InputError('Akun telah berubah. Masuk kembali untuk melanjutkan.', 409);
    await db.prepare('DELETE FROM rate_limits WHERE key=?').bind(rateKey).run();
    return json({ success: true, username: newUsername, csrfToken }, 200, { 'Set-Cookie': sessionCookie(request, token, sessionLifetime / 1000) });
  }
  if (path === '/api/admin/content' && method === 'GET') return json(await loadContent(db));
  if (path === '/api/admin/content' && method === 'PUT') {
    const input = await readJSON(request);
    const content = validateContent(input?.content);
    const current = await contentRow(db);
    const version = JSON.parse(current.json).version;
    if (content.version !== version) throw new InputError('Konten telah berubah di sesi lain. Muat ulang sebelum menyimpan.', 409);
    content.version = version + 1;
    const result = await db.prepare('UPDATE content SET json=? WHERE id=1 AND json=?').bind(JSON.stringify(content), current.json).run();
    if (result.meta.changes !== 1) throw new InputError('Konten telah berubah di sesi lain. Muat ulang sebelum menyimpan.', 409);
    return json(content);
  }
  if (path === '/api/admin/messages' && method === 'GET') return json({ messages: await messages(db) });
  const messageRoute = /^\/api\/admin\/messages\/([^/]+)$/.exec(path);
  if (messageRoute && ['PATCH', 'DELETE'].includes(method)) {
    const id = Number(messageRoute[1]);
    if (!Number.isSafeInteger(id) || id < 1) throw new InputError('ID pesan tidak valid.');
    let result;
    if (method === 'PATCH') {
      const input = await readJSON(request);
      if (!['approved', 'hidden', 'rejected'].includes(input?.status)) throw new InputError('Status moderasi tidak valid.');
      result = await db.prepare('UPDATE messages SET status=? WHERE id=?').bind(input.status, id).run();
    } else result = await db.prepare('DELETE FROM messages WHERE id=?').bind(id).run();
    if (!result.meta.changes) throw new InputError('Pesan tidak ditemukan.', 404);
    return json({ success: true });
  }
  if (path === '/api/admin/upload' && method === 'POST') return upload(request, env, time);
  if (path === '/api/admin/backup' && method === 'GET') return exportBackup(env, time);
  if (path === '/api/admin/restore' && method === 'POST') return restoreBackup(request, env, time);
  return json({ error: 'Endpoint tidak ditemukan.' }, 404);
}

export default {
  async fetch(request, env) {
    let response;
    try {
      const url = new URL(request.url);
      const isAPI = url.pathname === '/api' || url.pathname.startsWith('/api/');
      const isUpload = url.pathname.startsWith('/uploads/');
      if (isAPI || isUpload) {
        const runtime = { ...env, UPLOADS: env.UPLOADS ? new HybridStorage(env.UPLOADS, env.DB) : new D1Storage(env.DB), storageKind: env.UPLOADS ? 'd1-r2' : 'd1' };
        checkOrigin(request, runtime.PUBLIC_ORIGINS);
        await initialize(runtime);
        response = isAPI ? await handleAPI(request, runtime, url) : await serveUpload(request, runtime, url.pathname.slice('/uploads/'.length));
      } else response = env.ASSETS ? await env.ASSETS.fetch(request) : new Response('Halaman tidak ditemukan.', { status: 404 });
    } catch (error) {
      if (!(error instanceof InputError)) console.error('[Worker API]', error.message);
      response = json({ error: error instanceof InputError ? error.message : 'Terjadi kesalahan server. Silakan coba kembali.' }, error instanceof InputError ? error.status : /UNIQUE constraint failed: admins\.username/.test(error.message || '') ? 409 : 500);
    }
    return secureResponse(response, request);
  },
};
