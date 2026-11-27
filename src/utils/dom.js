import { UPLOAD_AUDIO, UPLOAD_IMAGE, UPLOAD_VIDEO, isISODate } from '../../server/content-model.js';

export function escapeHTML(value = '') {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);
}

export function safeImageURL(url) {
  return typeof url === 'string' && UPLOAD_IMAGE.test(url) ? url : '';
}

export function safeVideoURL(url) {
  return typeof url === 'string' && UPLOAD_VIDEO.test(url) ? url : '';
}

export function safeAudioURL(url) {
  return typeof url === 'string' && UPLOAD_AUDIO.test(url) ? url : '';
}

export function safePosition(value) {
  return typeof value === 'string' && /^\d{1,3}(\.\d+)?% \d{1,3}(\.\d+)?%$/.test(value) ? value : '50% 50%';
}

export function formatDateID(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (isISODate(raw)) {
    const [y, m, d] = raw.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
  }
  return raw;
}

export function extractYear(value) {
  const raw = String(value || '').trim();
  if (isISODate(raw)) return raw.slice(0, 4);
  const match = /\b(20\d{2})\b/.exec(raw);
  return match ? match[1] : '';
}

export function clampRatio(ratio, fallback = 4 / 3) {
  const n = Number(ratio);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(2.2, Math.max(0.65, n));
}

export function initialsOf(name = '') {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'XII';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const ICONS = Object.freeze({
  play: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="M7 5.5v13l11-6.5-11-6.5Z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="M7 5h3.5v14H7V5Zm6.5 0H17v14h-3.5V5Z" fill="currentColor"/></svg>',
  arrowRight: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="M4.5 12h14m-5-5 5.5 5-5.5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>',
  arrowLeft: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="M19.5 12h-14m5-5-5.5 5 5.5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>',
  arrowUpRight: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6.5" stroke="currentColor" stroke-width="1.5"/><path d="m16 16 4.2 4.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true"><path d="M16 4h4v4M4 18l6.5-6.5M20 4l-7.5 7.5M16 20h4v-4M4 6l16 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>',
  expand: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="M8 3.5H3.5V8m12.5-4.5h4.5V8M3.5 16v4.5H8m12.5-4.5v4.5H16" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="M11 5.5 6.5 9.5H3.5v5h3L11 18.5v-13Zm4.5 3a5 5 0 0 1 0 7m2.8-9.8a9 9 0 0 1 0 12.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="M11 5.5 6.5 9.5H3.5v5h3L11 18.5v-13Zm4.5 4 5 5m0-5-5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>',
  film: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="1.5" stroke="currentColor" stroke-width="1.5"/><path d="M7.5 4.5v15M16.5 4.5v15M3 9.5h4.5M3 14.5h4.5M16.5 9.5H21M16.5 14.5H21" stroke="currentColor" stroke-width="1.3"/></svg>',
  frame: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="1.5" stroke="currentColor" stroke-width="1.5"/><circle cx="9" cy="10" r="1.5" fill="currentColor"/><path d="m5 17 4.8-4.2 3.4 3 3.2-2.6L19.5 17" stroke="currentColor" stroke-width="1.4"/></svg>',
  mail: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="1.5" stroke="currentColor" stroke-width="1.5"/><path d="m4 7 8 6 8-6" stroke="currentColor" stroke-width="1.5"/></svg>',
  menu: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true"><path d="M4 7.5h16M4 12h16M4 16.5h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>',
  shield: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M12 3.5 5 6.5v5.3c0 4.4 3 7.6 7 8.7 4-1.1 7-4.3 7-8.7V6.5l-7-3Z" stroke="currentColor" stroke-width="1.5"/></svg>',
});

/** Opens a modal <dialog> and restores focus to the opener when closed. */
export function openManagedDialog(dialog, opener = document.activeElement) {
  if (!dialog) return;
  const previous = opener instanceof HTMLElement ? opener : null;
  const onClose = () => {
    dialog.removeEventListener('close', onClose);
    if (previous && previous.isConnected) {
      try { previous.focus({ preventScroll: true }); } catch { /* noop */ }
    }
  };
  dialog.addEventListener('close', onClose);
  if (!dialog.open) dialog.showModal();
}
