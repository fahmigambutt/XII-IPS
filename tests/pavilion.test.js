import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { createApp } from '../server/app.js';
import { OFFICIAL_STUDENT_NAMES, createDefaultClassData, getMonogram } from '../src/data/classData.js';
import { DEFAULT_PAVILION_PIN, sanitizePavilionState, validatePavilionMessage } from '../server/pavilion-model.js';

test('Crimson Pavilion data model preserves Wali Kelas and all 32 official students', () => {
  const seed = createDefaultClassData();
  assert.equal(seed.meta.className, 'XII E IPS');
  assert.equal(seed.teacher.name, 'Perdini Adma Sari, S.Pd.');
  assert.equal(seed.teacher.role, 'Wali Kelas XII E IPS');
  assert.equal(seed.students.length, 32);
  assert.equal(seed.students[0].name, 'AHMAD KUSYAIRI');
  assert.equal(seed.students[31].name, 'ZASKIA');
  assert.deepEqual(seed.students.map((s) => s.name), OFFICIAL_STUDENT_NAMES);
  assert.equal(getMonogram('Perdini Adma Sari, S.Pd.'), 'PS');
  assert.equal(getMonogram('ZASKIA'), 'ZA');

  const sanitized = sanitizePavilionState({ students: [{ id: 1, quote: 'Semangat terus!' }] });
  assert.equal(sanitized.students.length, 32);
  assert.equal(sanitized.students[0].quote, 'Semangat terus!');
  assert.equal(sanitized.students[31].name, 'ZASKIA');

  const msg = validatePavilionMessage({
    recipient: 'ZASKIA',
    body: 'Semoga sukses selalu ke depannya!',
    theme: 'Gold',
  });
  assert.equal(msg.recipient, 'ZASKIA');
  assert.equal(msg.theme, 'Gold');
  assert.equal(msg.hidden, false);
});

test('API /api/pavilion: PIN auth, state persistence, WebP upload, and message moderation', async (t) => {
  const dataDir = await mkdtemp(join(tmpdir(), 'crimson-pavilion-api-'));
  const app = createApp({ dataDir });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    app.locals.close();
    await rm(dataDir, { recursive: true, force: true });
  });

  // 1. Public GET /api/pavilion returns default seed
  const initialRes = await fetch(`${base}/api/pavilion`);
  assert.equal(initialRes.status, 200);
  const initial = await initialRes.json();
  assert.equal(initial.students.length, 32);
  assert.equal(initial.teacher.name, 'Perdini Adma Sari, S.Pd.');

  // 2. Verify PIN rejects wrong PIN and accepts default PIN
  const badPin = await fetch(`${base}/api/pavilion/verify-pin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin: 'wrong-pin' }),
  });
  assert.equal(badPin.status, 401);

  const okPin = await fetch(`${base}/api/pavilion/verify-pin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin: DEFAULT_PAVILION_PIN }),
  });
  assert.equal(okPin.status, 200);
  assert.deepEqual(await okPin.json(), { ok: true });

  // 3. Upload WebP asset AND ftypdash M4A-named-as-MP3 song via /api/pavilion/upload
  const png = await sharp({ create: { width: 240, height: 320, channels: 3, background: '#5C0711' } }).png().toBuffer();
  const form = new FormData();
  form.set('file', new Blob([png], { type: 'image/png' }), 'student.png');
  const uploadRes = await fetch(`${base}/api/pavilion/upload`, {
    method: 'POST',
    headers: { 'x-admin-pin': DEFAULT_PAVILION_PIN },
    body: form,
  });
  assert.equal(uploadRes.status, 201);
  const uploaded = await uploadRes.json();
  assert.match(uploaded.url, /^\/uploads\/[a-f0-9-]{36}\.webp$/);

  const dashAudio = Buffer.alloc(64);
  dashAudio.writeUInt32BE(24, 0);
  dashAudio.write('ftypdash', 4, 'ascii');
  const audioForm = new FormData();
  audioForm.set('file', new Blob([dashAudio], { type: 'audio/mpeg' }), 'tujuh-belas.mp3');
  const audioUploadRes = await fetch(`${base}/api/pavilion/upload`, {
    method: 'POST',
    headers: { 'x-admin-pin': DEFAULT_PAVILION_PIN },
    body: audioForm,
  });
  assert.equal(audioUploadRes.status, 201);
  const uploadedAudio = await audioUploadRes.json();
  assert.match(uploadedAudio.url, /^\/uploads\/[a-f0-9-]{36}\.m4a$/);
  assert.equal(uploadedAudio.mime, 'audio/mp4');

  // 4. Public POST /api/pavilion/messages creates new 3D constellation message
  const msgRes = await fetch(`${base}/api/pavilion/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recipient: 'MUHAMMAD FAHMI',
      body: 'Terima kasih sudah membangun web 3D kelas kita!',
      theme: 'Crimson',
    }),
  });
  assert.equal(msgRes.status, 201);
  const { message: createdMsg } = await msgRes.json();
  assert.equal(createdMsg.recipient, 'MUHAMMAD FAHMI');

  // 5. Admin hides a message & updates student photo via PUT /api/pavilion
  const adminView = await (
    await fetch(`${base}/api/pavilion?admin=1`, {
      headers: { 'x-admin-pin': DEFAULT_PAVILION_PIN },
    })
  ).json();
  adminView.students[21].photo = uploaded.url;
  adminView.messages = adminView.messages.map((m) =>
    m.id === createdMsg.id ? { ...m, hidden: true } : m,
  );

  const saveRes = await fetch(`${base}/api/pavilion`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-pin': DEFAULT_PAVILION_PIN,
    },
    body: JSON.stringify({ data: adminView }),
  });
  assert.equal(saveRes.status, 200);

  // Public view hides hidden messages while keeping student photo
  const publicAfter = await (await fetch(`${base}/api/pavilion`)).json();
  assert.equal(publicAfter.students[21].photo, uploaded.url);
  assert.equal(
    publicAfter.messages.some((m) => m.id === createdMsg.id),
    false,
  );

  // Admin view still sees hidden message
  const adminAfter = await (
    await fetch(`${base}/api/pavilion?admin=1`, {
      headers: { 'x-admin-pin': DEFAULT_PAVILION_PIN },
    })
  ).json();
  assert.equal(
    adminAfter.messages.some((m) => m.id === createdMsg.id && m.hidden === true),
    true,
  );
});
