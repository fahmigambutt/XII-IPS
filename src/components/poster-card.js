import {
  ICONS,
  clampRatio,
  escapeHTML as esc,
  formatDateID,
  safeImageURL,
  safePosition,
} from '../utils/dom.js';

/**
 * Renders a single authentic memory poster card.
 * Never invents imagery: if a memory has text metadata without an uploaded photo yet,
 * it renders a deliberate architectural typographic frame.
 */
export function renderPosterCard(memory, { variant = 'standard', eager = false } = {}) {
  const image = safeImageURL(memory.thumb || memory.photo);
  const ratio = variant === 'wall'
    ? clampRatio(memory.ratio, memory.type === 'video' ? 16 / 9 : 4 / 5)
    : variant === 'wide'
      ? 16 / 10
      : variant === 'portrait'
        ? 4 / 5
        : clampRatio(memory.ratio, 4 / 3);

  const dateLabel = formatDateID(memory.date);
  const frameSerial = `FRM ${String(memory.serial || 1).padStart(3, '0')}`;
  const altText = memory.alt || memory.displayTitle || 'Dokumentasi kenangan kelas XII IPS';
  const summary = memory.caption && memory.caption !== memory.displayTitle
    ? memory.caption
    : memory.description;

  return `
    <article class="af-card af-card--${esc(variant)}" data-tilt-card data-memory-card="${esc(memory.id)}">
      <button
        type="button"
        class="af-card-trigger"
        data-open-memory="${esc(memory.id)}"
        aria-label="Buka detail kenangan: ${esc(memory.displayTitle)}"
      >
        <div class="af-card-frame" style="--card-ratio: ${ratio.toFixed(3)}">
          <div class="af-card-media">
            ${
              image
                ? `<img
                    src="${esc(image)}"
                    alt="${esc(altText)}"
                    loading="${eager ? 'eager' : 'lazy'}"
                    decoding="async"
                    style="object-position: ${safePosition(memory.position)}"
                  />`
                : `<div class="af-card-typographic" aria-hidden="true">
                    <span class="af-mono">${esc(frameSerial)}</span>
                    <strong>${esc(memory.displayTitle)}</strong>
                    <small>${esc(memory.categoryMeta?.label || 'Archive')}</small>
                  </div>`
            }
            <div class="af-card-sheen" aria-hidden="true"></div>
            <div class="af-card-badges">
              <span class="af-badge">${esc(memory.categoryMeta?.short || 'Archive')}</span>
              ${
                memory.type === 'video'
                  ? `<span class="af-badge af-badge--accent">${ICONS.play} VIDEO</span>`
                  : ''
              }
            </div>
          </div>
        </div>
        <div class="af-card-meta">
          <div class="af-card-topline">
            <span class="af-mono">${esc(frameSerial)}</span>
            ${dateLabel ? `<time class="af-mono" datetime="${esc(memory.date)}">${esc(dateLabel)}</time>` : ''}
          </div>
          <h3 class="af-card-title">${esc(memory.displayTitle)}</h3>
          ${summary ? `<p class="af-card-excerpt">${esc(summary)}</p>` : ''}
        </div>
      </button>
    </article>
  `;
}
