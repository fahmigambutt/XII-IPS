import { OFFICIAL_STUDENT_NAMES, createDefaultClassData } from '../data/classData.js';
import { dataUrlToBlob } from './imageCompressor.js';

const STORAGE_KEY = 'xii_e_ips_crimson_pavilion_v2';
const PIN_SESSION_KEY = 'xii_e_ips_admin_pin_session';
const PIN_LOCAL_KEY = 'xii_e_ips_custom_admin_pin';
const DIRECT_WORKER_ORIGIN = 'https://xii-ips.fahmigambutt.workers.dev';

function apiBase() {
  const raw = import.meta.env?.VITE_API_BASE_URL || '';
  return String(raw).replace(/\/$/, '');
}

function resolveUploadEndpoint(byteLength = 0) {
  const base = apiBase();
  if (base) return `${base}/api/pavilion/upload`;
  if (
    byteLength > 3.5 * 1024 * 1024 &&
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    !window.location.hostname.endsWith('.workers.dev')
  ) {
    return `${DIRECT_WORKER_ORIGIN}/api/pavilion/upload`;
  }
  return '/api/pavilion/upload';
}

export function getDefaultAdminPin() {
  return import.meta.env?.VITE_ADMIN_PIN || 'adminxiiips';
}

export function getStoredAdminPin() {
  try {
    return sessionStorage.getItem(PIN_SESSION_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredAdminPin(pin) {
  try {
    if (pin) sessionStorage.setItem(PIN_SESSION_KEY, pin);
    else sessionStorage.removeItem(PIN_SESSION_KEY);
  } catch {
    /* ignore private mode restrictions */
  }
}

/** Ensures all 32 official students and required sections exist cleanly. */
export function normalizePavilionData(raw) {
  const seed = createDefaultClassData();
  if (!raw || typeof raw !== 'object') return seed;

  const incomingStudents = Array.isArray(raw.students) ? raw.students : [];
  const students = OFFICIAL_STUDENT_NAMES.map((officialName, idx) => {
    const found = incomingStudents.find((s) => Number(s?.id) === idx + 1) || incomingStudents[idx] || {};
    return {
      id: idx + 1,
      number: String(idx + 1).padStart(2, '0'),
      name: String(found.name || officialName).trim() || officialName,
      nickname: String(found.nickname || '').trim(),
      photo: String(found.photo || ''),
      hobby: String(found.hobby || '').trim(),
      quote: String(found.quote || '').trim(),
      instagram: String(found.instagram || '').trim().replace(/^@+/, ''),
    };
  });

  const memories = Array.isArray(raw.memories)
    ? raw.memories.map((m, idx) => ({
        id: String(m?.id || `mem-${idx + 1}`),
        code: String(m?.code || `FRAME ${String(idx + 1).padStart(2, '0')} // ${m?.date || '2026'}`),
        title: String(m?.title || `Kenangan #${idx + 1}`),
        date: String(m?.date || ''),
        description: String(m?.description || ''),
        photo: String(m?.photo || ''),
      }))
    : seed.memories;

  const messages = Array.isArray(raw.messages)
    ? raw.messages
        .filter((msg) => msg && typeof msg.body === 'string' && msg.body.trim())
        .map((msg, idx) => ({
          id: String(msg.id || `msg-${idx + 1}`),
          recipient: String(msg.recipient || 'Untuk Semua'),
          body: String(msg.body).trim().slice(0, 350),
          theme: ['Crimson', 'Gold', 'Obsidian'].includes(msg.theme) ? msg.theme : 'Crimson',
          createdAt: msg.createdAt || new Date().toISOString(),
          hidden: Boolean(msg.hidden),
        }))
    : seed.messages;

  const rawAudio = typeof raw.meta?.audioUrl === 'string' ? raw.meta.audioUrl.trim() : '';

  return {
    version: Number(raw.version) || 1,
    meta: {
      ...seed.meta,
      ...(raw.meta || {}),
      audioUrl: rawAudio || seed.meta.audioUrl,
    },
    teacher: {
      ...seed.teacher,
      ...(raw.teacher || {}),
    },
    students,
    memories,
    messages,
    closing: {
      ...seed.closing,
      ...(raw.closing || {}),
      epilogueLines:
        Array.isArray(raw.closing?.epilogueLines) && raw.closing.epilogueLines.length
          ? raw.closing.epilogueLines.map(String)
          : seed.closing.epilogueLines,
    },
  };
}

export function readLocalSnapshot() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return createDefaultClassData();
    return normalizePavilionData(JSON.parse(saved));
  } catch {
    return createDefaultClassData();
  }
}

export function writeLocalSnapshot(data) {
  const normalized = normalizePavilionData(data);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    /* quota or private mode */
  }
  return normalized;
}

/**
 * Loads Pavilion data from backend API (`/api/pavilion`) if reachable,
 * falling back seamlessly to `localStorage` + `classData.js` seed.
 */
export async function loadPavilionData({ includeHidden = false } = {}) {
  const pin = getStoredAdminPin();
  try {
    const res = await fetch(`${apiBase()}/api/pavilion${includeHidden ? '?admin=1' : ''}`, {
      credentials: 'same-origin',
      signal: AbortSignal.timeout(8000),
      headers: {
        Accept: 'application/json',
        ...(includeHidden && pin ? { 'x-admin-pin': pin } : {}),
      },
    });
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      const payload = await res.json();
      const normalized = normalizePavilionData(payload);
      if (!includeHidden) writeLocalSnapshot(normalized);
      return { data: normalized, mode: 'cloud' };
    }
  } catch {
    /* offline or standalone Vite dev mode */
  }
  const local = readLocalSnapshot();
  return {
    data: includeHidden
      ? local
      : { ...local, messages: local.messages.filter((m) => !m.hidden) },
    mode: 'local',
  };
}

/** Verifies PIN against backend if available, else local PIN fallback. */
export async function verifyAdminPin(pinInput) {
  const pin = String(pinInput || '').trim();
  if (!pin) return { ok: false, error: 'Masukkan PIN/Password admin.' };

  try {
    const res = await fetch(`${apiBase()}/api/pavilion/verify-pin`, {
      method: 'POST',
      credentials: 'same-origin',
      signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ pin }),
    });
    if (res.headers.get('content-type')?.includes('application/json')) {
      const body = await res.json();
      if (res.ok && body.ok) {
        setStoredAdminPin(pin);
        return { ok: true, mode: 'cloud' };
      }
      if (res.status === 401 || res.status === 403) {
        return { ok: false, error: body.error || 'PIN/Password salah.' };
      }
    }
  } catch {
    /* fallback to local PIN check */
  }

  let expected = getDefaultAdminPin();
  try {
    expected = localStorage.getItem(PIN_LOCAL_KEY) || expected;
  } catch {
    /* noop */
  }
  if (pin === expected) {
    setStoredAdminPin(pin);
    return { ok: true, mode: 'local' };
  }
  return { ok: false, error: 'PIN/Password tidak sesuai.' };
}

/**
 * Uploads a compressed WebP/JPEG DataURL or Audio File to `/api/pavilion/upload`
 * (using direct Worker origin for files > 3.5 MB to bypass proxy size limits),
 * returning a permanent `/uploads/<uuid>.<ext>` URL.
 */
export async function uploadMediaAsset(source) {
  const pin = getStoredAdminPin();
  const form = new FormData();
  let byteSize = 0;

  if (typeof source === 'string' && source.startsWith('data:image/')) {
    const blob = dataUrlToBlob(source);
    byteSize = blob.size;
    const ext = blob.type === 'image/jpeg' ? 'jpg' : 'webp';
    form.append('file', new File([blob], `upload.${ext}`, { type: blob.type || 'image/webp' }));
  } else if (source instanceof File) {
    byteSize = source.size;
    form.append('file', source);
  } else {
    return String(source || '');
  }

  const endpoint = resolveUploadEndpoint(byteSize);
  const isCrossOrigin = endpoint.startsWith('https://');

  let res;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      credentials: isCrossOrigin ? 'omit' : 'same-origin',
      signal: AbortSignal.timeout(45000),
      headers: pin ? { 'x-admin-pin': pin } : {},
      body: form,
    });
  } catch {
    res = null;
  }

  if (res) {
    const isJson = res.headers.get('content-type')?.includes('application/json');
    if (res.ok && isJson) {
      const data = await res.json();
      if (data.url) return data.url;
    }
    if (res.status !== 404) {
      let errMsg = `Gagal mengunggah berkas ke server (HTTP ${res.status}).`;
      if (isJson) {
        const errBody = await res.json().catch(() => ({}));
        if (errBody?.error) errMsg = errBody.error;
      }
      throw new Error(errMsg);
    }
  }

  // Offline / standalone local dev fallback only
  if (source instanceof File) {
    if (source.size > 1.5 * 1024 * 1024) {
      throw new Error('Tidak dapat terhubung ke server penyimpanan untuk mengunggah berkas audio besar.');
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Gagal membaca berkas audio.'));
      reader.readAsDataURL(source);
    });
  }
  return String(source || '');
}

/** Saves complete Pavilion state to both localStorage and backend API if online. */
export async function savePavilionData(nextData) {
  const normalized = writeLocalSnapshot(nextData);
  const pin = getStoredAdminPin();
  let res;
  try {
    res = await fetch(`${apiBase()}/api/pavilion`, {
      method: 'PUT',
      credentials: 'same-origin',
      signal: AbortSignal.timeout(20000),
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(pin ? { 'x-admin-pin': pin } : {}),
      },
      body: JSON.stringify({ data: normalized }),
    });
  } catch {
    res = null;
  }

  if (res) {
    const isJson = res.headers.get('content-type')?.includes('application/json');
    if (res.ok && isJson) {
      const saved = normalizePavilionData(await res.json());
      writeLocalSnapshot(saved);
      return { data: saved, mode: 'cloud' };
    }
    if (res.status !== 404) {
      let errMsg = `Gagal menyimpan ke server (HTTP ${res.status}).`;
      if (isJson) {
        const errBody = await res.json().catch(() => ({}));
        if (errBody?.error) errMsg = errBody.error;
      }
      throw new Error(errMsg);
    }
  }

  return { data: normalized, mode: 'local' };
}

/** Submits a new anonymous message and returns the created card object immediately. */
export async function submitAnonymousMessage({ recipient, body, theme }) {
  const cleanBody = String(body || '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 350);
  if (cleanBody.length < 3) {
    throw new Error('Pesan minimal 3 karakter.');
  }
  const cleanRecipient = String(recipient || 'Untuk Semua').trim() || 'Untuk Semua';
  const cleanTheme = ['Crimson', 'Gold', 'Obsidian'].includes(theme) ? theme : 'Crimson';

  const optimistic = {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    recipient: cleanRecipient,
    body: cleanBody,
    theme: cleanTheme,
    createdAt: new Date().toISOString(),
    hidden: false,
  };

  try {
    const res = await fetch(`${apiBase()}/api/pavilion/messages`, {
      method: 'POST',
      credentials: 'same-origin',
      signal: AbortSignal.timeout(10000),
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ recipient: cleanRecipient, body: cleanBody, theme: cleanTheme }),
    });
    if (res.headers.get('content-type')?.includes('application/json')) {
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Pesan ditolak.');
      if (payload.message) {
        const snapshot = readLocalSnapshot();
        snapshot.messages = [payload.message, ...snapshot.messages.filter((m) => m.id !== payload.message.id)];
        writeLocalSnapshot(snapshot);
        return payload.message;
      }
    }
  } catch (err) {
    if (err.message && /tautan|kata|ditolak|Terlalu banyak/i.test(err.message)) throw err;
    /* offline fallback below */
  }

  const snapshot = readLocalSnapshot();
  snapshot.messages = [optimistic, ...snapshot.messages];
  writeLocalSnapshot(snapshot);
  return optimistic;
}

export async function updateAdminPin(currentPin, newPin) {
  const cleaned = String(newPin || '').trim();
  if (cleaned.length < 4 || cleaned.length > 64) {
    throw new Error('PIN/Password baru harus 4–64 karakter.');
  }
  try {
    const res = await fetch(`${apiBase()}/api/pavilion/change-pin`, {
      method: 'POST',
      credentials: 'same-origin',
      signal: AbortSignal.timeout(8000),
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'x-admin-pin': currentPin,
      },
      body: JSON.stringify({ currentPin, newPin: cleaned }),
    });
    if (res.headers.get('content-type')?.includes('application/json')) {
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Gagal mengganti PIN.');
      setStoredAdminPin(cleaned);
      try { localStorage.setItem(PIN_LOCAL_KEY, cleaned); } catch { /* noop */ }
      return { ok: true, mode: 'cloud' };
    }
  } catch (err) {
    if (err.message && /salah|Gagal/i.test(err.message)) throw err;
  }
  try { localStorage.setItem(PIN_LOCAL_KEY, cleaned); } catch { /* noop */ }
  setStoredAdminPin(cleaned);
  return { ok: true, mode: 'local' };
}
