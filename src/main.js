import '@fontsource-variable/archivo/wght.css';
import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/cormorant-garamond/latin-400-italic.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './style.css';

import { normalizeContent, publicContent } from '../server/content-model.js';
import { createSeed } from '../server/seed.js';
import { AudioManager } from './AudioManager.js';
import { createLightboxController } from './components/lightbox.js';
import { mountMemoryCinema } from './components/memory-cinema.js';
import { createMemoryDetailController } from './components/memory-detail.js';
import { mountCollectionRails } from './components/rail.js';
import { selectMemories } from './data/selectors.js';
import {
  AdaptiveMotionController,
  bindInteractiveDepth,
  mountScrollChoreography,
} from './motion/adaptive-motion.js';
import { mountHeroWebGLStage } from './motion/webgl-stage.js';
import {
  ICONS,
  escapeHTML as esc,
  openManagedDialog,
  safeImageURL,
} from './utils/dom.js';
import { navigateTo, parseHash } from './utils/router.js';
import { renderAboutView, renderCollectionsView, renderVideosView } from './views/about-view.js';
import { mountArchiveController, renderArchiveView } from './views/archive-view.js';
import { renderHomeView } from './views/home-view.js';
import { mountOpeningIntro, shouldShowOpeningIntro } from './views/opening-intro.js';
import { mountPeopleController, renderPeopleView } from './views/people-view.js';

const NAV_ITEMS = [
  ['home', 'Home'],
  ['collections', 'Collections'],
  ['archive', 'Archive'],
  ['videos', 'Videos'],
  ['people', 'Our People'],
  ['about', 'About'],
];

const appRoot = document.querySelector('#app');
appRoot.innerHTML = `
  <div class="af-film-grain" aria-hidden="true"></div>
  <div id="intro-root" hidden></div>

  <div id="site-shell" class="af-shell">
    <div id="connection-banner" class="af-connection-banner" role="status" hidden>
      <span id="connection-text"></span>
      <button type="button" class="af-chip" id="retry-connection">Hubungkan ulang</button>
    </div>

    <header class="af-header">
      <div class="af-container af-header-inner">
        <a href="#home" class="af-brand" aria-label="XII After the Frame — Beranda">
          <span class="af-brand-mark" aria-hidden="true">XII</span>
          <span class="af-brand-text">
            <strong id="brand-title">AFTER THE FRAME</strong>
            <small id="brand-sub">XII IPS · LIVING ARCHIVE</small>
          </span>
        </a>

        <nav class="af-nav" id="primary-nav" aria-label="Navigasi utama">
          ${NAV_ITEMS.map(([key, label]) => `<a href="#${key}" class="af-nav-link" data-nav-link="${key}">${label}</a>`).join('')}
        </nav>

        <div class="af-header-tools">
          <button type="button" class="af-icon-btn" id="audio-toggle" aria-label="Aktifkan audio" title="Audio">
            ${ICONS.soundOff}
          </button>
          <a href="#admin" class="af-link-pill" id="admin-nav-link">Admin</a>
          <button
            type="button"
            class="af-icon-btn af-menu-toggle"
            id="mobile-menu-btn"
            aria-label="Buka menu navigasi"
            aria-expanded="false"
            aria-controls="primary-nav"
          >
            ${ICONS.menu}
          </button>
        </div>
      </div>
    </header>

    <main id="main-content" tabindex="-1"></main>

    <footer class="af-footer">
      <div class="af-container af-footer-inner">
        <div>
          <strong id="footer-brand">XII IPS — AFTER THE FRAME</strong>
          <span class="af-mono" id="footer-year"> · 2025/2026/2027</span>
        </div>
        <div class="af-footer-links">
          <a href="#archive">Archive</a>
          <a href="#videos">Memory Cinema</a>
          <a href="#people">32 Anggota</a>
          <a href="#about">Privacy & Integrity</a>
          <a href="#admin">Admin Studio</a>
        </div>
      </div>
    </footer>
  </div>

  <div id="admin-root" hidden></div>
  <dialog id="detail-dialog" class="af-dialog af-detail-dialog" aria-label="Detail dokumentasi kenangan"></dialog>
  <dialog id="lightbox-dialog" class="af-dialog af-lightbox-dialog" aria-label="Penampil foto layar penuh"></dialog>
  <dialog id="compose-dialog" class="af-dialog af-compose-dialog" aria-labelledby="compose-title">
    <div class="af-compose-shell">
      <div class="af-section-head">
        <div>
          <span class="af-kicker">ANONYMOUS MESSAGE</span>
          <h2 id="compose-title" class="af-serif">Tulis Surat Tanpa Nama</h2>
        </div>
        <button type="button" class="af-icon-btn" data-close-compose aria-label="Tutup dialog surat">${ICONS.close}</button>
      </div>
      <form id="compose-form" class="af-compose-form">
        <div class="af-field">
          <label for="compose-recipient">Penerima (32 Anggota Resmi)</label>
          <select id="compose-recipient" name="recipientId" required></select>
        </div>
        <div class="af-field">
          <label for="compose-body">Isi Pesan (3–1000 karakter, tanpa tautan/HTML)</label>
          <textarea id="compose-body" name="body" rows="5" minlength="3" maxlength="1000" placeholder="Tuliskan pesan baik yang ingin kamu simpan untuknya…" required></textarea>
          <small class="af-mono" id="compose-counter">0 / 1000</small>
        </div>
        <input class="af-honeypot" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" />
        <p class="af-muted-note">Pesan ditinjau moderator sebelum tampil. Jangan menyertakan nomor telepon, alamat, atau data pribadi sensitif.</p>
        <p id="compose-status" class="af-mono" role="status" aria-live="polite"></p>
        <div class="af-hero-actions">
          <button type="submit" class="af-btn af-btn--primary">Kirim Surat ${ICONS.arrowRight}</button>
          <button type="button" class="af-btn af-btn--ghost" data-close-compose>Batal</button>
        </div>
      </form>
    </div>
  </dialog>
  <div id="toast" class="af-toast" role="status" aria-live="polite" hidden></div>
`;

const $ = (sel) => document.querySelector(sel);
const siteShell = $('#site-shell');
const mainEl = $('#main-content');
const adminRoot = $('#admin-root');
const navEl = $('#primary-nav');
const menuBtn = $('#mobile-menu-btn');

let content = publicContent(normalizeContent(createSeed()));
let memories = [];
let messages = [];
let offline = false;
let currentView = '';
let pendingPersonFilter = 0;
let viewCleanup = () => {};
let webglStage = null;
let adminSession = null;
let introCleanup = null;
let toastTimer = 0;
let reconnecting = false;

const motion = new AdaptiveMotionController(content.settings);
const audio = new AudioManager(content.settings);
const lightbox = createLightboxController($('#lightbox-dialog'));

const detail = createMemoryDetailController({
  dialog: $('#detail-dialog'),
  motion,
  audio,
  onZoomPhoto: (memory, opener) => lightbox.openSingle(memory, opener),
  onFilterPerson: (personId) => {
    pendingPersonFilter = personId;
    navigateTo('#archive');
  },
  onCloseRoute: () => {
    if (window.location.hash.startsWith('#memory/')) {
      history.replaceState(null, '', `#${currentView || 'archive'}`);
    }
  },
});

const unbindDepth = bindInteractiveDepth(siteShell, motion);

function showToast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 4500);
}

async function apiRequest(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      ...options,
      credentials: 'same-origin',
      signal: options.signal || AbortSignal.timeout(12000),
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    });
  } catch (err) {
    throw new Error(err.name === 'TimeoutError' ? 'Server terlalu lama merespons.' : 'Koneksi ke server terputus.');
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Layanan API belum terhubung.');
  }
  const body = await response.json().catch(() => {
    throw new Error('Respons server tidak dapat dibaca.');
  });
  if (!response.ok) throw new Error(body.error || 'Permintaan gagal.');
  return body;
}

async function fetchPublicContent() {
  const raw = await apiRequest('/api/content');
  if (!raw || typeof raw.cover?.title !== 'string' || !Array.isArray(raw.students)) {
    throw new Error('Format data konten tidak valid.');
  }
  return publicContent(normalizeContent(raw));
}

async function fetchApprovedMessages() {
  try {
    const res = await apiRequest('/api/messages');
    messages = Array.isArray(res.messages) ? res.messages : [];
  } catch {
    /* keep existing messages */
  }
}

function setConnectionBanner(connected, initial = false) {
  const wasOffline = offline;
  offline = !connected;
  const banner = $('#connection-banner');
  banner.hidden = connected;
  if (!connected) {
    $('#connection-text').textContent = initial
      ? 'Mode arsip lokal: server belum terhubung, menampilkan struktur resmi XII IPS.'
      : 'Koneksi server terputus sementara.';
  } else if (wasOffline) {
    showToast('Koneksi server kembali aktif.');
  }
}

function syncBranding() {
  const expTitle = content.experience?.title || 'AFTER THE FRAME';
  const cls = content.cover?.title || 'XII IPS';
  document.title = `${cls} — ${expTitle} · ${content.experience?.subtitle || 'The Infinite Memory Experience'}`;
  $('#brand-title').textContent = expTitle;
  $('#brand-sub').textContent = `${cls} · ${content.cover?.year || '2025/2026/2027'}`;
  $('#footer-brand').textContent = `${cls} — ${expTitle}`;
  $('#footer-year').textContent = ` · ${content.cover?.year || '2025/2026/2027'}`;

  const audioBtn = $('#audio-toggle');
  audioBtn.hidden = content.settings?.audioEnabled === false;
  audioBtn.classList.toggle('is-active', audio.enabled);
  audioBtn.innerHTML = audio.enabled ? ICONS.soundOn : ICONS.soundOff;
  audioBtn.setAttribute('aria-label', audio.enabled ? 'Nonaktifkan audio' : 'Aktifkan audio');
}

function teardownCurrentView() {
  viewCleanup?.();
  viewCleanup = () => {};
  webglStage?.dispose();
  webglStage = null;
}

function closeMobileMenu() {
  navEl.classList.remove('is-open');
  menuBtn.setAttribute('aria-expanded', 'false');
}

function renderActiveView(view, param = '', { preserveScroll = false } = {}) {
  teardownCurrentView();
  currentView = view;

  document.querySelectorAll('[data-nav-link]').forEach((link) => {
    const active = link.dataset.navLink === view;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  const cleanups = [];

  if (view === 'home') {
    mainEl.innerHTML = renderHomeView({ content, memories, messages });
    const canvas = mainEl.querySelector('[data-hero-webgl]');
    if (canvas) {
      webglStage = mountHeroWebGLStage(canvas, {
        motion,
        particles: content.settings?.particles !== false,
      });
    }
    cleanups.push(mountCollectionRails(mainEl, motion));
  } else if (view === 'collections') {
    mainEl.innerHTML = renderCollectionsView({ memories });
    cleanups.push(mountCollectionRails(mainEl, motion));
  } else if (view === 'archive') {
    const initialCat = param || 'all';
    const initialPerson = pendingPersonFilter;
    pendingPersonFilter = 0;
    mainEl.innerHTML = renderArchiveView({
      content,
      memories,
      initialCategory: initialCat,
      initialPersonId: initialPerson,
    });
    cleanups.push(
      mountArchiveController(mainEl, {
        content,
        memories,
        onOpenMemory: (id, rect, opener) => detail.open(id, { sourceRect: rect, opener, updateHash: true }),
      }),
    );
  } else if (view === 'videos') {
    mainEl.innerHTML = renderVideosView({ content, memories });
    cleanups.push(mountMemoryCinema(mainEl, { content, memories }));
  } else if (view === 'people') {
    mainEl.innerHTML = renderPeopleView({ content, memories, messages });
    cleanups.push(mountPeopleController(mainEl, { content, memories }));
  } else if (view === 'about') {
    mainEl.innerHTML = renderAboutView({ content, memories, messages });
  }

  cleanups.push(mountScrollChoreography(mainEl, motion));
  viewCleanup = () => cleanups.forEach((fn) => fn?.());

  if (!preserveScroll) window.scrollTo({ top: 0, behavior: 'instant' });
}

async function handleRoute({ preserveScroll = false } = {}) {
  closeMobileMenu();
  const { view, param } = parseHash();

  if (view === 'admin') {
    detail.close();
    teardownCurrentView();
    siteShell.hidden = true;
    adminRoot.hidden = false;
    if (!adminSession) {
      const { mountAdmin } = await import('./admin.js');
      adminSession = await mountAdmin(adminRoot, {
        onExit: () => navigateTo('#home'),
        onSaved: async () => {
          await reloadPublicData(true);
        },
      });
    }
    return;
  }

  if (adminSession) {
    if (adminSession.hasUnsavedChanges && !adminSession.canLeave()) {
      history.replaceState(null, '', '#admin');
      return;
    }
    adminSession.dispose?.();
    adminSession = null;
    adminRoot.hidden = true;
    siteShell.hidden = false;
  }

  if (view === 'memory') {
    if (!currentView) renderActiveView('archive', '', { preserveScroll: true });
    const opened = detail.open(param, { updateHash: false });
    if (!opened) {
      showToast('Dokumentasi tidak ditemukan.');
      navigateTo('#archive');
    }
    return;
  }

  if (detail.isOpen) detail.close();
  renderActiveView(view, param, { preserveScroll });
}

function openComposeDialog(preselectedStudentId = 0, opener = document.activeElement) {
  if (content.settings?.messagesEnabled === false) {
    showToast('Pengiriman pesan sedang dinonaktifkan.');
    return;
  }
  const select = $('#compose-recipient');
  select.innerHTML =
    '<option value="">Pilih anggota kelas…</option>' +
    (content.students || [])
      .map(
        (s) =>
          `<option value="${s.id}" ${Number(preselectedStudentId) === Number(s.id) ? 'selected' : ''}>${String(s.id).padStart(2, '0')} · ${esc(s.name)}</option>`,
      )
      .join('');
  $('#compose-status').textContent = '';
  openManagedDialog($('#compose-dialog'), opener);
}

async function reloadPublicData(force = false) {
  if (reconnecting) return;
  reconnecting = true;
  const retryBtn = $('#retry-connection');
  if (retryBtn) retryBtn.disabled = true;
  try {
    const next = await fetchPublicContent();
    setConnectionBanner(true);
    const changed = force || next.version !== content.version;
    content = next;
    memories = selectMemories(content);
    await fetchApprovedMessages();
    motion.updateSettings(content.settings);
    audio.updateSettings(content.settings);
    detail.setData(memories, content.students);
    syncBranding();
    if (changed && adminRoot.hidden) {
      const parsed = parseHash();
      if (parsed.view !== 'memory' && parsed.view !== 'admin') {
        renderActiveView(parsed.view, parsed.param, { preserveScroll: true });
      }
    }
  } catch {
    setConnectionBanner(false);
  } finally {
    reconnecting = false;
    if (retryBtn) retryBtn.disabled = false;
  }
}

// Delegated interactions across all public views
siteShell.addEventListener('click', (event) => {
  const memBtn = event.target.closest('[data-open-memory]');
  if (memBtn) {
    const mediaBox = memBtn.querySelector('.af-card-media');
    detail.open(memBtn.dataset.openMemory, {
      sourceRect: mediaBox?.getBoundingClientRect() || null,
      opener: memBtn,
      updateHash: true,
    });
    return;
  }

  const wallBtn = event.target.closest('[data-open-wall-lightbox]');
  if (wallBtn) {
    const visuals = memories.filter((m) => safeImageURL(m.photo || m.thumb));
    lightbox.openGallery(visuals, Number(wallBtn.dataset.openWallLightbox) || 0, wallBtn);
    return;
  }

  const singleZoom = event.target.closest('[data-zoom-single]');
  if (singleZoom) {
    lightbox.openSingle(
      {
        url: singleZoom.dataset.zoomSingle,
        title: singleZoom.dataset.zoomTitle || '',
        caption: singleZoom.dataset.zoomCaption || '',
      },
      singleZoom,
    );
    return;
  }

  const composeBtn = event.target.closest('[data-open-compose]');
  if (composeBtn) {
    openComposeDialog(Number(composeBtn.dataset.openCompose) || 0, composeBtn);
    return;
  }

  const personJump = event.target.closest('[data-filter-person-jump]');
  if (personJump) {
    event.preventDefault();
    pendingPersonFilter = Number(personJump.dataset.filterPersonJump) || 0;
    navigateTo('#archive');
    return;
  }

  if (event.target.closest('[data-scroll-top]')) {
    window.scrollTo({ top: 0, behavior: motion.tier === 'reduced' ? 'auto' : 'smooth' });
  }
});

menuBtn.addEventListener('click', () => {
  const open = navEl.classList.toggle('is-open');
  menuBtn.setAttribute('aria-expanded', String(open));
});

navEl.addEventListener('click', (e) => {
  if (e.target.closest('[data-nav-link]')) closeMobileMenu();
});

$('#audio-toggle').addEventListener('click', async () => {
  const active = await audio.toggle();
  syncBranding();
  showToast(
    active
      ? content.settings?.audioUrl
        ? 'Musik latar diaktifkan.'
        : 'Efek suara proyektor aktif.'
      : 'Audio dinonaktifkan.',
  );
});

$('#retry-connection').addEventListener('click', () => reloadPublicData(true));
window.addEventListener('online', () => reloadPublicData(true));
window.addEventListener('hashchange', () => handleRoute());

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && navEl.classList.contains('is-open')) {
    closeMobileMenu();
    menuBtn.focus();
  }
});

// Compose Letter Form
$('#compose-dialog').addEventListener('click', (e) => {
  if (e.target === $('#compose-dialog') || e.target.closest('[data-close-compose]')) {
    $('#compose-dialog').close();
  }
});

$('#compose-body').addEventListener('input', (e) => {
  $('#compose-counter').textContent = `${e.target.value.length} / 1000`;
});

$('#compose-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const submitBtn = e.target.querySelector('button[type="submit"]');
  const statusEl = $('#compose-status');
  submitBtn.disabled = true;
  statusEl.textContent = 'Mengirim pesan…';
  try {
    await apiRequest('/api/messages', {
      method: 'POST',
      body: JSON.stringify({
        recipientId: Number($('#compose-recipient').value),
        body: $('#compose-body').value,
        website: e.target.elements.website.value,
      }),
    });
    statusEl.textContent = 'Surat tersimpan dan menunggu persetujuan moderator.';
    e.target.reset();
    $('#compose-counter').textContent = '0 / 1000';
    showToast('Surat berhasil dikirim untuk moderasi.');
  } catch (err) {
    statusEl.textContent = err.message;
  } finally {
    submitBtn.disabled = false;
  }
});

motion.onChange(() => {
  if (adminRoot.hidden && currentView) {
    renderActiveView(currentView, '', { preserveScroll: true });
  }
});

async function bootstrap() {
  const startedAt = performance.now();
  const initialRoute = parseHash();

  try {
    content = await fetchPublicContent();
    setConnectionBanner(true, true);
  } catch {
    content = publicContent(normalizeContent(createSeed()));
    setConnectionBanner(false, true);
  }

  memories = selectMemories(content);
  motion.updateSettings(content.settings);
  audio.updateSettings(content.settings);
  detail.setData(memories, content.students);
  syncBranding();

  await fetchApprovedMessages();

  if (shouldShowOpeningIntro(content, motion, initialRoute)) {
    introCleanup = mountOpeningIntro($('#intro-root'), {
      content,
      onComplete: () => { introCleanup = null; },
    });
  }

  await handleRoute();

  const startupMs = Math.round(performance.now() - startedAt);
  window.__AFTERFRAME__ = {
    get view() { return parseHash().view; },
    get content() { return content; },
    get memories() { return memories; },
    get motionTier() { return motion.tier; },
    navigate: navigateTo,
    openMemory: (id) => detail.open(id, { updateHash: true }),
    metrics: () => ({
      startupMs,
      motionTier: motion.tier,
      memoriesCount: memories.length,
      studentsCount: content.students?.length || 0,
      webgl: document.querySelector('[data-hero-stage]')?.getAttribute('data-webgl') || 'inactive',
    }),
  };
  document.documentElement.dataset.ready = 'true';
}

bootstrap().catch((err) => {
  document.documentElement.dataset.ready = 'true';
  showToast(err.message);
});

window.addEventListener('pagehide', (e) => {
  if (e.persisted) return;
  introCleanup?.();
  teardownCurrentView();
  unbindDepth();
  motion.dispose();
  audio.dispose();
  adminSession?.dispose?.();
});
