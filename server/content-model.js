/**
 * Shared content model for XII — After the Frame.
 * Pure functions only: imported by Express, Cloudflare Workers, and the browser.
 */

export const CATEGORIES = Object.freeze([
  { id: 'everyday', label: 'Everyday Moments', short: 'Everyday', note: 'Potongan hari biasa di kelas.' },
  { id: 'activities', label: 'Class Activities', short: 'Activities', note: 'Kegiatan yang kita jalani bersama.' },
  { id: 'unforgettable', label: 'Unforgettable Days', short: 'Unforgettable', note: 'Hari-hari yang paling sering diceritakan ulang.' },
  { id: 'random', label: 'Random Moments', short: 'Random', note: 'Yang spontan, tidak direncanakan, dan apa adanya.' },
  { id: 'journey', label: 'Our Journey', short: 'Journey', note: 'Perjalanan kelas dari waktu ke waktu.' },
  { id: 'final', label: 'Final Chapter', short: 'Final', note: 'Bab terakhir sebelum kita berpencar.' },
]);

export const CATEGORY_IDS = CATEGORIES.map((category) => category.id);
export const DEFAULT_CATEGORY = 'everyday';

export const EXPERIENCE_DEFAULTS = Object.freeze({
  title: 'AFTER THE FRAME',
  subtitle: 'The Infinite Memory Experience',
  tagline: 'A LIVING ARCHIVE OF EVERYTHING WE SHARED',
  about: 'Arsip digital kelas XII IPS. Setiap foto dan video di sini berasal dari dokumentasi asli kelas dan ditambahkan melalui ruang pengelola.',
  finalTitle: 'Frame terakhir, bukan cerita terakhir.',
  credits: 'Dikurasi untuk dan oleh XII IPS.',
  introEnabled: true,
});

export const SETTINGS_DEFAULTS = Object.freeze({
  audioEnabled: true,
  volume: 0.2,
  audioUrl: '',
  quality: 'balanced',
  particles: true,
  messagesEnabled: true,
  slideSeconds: 5,
});

export const UPLOAD_IMAGE = /^\/uploads\/[a-f0-9-]{36}\.webp$/;
export const UPLOAD_VIDEO = /^\/uploads\/[a-f0-9-]{36}\.(mp4|webm)$/;
export const UPLOAD_AUDIO = /^\/uploads\/[a-f0-9-]{36}\.(mp3|wav|ogg)$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isISODate(value) {
  const match = ISO_DATE.exec(String(value || ''));
  if (!match) return false;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.getUTCFullYear() === Number(match[1]) && date.getUTCMonth() === Number(match[2]) - 1 && date.getUTCDate() === Number(match[3]);
}

export function categoryOf(id) {
  return CATEGORIES.find((category) => category.id === id) || CATEGORIES[0];
}

const safePosition = (value) => (typeof value === 'string' && /^\d{1,3}(\.\d+)?% \d{1,3}(\.\d+)?%$/.test(value) ? value : '50% 50%');
const safeRatio = (value) => {
  const ratio = Number(value);
  return Number.isFinite(ratio) && ratio >= 0.2 && ratio <= 5 ? Math.round(ratio * 1000) / 1000 : null;
};

/** Fill defaults for legacy (v1 yearbook) memories without altering stored meaning. */
export function normalizeMemory(memory = {}) {
  const video = UPLOAD_VIDEO.test(memory.video || '') ? memory.video : '';
  const people = Array.isArray(memory.people)
    ? [...new Set(memory.people.map(Number).filter((id) => Number.isInteger(id) && id >= 1 && id <= 32))]
    : [];
  return {
    id: String(memory.id || ''),
    title: String(memory.title || memory.caption || ''),
    description: String(memory.description || ''),
    caption: String(memory.caption || ''),
    category: CATEGORY_IDS.includes(memory.category) ? memory.category : DEFAULT_CATEGORY,
    type: video ? 'video' : 'photo',
    photo: UPLOAD_IMAGE.test(memory.photo || '') ? memory.photo : '',
    thumb: UPLOAD_IMAGE.test(memory.thumb || '') ? memory.thumb : '',
    video,
    date: String(memory.date || ''),
    alt: String(memory.alt || ''),
    position: safePosition(memory.position),
    ratio: safeRatio(memory.ratio),
    order: Number.isFinite(Number(memory.order)) ? Number(memory.order) : 0,
    featured: memory.featured === true,
    published: memory.published !== false,
    people,
    ...([4, 5, 6].includes(memory.page) ? { page: memory.page } : {}),
  };
}

const isLegacyBlankStub = (memory) =>
  /^memory-[1-9]$/.test(String(memory?.id || '')) &&
  !memory?.photo &&
  !memory?.video &&
  !memory?.thumb &&
  !String(memory?.title || '').trim() &&
  !String(memory?.caption || '').trim() &&
  !String(memory?.description || '').trim() &&
  !String(memory?.date || '').trim();

export function hasAuthenticMemoryContent(memory) {
  return Boolean(
    memory &&
      (memory.photo ||
        memory.video ||
        memory.thumb ||
        String(memory.title || '').trim() ||
        String(memory.caption || '').trim() ||
        String(memory.description || '').trim()),
  );
}

export function normalizeContent(content = {}) {
  const rawMemories = Array.isArray(content.memories) ? content.memories : [];
  return {
    ...content,
    experience: { ...EXPERIENCE_DEFAULTS, ...(content.experience || {}) },
    settings: { ...SETTINGS_DEFAULTS, ...(content.settings || {}) },
    memories: rawMemories.filter((m) => !isLegacyBlankStub(m)).map(normalizeMemory),
    pages: Array.isArray(content.pages) ? content.pages : [],
  };
}

/** Visitors only receive memories an admin has published and populated with real content. */
export function publicContent(content) {
  return {
    ...content,
    memories: (content.memories || []).filter((memory) => memory?.published !== false && hasAuthenticMemoryContent(memory)),
  };
}
