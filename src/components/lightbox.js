import {
  ICONS,
  escapeHTML as esc,
  formatDateID,
  openManagedDialog,
  safeImageURL,
} from '../utils/dom.js';

export function createLightboxController(dialog) {
  let items = [];
  let index = 0;
  let zoomed = false;

  function render() {
    const current = items[index];
    if (!current) return;
    const url = safeImageURL(current.url || current.photo || current.thumb);
    if (!url) return;
    const dateLabel = formatDateID(current.date);

    dialog.innerHTML = `
      <div class="af-lightbox-shell ${zoomed ? 'is-zoomed' : ''}">
        <header class="af-lightbox-top">
          <span class="af-mono">${items.length > 1 ? `${String(index + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}` : 'FULLSCREEN VIEW'}</span>
          <div class="af-lightbox-actions">
            <button type="button" class="af-chip" data-lb-zoom aria-pressed="${zoomed}">${zoomed ? '100%' : 'Zoom 2×'}</button>
            <button type="button" class="af-icon-btn" data-lb-close aria-label="Tutup tampilan foto">${ICONS.close}</button>
          </div>
        </header>

        <div class="af-lightbox-stage">
          ${items.length > 1 ? `<button type="button" class="af-icon-btn af-lb-nav af-lb-prev" data-lb-prev aria-label="Foto sebelumnya">${ICONS.arrowLeft}</button>` : ''}
          <div class="af-lightbox-canvas">
            <img src="${esc(url)}" alt="${esc(current.alt || current.title || 'Foto dokumentasi kelas')}" />
          </div>
          ${items.length > 1 ? `<button type="button" class="af-icon-btn af-lb-nav af-lb-next" data-lb-next aria-label="Foto berikutnya">${ICONS.arrowRight}</button>` : ''}
        </div>

        <footer class="af-lightbox-foot">
          <strong>${esc(current.title || current.displayTitle || '')}</strong>
          ${dateLabel ? `<span class="af-mono">${esc(dateLabel)}</span>` : ''}
          ${current.caption && current.caption !== current.title ? `<p>${esc(current.caption)}</p>` : ''}
        </footer>
      </div>
    `;
  }

  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.closest('[data-lb-close]')) {
      dialog.close();
      return;
    }
    if (e.target.closest('[data-lb-zoom]')) {
      zoomed = !zoomed;
      render();
      return;
    }
    if (e.target.closest('[data-lb-prev]')) {
      zoomed = false;
      index = (index - 1 + items.length) % items.length;
      render();
      return;
    }
    if (e.target.closest('[data-lb-next]')) {
      zoomed = false;
      index = (index + 1) % items.length;
      render();
    }
  });

  dialog.addEventListener('keydown', (e) => {
    if (items.length > 1 && e.key === 'ArrowRight') {
      e.preventDefault();
      zoomed = false;
      index = (index + 1) % items.length;
      render();
    } else if (items.length > 1 && e.key === 'ArrowLeft') {
      e.preventDefault();
      zoomed = false;
      index = (index - 1 + items.length) % items.length;
      render();
    }
  });

  return {
    openSingle(item, opener) {
      items = [item];
      index = 0;
      zoomed = false;
      render();
      openManagedDialog(dialog, opener);
    },
    openGallery(galleryItems, startIndex = 0, opener) {
      const valid = (galleryItems || []).filter((item) => safeImageURL(item.url || item.photo || item.thumb));
      if (!valid.length) return;
      items = valid;
      index = Math.max(0, Math.min(valid.length - 1, startIndex));
      zoomed = false;
      render();
      openManagedDialog(dialog, opener);
    },
  };
}
