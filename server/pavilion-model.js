import { OFFICIAL_STUDENT_NAMES, createDefaultClassData } from '../src/data/classData.js';
import { InputError } from './validation.js';

export const DEFAULT_PAVILION_PIN = 'adminxiiips';

const cleanText = (val, max = 1000) =>
  String(val ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .trim()
    .slice(0, max);

const safeMedia = (val, maxLen = 450_000) => {
  const s = String(val ?? '').trim();
  if (!s) return '';
  if (s === 'none') return 'none';
  if (s.length > maxLen) throw new InputError('Ukuran media terlalu besar. Gunakan kompresi gambar panel admin.');
  if (/^\/audio\/[a-z0-9._-]+\.(mp3|m4a|wav|ogg)$/i.test(s)) return s;
  if (/^\/uploads\/[a-f0-9-]{36}\.(webp|mp3|m4a|wav|ogg|mp4|webm)$/i.test(s)) return s;
  if (/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(s)) return s;
  if (/^data:audio\/(mpeg|mp3|mp4|x-m4a|aac|ogg|wav);base64,[A-Za-z0-9+/=]+$/.test(s)) return s;
  if (/^https:\/\/[^\s"'<>]+$/i.test(s)) return s.slice(0, 500);
  throw new InputError('URL atau format media tidak valid.');
};

export function sanitizePavilionState(input, { bumpVersion = false } = {}) {
  const seed = createDefaultClassData();
  if (!input || typeof input !== 'object') return seed;

  const rawStudents = Array.isArray(input.students) ? input.students : [];
  const students = OFFICIAL_STUDENT_NAMES.map((officialName, idx) => {
    const item = rawStudents.find((s) => Number(s?.id) === idx + 1) || rawStudents[idx] || {};
    return {
      id: idx + 1,
      number: String(idx + 1).padStart(2, '0'),
      name: cleanText(item.name || officialName, 120) || officialName,
      nickname: cleanText(item.nickname, 80),
      photo: safeMedia(item.photo),
      hobby: cleanText(item.hobby, 160),
      quote: cleanText(item.quote, 320),
      instagram: cleanText(item.instagram, 80).replace(/^@+/, ''),
    };
  });

  const memories = (Array.isArray(input.memories) ? input.memories : seed.memories)
    .slice(0, 120)
    .map((m, idx) => ({
      id: cleanText(m?.id || `mem-${idx + 1}`, 80) || `mem-${idx + 1}`,
      code: cleanText(m?.code || `FRAME ${String(idx + 1).padStart(2, '0')} // ${cleanText(m?.date, 20) || '2026'}`, 60),
      title: cleanText(m?.title || `Momen #${idx + 1}`, 140),
      date: cleanText(m?.date, 40),
      description: cleanText(m?.description, 800),
      photo: safeMedia(m?.photo),
    }));

  const messages = (Array.isArray(input.messages) ? input.messages : seed.messages)
    .slice(0, 500)
    .filter((msg) => msg && cleanText(msg.body, 350).length >= 1)
    .map((msg, idx) => ({
      id: cleanText(msg.id || `msg-${idx + 1}`, 80),
      recipient: cleanText(msg.recipient || 'Untuk Semua', 120) || 'Untuk Semua',
      body: cleanText(msg.body, 350),
      theme: ['Crimson', 'Gold', 'Obsidian'].includes(msg.theme) ? msg.theme : 'Crimson',
      createdAt: Number.isFinite(Date.parse(msg.createdAt)) ? msg.createdAt : new Date().toISOString(),
      hidden: Boolean(msg.hidden),
    }));

  const rawLines = Array.isArray(input.closing?.epilogueLines)
    ? input.closing.epilogueLines.map((line) => cleanText(line, 240)).filter(Boolean)
    : seed.closing.epilogueLines;

  const baseVersion = Number(input.version) || 1;
  return {
    version: bumpVersion ? baseVersion + 1 : baseVersion,
    meta: {
      className: cleanText(input.meta?.className || seed.meta.className, 60) || 'XII E IPS',
      pavilionTitle: cleanText(input.meta?.pavilionTitle || seed.meta.pavilionTitle, 80) || 'THE CRIMSON PAVILION',
      cohortYear: cleanText(input.meta?.cohortYear || seed.meta.cohortYear, 60) || 'CLASS OF 2027',
      audioUrl: safeMedia(input.meta?.audioUrl, 2_000_000) || seed.meta.audioUrl,
    },
    teacher: {
      name: cleanText(input.teacher?.name || seed.teacher.name, 120) || seed.teacher.name,
      role: cleanText(input.teacher?.role || seed.teacher.role, 120) || seed.teacher.role,
      photo: safeMedia(input.teacher?.photo),
      quote: cleanText(input.teacher?.quote ?? seed.teacher.quote, 400),
      message: cleanText(input.teacher?.message ?? seed.teacher.message, 3000),
    },
    students,
    memories,
    messages,
    closing: {
      epilogueLines: rawLines.length ? rawLines.slice(0, 12) : seed.closing.epilogueLines,
      credits: cleanText(input.closing?.credits || seed.closing.credits, 160),
      closingQuote: cleanText(input.closing?.closingQuote || seed.closing.closingQuote, 200),
    },
  };
}

export function validatePavilionMessage(input) {
  if (!input || typeof input !== 'object') throw new InputError('Pesan tidak valid.');
  const body = cleanText(input.body, 350);
  if (body.length < 3) throw new InputError('Pesan minimal 3 karakter.');
  if (/[<>]/.test(body)) throw new InputError('Pesan tidak boleh mengandung tag HTML.');
  if (/https?:\/\/|www\.|\b(?:fuck|kontol|memek|ngentot|bangsat)\b/i.test(body)) {
    throw new InputError('Pesan mengandung tautan atau kata yang tidak diperbolehkan.');
  }
  const recipient = cleanText(input.recipient || 'Untuk Semua', 120) || 'Untuk Semua';
  const theme = ['Crimson', 'Gold', 'Obsidian'].includes(input.theme) ? input.theme : 'Crimson';
  return {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    recipient,
    body,
    theme,
    createdAt: new Date().toISOString(),
    hidden: false,
  };
}

export function publicPavilionView(state) {
  return {
    ...state,
    messages: (state.messages || []).filter((m) => !m.hidden),
  };
}
