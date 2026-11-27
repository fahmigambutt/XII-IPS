import { animateSharedElement } from '../motion/adaptive-motion.js';
import { selectRelatedMemories } from '../data/selectors.js';
import {
  ICONS,
  escapeHTML as esc,
  formatDateID,
  openManagedDialog,
  safeImageURL,
  safePosition,
  safeVideoURL,
} from '../utils/dom.js';
import { renderPosterCard } from './poster-card.js';

export function createMemoryDetailController({ dialog, motion, audio, onZoomPhoto, onFilterPerson, onCloseRoute }) {
  let currentId = '';
  let allMemories = [];
  let students = [];

  const stopEmbeddedVideo = () => {
    const video = dialog.querySelector('video');
    if (video) {
      video.pause();
      audio?.pauseForVideo(false);
    }
  };

  dialog.addEventListener('close', () => {
    stopEmbeddedVideo();
    const closedId = currentId;
    currentId = '';
    onCloseRoute?.(closedId);
  });

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      dialog.close();
      return;
    }
    const closeBtn = event.target.closest('[data-detail-close]');
    if (closeBtn) {
      dialog.close();
      return;
    }
    const navBtn = event.target.closest('[data-detail-goto]');
    if (navBtn) {
      open(navBtn.dataset.detailGoto, { sourceRect: null, opener: null, updateHash: true });
      return;
    }
    const relBtn = event.target.closest('[data-open-memory]');
    if (relBtn) {
      const cardMedia = relBtn.querySelector('.af-card-media');
      open(relBtn.dataset.openMemory, { sourceRect: cardMedia?.getBoundingClientRect() || null, opener: null, updateHash: true });
      return;
    }
    const zoomBtn = event.target.closest('[data-detail-zoom]');
    if (zoomBtn) {
      const current = allMemories.find((m) => m.id === currentId);
      if (current) onZoomPhoto?.(current, zoomBtn);
      return;
    }
    const personBtn = event.target.closest('[data-detail-person]');
    if (personBtn) {
      const personId = Number(personBtn.dataset.detailPerson);
      dialog.close();
      onFilterPerson?.(personId);
    }
  });

  function render(memory) {
    const idx = allMemories.findIndex((m) => m.id === memory.id);
    const prev = idx > 0 ? allMemories[idx - 1] : null;
    const next = idx >= 0 && idx < allMemories.length - 1 ? allMemories[idx + 1] : null;
    const related = selectRelatedMemories(allMemories, memory, 4);
    const photo = safeImageURL(memory.photo || memory.thumb);
    const video = safeVideoURL(memory.video);
    const dateLabel = formatDateID(memory.date);
    const taggedPeople = (memory.people || [])
      .map((id) => students.find((s) => Number(s.id) === id))
      .filter(Boolean);

    dialog.innerHTML = `
      <div class="af-detail-shell">
        <header class="af-detail-bar">
          <div class="af-detail-crumbs">
            <span class="af-mono">FRM ${String(memory.serial || 1).padStart(3, '0')}</span>
            <span class="af-detail-sep" aria-hidden="true">/</span>
            <span class="af-badge">${esc(memory.categoryMeta?.label || 'Archive')}</span>
            ${dateLabel ? `<time class="af-mono" datetime="${esc(memory.date)}">${esc(dateLabel)}</time>` : ''}
          </div>
          <div class="af-detail-top-actions">
            ${prev ? `<button type="button" class="af-icon-btn" data-detail-goto="${esc(prev.id)}" aria-label="Kenangan sebelumnya">${ICONS.arrowLeft}</button>` : ''}
            ${next ? `<button type="button" class="af-icon-btn" data-detail-goto="${esc(next.id)}" aria-label="Kenangan berikutnya">${ICONS.arrowRight}</button>` : ''}
            <button type="button" class="af-btn af-btn--ghost" data-detail-close>${ICONS.close} <span>Kembali</span></button>
          </div>
        </header>

        <div class="af-detail-body">
          <div class="af-detail-stage" data-detail-media>
            ${
              video
                ? `<div class="af-detail-video-wrap">
                    <video
                      controls
                      playsinline
                      preload="metadata"
                      ${photo ? `poster="${esc(photo)}"` : ''}
                      src="${esc(video)}"
                    >
                      Browser ini tidak mendukung pemutaran video langsung.
                    </video>
                    <p class="af-video-error" data-video-fallback hidden>Video tidak dapat dimuat atau format belum didukung di perangkat ini.</p>
                  </div>`
                : photo
                  ? `<figure class="af-detail-figure">
                      <img
                        src="${esc(photo)}"
                        alt="${esc(memory.alt || memory.displayTitle)}"
                        style="object-position: ${safePosition(memory.position)}"
                      />
                      <button type="button" class="af-detail-zoom" data-detail-zoom aria-label="Buka foto ukuran penuh">
                        ${ICONS.expand} <span>Layar penuh</span>
                      </button>
                    </figure>`
                  : `<div class="af-detail-typographic">
                      <span class="af-kicker">${esc(memory.categoryMeta?.label || 'Archive')}</span>
                      <h2 class="af-serif">${esc(memory.displayTitle)}</h2>
                      <p class="af-mono">Dokumentasi teks · Media visual belum dilampirkan</p>
                    </div>`
            }
          </div>

          <aside class="af-detail-info">
            <span class="af-kicker">${esc(memory.categoryMeta?.label || 'Archive')}</span>
            <h2 class="af-serif af-detail-title">${esc(memory.displayTitle)}</h2>
            ${
              dateLabel
                ? `<p class="af-detail-date"><span class="af-mono">TANGGAL TERVERIFIKASI</span> <strong>${esc(dateLabel)}</strong></p>`
                : `<p class="af-detail-date"><span class="af-mono">ARSIP KELAS XII IPS</span></p>`
            }
            ${memory.caption ? `<p class="af-detail-caption">${esc(memory.caption)}</p>` : ''}
            ${memory.description ? `<div class="af-detail-desc"><p>${esc(memory.description).replace(/\n/g, '<br>')}</p></div>` : ''}

            ${
              taggedPeople.length
                ? `<div class="af-detail-people">
                    <h3 class="af-mono">ANGGOTA KELAS DALAM DOKUMENTASI</h3>
                    <div class="af-chip-wrap">
                      ${taggedPeople
                        .map(
                          (person) =>
                            `<button type="button" class="af-chip" data-detail-person="${person.id}">${String(person.id).padStart(2, '0')} · ${esc(person.name)}</button>`,
                        )
                        .join('')}
                    </div>
                  </div>`
                : ''
            }
          </aside>
        </div>

        ${
          related.length
            ? `<section class="af-detail-related" aria-label="Koleksi terkait">
                <div class="af-detail-related-head">
                  <span class="af-kicker">KOLEKSI TERKAIT</span>
                  <span class="af-mono">${related.length} dokumentasi sejenis</span>
                </div>
                <div class="af-detail-related-grid">
                  ${related.map((m) => renderPosterCard(m, { variant: 'compact' })).join('')}
                </div>
              </section>`
            : ''
        }
      </div>
    `;

    const videoEl = dialog.querySelector('video');
    if (videoEl) {
      videoEl.addEventListener('play', () => audio?.pauseForVideo(true));
      videoEl.addEventListener('pause', () => audio?.pauseForVideo(false));
      videoEl.addEventListener('ended', () => audio?.pauseForVideo(false));
      videoEl.addEventListener('error', () => {
        const fallback = dialog.querySelector('[data-video-fallback]');
        if (fallback) fallback.hidden = false;
      });
    }
  }

  function open(id, { sourceRect = null, opener = document.activeElement, updateHash = false } = {}) {
    const memory = allMemories.find((m) => m.id === id);
    if (!memory) return false;
    stopEmbeddedVideo();
    currentId = memory.id;
    render(memory);
    if (!dialog.open) {
      openManagedDialog(dialog, opener);
    }
    if (updateHash && window.location.hash !== `#memory/${encodeURIComponent(memory.id)}`) {
      history.replaceState(null, '', `#memory/${encodeURIComponent(memory.id)}`);
    }
    if (sourceRect) {
      const target = dialog.querySelector('[data-detail-media]');
      requestAnimationFrame(() => animateSharedElement(sourceRect, target, motion));
    }
    audio?.tick();
    return true;
  }

  return {
    setData(nextMemories, nextStudents) {
      allMemories = nextMemories || [];
      students = nextStudents || [];
      if (currentId && dialog.open) {
        const refreshed = allMemories.find((m) => m.id === currentId);
        if (refreshed) render(refreshed);
        else dialog.close();
      }
    },
    open,
    close() {
      if (dialog.open) dialog.close();
    },
    get isOpen() {
      return dialog.open;
    },
  };
}
