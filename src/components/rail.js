import { ICONS, escapeHTML as esc } from '../utils/dom.js';
import { renderPosterCard } from './poster-card.js';

/**
 * Renders a streaming collection section with a layout tailored to the collection's character,
 * avoiding monotonous identical card rows.
 */
export function renderCollectionSection(collection, index = 0) {
  const { id, label, note, layout, items } = collection;
  const countLabel = `${items.length} dokumentasi`;

  if (layout === 'editorial-split' && items.length >= 2) {
    const [lead, ...rest] = items;
    return `
      <section class="af-collection af-collection--split" data-reveal-section aria-labelledby="col-${esc(id)}">
        <div class="af-container">
          <header class="af-section-head">
            <div>
              <span class="af-kicker">COLLECTION ${String(index + 1).padStart(2, '0')}</span>
              <h2 id="col-${esc(id)}" class="af-serif af-section-title">${esc(label)}</h2>
              ${note ? `<p class="af-section-note">${esc(note)}</p>` : ''}
            </div>
            <div class="af-section-actions">
              <span class="af-mono">${esc(countLabel)}</span>
              <a class="af-link-pill" href="#archive/${esc(id)}">Lihat semua ${ICONS.arrowUpRight}</a>
            </div>
          </header>
          <div class="af-split-showcase">
            <div class="af-split-lead">${renderPosterCard(lead, { variant: 'wide' })}</div>
            <div class="af-split-side">
              ${rest.slice(0, 3).map((m) => renderPosterCard(m, { variant: 'compact' })).join('')}
            </div>
          </div>
        </div>
      </section>
    `;
  }

  const cardVariant = layout === 'monument-rail' ? 'portrait' : layout === 'cinema-wide' || layout === 'feature-rail' ? 'wide' : 'standard';

  return `
    <section class="af-collection af-collection--${esc(layout)}" data-reveal-section aria-labelledby="col-${esc(id)}">
      <div class="af-container">
        <header class="af-section-head">
          <div>
            <span class="af-kicker">COLLECTION ${String(index + 1).padStart(2, '0')}</span>
            <h2 id="col-${esc(id)}" class="af-serif af-section-title">${esc(label)}</h2>
            ${note ? `<p class="af-section-note">${esc(note)}</p>` : ''}
          </div>
          <div class="af-section-actions">
            <span class="af-mono">${esc(countLabel)}</span>
            <div class="af-rail-controls" role="group" aria-label="Navigasi rel ${esc(label)}">
              <button type="button" class="af-icon-btn" data-rail-prev="${esc(id)}" aria-label="Geser koleksi ${esc(label)} ke kiri">${ICONS.arrowLeft}</button>
              <button type="button" class="af-icon-btn" data-rail-next="${esc(id)}" aria-label="Geser koleksi ${esc(label)} ke kanan">${ICONS.arrowRight}</button>
            </div>
            <a class="af-link-pill" href="#archive/${esc(id)}">Buka koleksi ${ICONS.arrowUpRight}</a>
          </div>
        </header>
      </div>
      <div class="af-rail-viewport">
        <div
          class="af-rail af-rail--${esc(cardVariant)}"
          data-rail="${esc(id)}"
          tabindex="0"
          role="region"
          aria-label="Daftar ${esc(label)}"
        >
          ${items.map((m) => `<div class="af-rail-item">${renderPosterCard(m, { variant: cardVariant })}</div>`).join('')}
        </div>
      </div>
    </section>
  `;
}

/**
 * Enhances all [data-rail] elements inside root with button navigation, keyboard arrows,
 * live disabled states, and non-blocking pointer drag + controlled inertia.
 */
export function mountCollectionRails(root, motion) {
  const cleanups = [];
  const rails = root.querySelectorAll('[data-rail]');

  rails.forEach((rail) => {
    const id = rail.dataset.rail;
    const prevBtn = root.querySelector(`[data-rail-prev="${id}"]`);
    const nextBtn = root.querySelector(`[data-rail-next="${id}"]`);

    const syncButtons = () => {
      const maxScroll = Math.max(0, rail.scrollWidth - rail.clientWidth - 2);
      if (prevBtn) prevBtn.disabled = rail.scrollLeft <= 2;
      if (nextBtn) nextBtn.disabled = rail.scrollLeft >= maxScroll;
    };

    const scrollStep = (dir) => {
      const distance = Math.max(260, Math.round(rail.clientWidth * 0.76)) * dir;
      rail.scrollBy({ left: distance, behavior: motion?.tier === 'reduced' ? 'auto' : 'smooth' });
    };

    const onPrev = () => scrollStep(-1);
    const onNext = () => scrollStep(1);
    const onKey = (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); scrollStep(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); scrollStep(-1); }
    };

    prevBtn?.addEventListener('click', onPrev);
    nextBtn?.addEventListener('click', onNext);
    rail.addEventListener('keydown', onKey);
    rail.addEventListener('scroll', syncButtons, { passive: true });
    window.addEventListener('resize', syncButtons, { passive: true });

    // Progressive pointer drag enhancement for mouse users without breaking clicks or touch scroll
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startScroll = 0;
    let velocity = 0;
    let lastX = 0;
    let lastTime = 0;
    let inertiaId = 0;

    const stopInertia = () => {
      if (inertiaId) {
        cancelAnimationFrame(inertiaId);
        inertiaId = 0;
      }
    };

    const onPointerDown = (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      stopInertia();
      dragging = true;
      moved = false;
      startX = e.clientX;
      lastX = e.clientX;
      lastTime = performance.now();
      startScroll = rail.scrollLeft;
      velocity = 0;
    };

    const onPointerMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 7) {
        moved = true;
        rail.classList.add('is-dragging');
      }
      if (!moved) return;
      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      velocity = (lastX - e.clientX) / dt;
      lastX = e.clientX;
      lastTime = now;
      rail.scrollLeft = startScroll - dx;
    };

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      rail.classList.remove('is-dragging');
      if (moved && motion?.tier !== 'reduced' && Math.abs(velocity) > 0.15) {
        let v = Math.max(-1.8, Math.min(1.8, velocity)) * 16;
        const coast = () => {
          v *= 0.91;
          if (Math.abs(v) < 0.4) { inertiaId = 0; syncButtons(); return; }
          rail.scrollLeft += v;
          inertiaId = requestAnimationFrame(coast);
        };
        inertiaId = requestAnimationFrame(coast);
      }
      if (moved) {
        const suppressClick = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
        };
        rail.addEventListener('click', suppressClick, { capture: true, once: true });
      }
    };

    rail.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    requestAnimationFrame(syncButtons);

    cleanups.push(() => {
      stopInertia();
      prevBtn?.removeEventListener('click', onPrev);
      nextBtn?.removeEventListener('click', onNext);
      rail.removeEventListener('keydown', onKey);
      rail.removeEventListener('scroll', syncButtons);
      window.removeEventListener('resize', syncButtons);
      rail.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    });
  });

  return () => cleanups.forEach((fn) => fn());
}
