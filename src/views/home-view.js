import { CATEGORIES } from '../../server/content-model.js';
import { renderPosterCard } from '../components/poster-card.js';
import { renderCollectionSection } from '../components/rail.js';
import {
  selectCollections,
  selectFeaturedMemory,
  selectPlayableReel,
} from '../data/selectors.js';
import {
  ICONS,
  escapeHTML as esc,
  formatDateID,
   initialsOf,
  safeImageURL,
  safePosition,
} from '../utils/dom.js';

const SEED_FAREWELL_PREFIX = 'Contoh teks —';

export function renderHomeView({ content, memories, messages = [] }) {
  const exp = content.experience || {};
  const featured = selectFeaturedMemory(memories);
  const collections = selectCollections(memories);
  const reel = selectPlayableReel(memories);
  const visualMemories = memories.filter((m) => safeImageURL(m.photo || m.thumb));
  const coverImage = safeImageURL(content.cover?.image) || (featured ? safeImageURL(featured.photo || featured.thumb) : '');
  const teacher = content.teacher || {};
  const teacherPhoto = safeImageURL(teacher.photo);
  const farewellPhoto = safeImageURL(content.farewell?.photo);
  const farewellText = String(content.farewell?.text || '').trim();
  const isExampleFarewell = farewellText.startsWith(SEED_FAREWELL_PREFIX);
  const cleanFarewell = isExampleFarewell ? farewellText.replace(/^Contoh teks\s*—\s*/i, '') : farewellText;

  return `
    <section class="af-hero" data-hero-stage aria-labelledby="af-hero-heading">
      <div class="af-hero-backdrop" data-hero-layer="bg">
        <canvas class="af-hero-canvas" data-hero-webgl aria-hidden="true"></canvas>
        <div class="af-hero-glow" aria-hidden="true"></div>
      </div>

      <div class="af-container af-hero-grid">
        <div class="af-hero-copy" data-scroll-title>
          <div class="af-hero-eyebrow">
            <span class="af-kicker">${esc(content.cover?.title || 'XII IPS')} · ${esc((content.cover?.year || '2025/2026/2027').split('/').join(' / '))}</span>
            <span class="af-mono af-hero-sub">${esc(exp.subtitle || 'The Infinite Memory Experience')}</span>
          </div>

          <h1 id="af-hero-heading" class="af-hero-title">
            <span class="af-hero-roman">XII</span>
            <span class="af-serif af-hero-main">${esc(exp.title || 'AFTER THE FRAME')}</span>
          </h1>

          <p class="af-hero-tagline">${esc(exp.tagline || 'A LIVING ARCHIVE OF EVERYTHING WE SHARED')}</p>
          <p class="af-hero-lead">${esc(exp.about || '')}</p>

          <div class="af-hero-actions">
            <a href="${memories.length ? '#archive' : '#people'}" class="af-btn af-btn--primary" data-magnetic>
              <span>Explore Memories</span> ${ICONS.arrowRight}
            </a>
            ${
              reel.combined.length
                ? `<a href="#videos" class="af-btn af-btn--secondary" data-magnetic>
                    ${ICONS.play} <span>Play Our Story (${reel.combined.length})</span>
                  </a>`
                : `<a href="#videos" class="af-btn af-btn--ghost">
                    ${ICONS.film} <span>Memory Cinema</span>
                  </a>`
            }
          </div>

          <dl class="af-hero-telemetry" aria-label="Ringkasan data arsip">
            <div>
              <dt class="af-mono">ANGGOTA RESMI</dt>
              <dd>${content.students?.length || 32} Siswa</dd>
            </div>
            <div>
              <dt class="af-mono">DOKUMENTASI</dt>
              <dd>${memories.length} Arsip</dd>
            </div>
            <div>
              <dt class="af-mono">SURAT TERSIMPAN</dt>
              <dd>${messages.length} Pesan</dd>
            </div>
          </dl>
        </div>

        <div class="af-hero-feature">
          ${
            featured && coverImage
              ? `<article class="af-feature-plate" data-tilt-card data-memory-card="${esc(featured.id)}">
                  <button
                    type="button"
                    class="af-feature-trigger"
                    data-open-memory="${esc(featured.id)}"
                    aria-label="Buka sorotan utama: ${esc(featured.displayTitle)}"
                  >
                    <div class="af-feature-media af-card-media">
                      <img
                        src="${esc(coverImage)}"
                        alt="${esc(featured.alt || featured.displayTitle)}"
                        fetchpriority="high"
                        decoding="async"
                        style="object-position: ${safePosition(featured.position)}"
                      />
                      <div class="af-card-sheen" aria-hidden="true"></div>
                      <span class="af-badge af-badge--accent">FEATURED MEMORY</span>
                    </div>
                    <div class="af-feature-caption">
                      <div class="af-card-topline">
                        <span class="af-mono">${esc(featured.categoryMeta?.label || 'Featured')}</span>
                        ${featured.date ? `<time class="af-mono" datetime="${esc(featured.date)}">${esc(formatDateID(featured.date))}</time>` : ''}
                      </div>
                      <h2 class="af-serif">${esc(featured.displayTitle)}</h2>
                      ${featured.caption && featured.caption !== featured.displayTitle ? `<p>${esc(featured.caption)}</p>` : ''}
                    </div>
                  </button>
                </article>`
              : coverImage
                ? `<div class="af-feature-plate" data-tilt-card>
                    <div class="af-feature-media">
                      <img src="${esc(coverImage)}" alt="Sampul dokumentasi ${esc(content.cover?.title || 'XII IPS')}" fetchpriority="high" decoding="async" />
                    </div>
                    <div class="af-feature-caption">
                      <span class="af-mono">COVER EDITION</span>
                      <h2 class="af-serif">${esc(content.cover?.title || 'XII IPS')}</h2>
                      <p>${esc(content.cover?.tagline || '')}</p>
                    </div>
                  </div>`
                : `<div class="af-monolith" data-tilt-card aria-label="Identitas edisi kelas XII IPS">
                    <div class="af-monolith-top">
                      <span class="af-mono">EDITION PLATE · ORIGINAL ARCHIVE</span>
                      <span class="af-mono">NO STOCK MEDIA</span>
                    </div>
                    <div class="af-monolith-center">
                      <div class="af-aperture-rings" aria-hidden="true">
                        <span></span><span></span><span></span>
                      </div>
                      <p class="af-mono">COHORT</p>
                      <strong class="af-serif">${esc(content.cover?.title || 'XII IPS')}</strong>
                      <span>${esc(content.cover?.year || '2025/2026/2027')}</span>
                    </div>
                    <div class="af-monolith-foot">
                      <div>
                        <small class="af-mono">WALI KELAS</small>
                        <p>${esc(teacher.name || 'Perdini Adma Sari, S.Pd.')}</p>
                      </div>
                      <a href="#admin" class="af-link-pill">Unggah dokumentasi ${ICONS.arrowUpRight}</a>
                    </div>
                  </div>`
          }
        </div>
      </div>
    </section>

    ${
      collections.length
        ? `<div class="af-collections-stack">
            ${collections.map((col, idx) => renderCollectionSection(col, idx)).join('')}
          </div>`
        : `<section class="af-blueprint" data-reveal-section aria-labelledby="blueprint-heading">
            <div class="af-container">
              <header class="af-section-head">
                <div>
                  <span class="af-kicker">CURATED COLLECTIONS · ARCHITECTURE</span>
                  <h2 id="blueprint-heading" class="af-serif af-section-title">Ruang Koleksi Siap Diisi Dokumentasi Asli</h2>
                  <p class="af-section-note">Arsip ini tidak pernah menampilkan foto ilustrasi atau gambar pengganti. Setiap koleksi akan aktif otomatis segera setelah foto atau video kelas diunggah melalui Ruang Pengelola.</p>
                </div>
                <a href="#admin" class="af-btn af-btn--ghost">Kelola Koleksi ${ICONS.arrowUpRight}</a>
              </header>
              <div class="af-blueprint-grid">
                ${CATEGORIES.map(
                  (cat, index) => `
                  <article class="af-blueprint-card">
                    <span class="af-mono">0${index + 1} / ${esc(cat.short.toUpperCase())}</span>
                    <h3 class="af-serif">${esc(cat.label)}</h3>
                    <p>${esc(cat.note)}</p>
                    <small class="af-mono">0 DOKUMENTASI · MENUNGGU MEDIA ASLI</small>
                  </article>
                `,
                ).join('')}
              </div>
            </div>
          </section>`
    }

    ${
      visualMemories.length
        ? `<section class="af-wall-section" data-reveal-section aria-labelledby="wall-heading">
            <div class="af-container">
              <header class="af-section-head">
                <div>
                  <span class="af-kicker">MEMORY WALL · EDITORIAL CONTACT SHEET</span>
                  <h2 id="wall-heading" class="af-serif af-section-title">Komposisi Dokumentasi Kelas</h2>
                  <p class="af-section-note">Setiap frame mempertahankan rasio dan titik fokus wajah asli tanpa distorsi.</p>
                </div>
                <div class="af-section-actions">
                  <button type="button" class="af-btn af-btn--ghost" data-open-wall-lightbox="0">${ICONS.expand} <span>Layar Penuh (${visualMemories.length})</span></button>
                  <a href="#archive" class="af-link-pill">Buka Archive ${ICONS.arrowUpRight}</a>
                </div>
              </header>
              <div class="af-memory-wall">
                ${visualMemories
                  .slice(0, 12)
                  .map((m, idx) => {
                    const spanClass = idx === 0 ? 'is-feature' : idx % 5 === 2 ? 'is-tall' : idx % 4 === 3 ? 'is-wide' : '';
                    return `
                      <div class="af-wall-cell ${spanClass}">
                        ${renderPosterCard(m, { variant: 'wall' })}
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          </section>`
        : ''
    }

    <section class="af-people-band" data-reveal-section aria-labelledby="people-band-heading">
      <div class="af-container">
        <div class="af-people-band-grid">
          <article class="af-teacher-spotlight">
            <span class="af-kicker">HOMEROOM TEACHER</span>
            <div class="af-teacher-card">
              <div class="af-teacher-portrait">
                ${
                  teacherPhoto
                    ? `<button type="button" class="af-photo-zoom-btn" data-zoom-single="${esc(teacherPhoto)}" data-zoom-title="${esc(teacher.name)}" aria-label="Perbesar foto ${esc(teacher.name)}">
                        <img src="${esc(teacherPhoto)}" alt="${esc(teacher.name)}" loading="lazy" style="object-position:${safePosition(teacher.position)}" />
                      </button>`
                    : `<div class="af-monogram-plate" aria-label="Foto wali kelas belum diunggah">
                        <span class="af-serif">${esc(initialsOf(teacher.name))}</span>
                        <small class="af-mono">FOTO BELUM DIUNGGAH</small>
                      </div>`
                }
              </div>
              <div class="af-teacher-copy">
                <h2 id="people-band-heading" class="af-serif">${esc(teacher.name || 'Perdini Adma Sari, S.Pd.')}</h2>
                ${teacher.subject ? `<p class="af-mono af-accent-text">${esc(teacher.subject)}</p>` : '<p class="af-mono">WALI KELAS XII IPS</p>'}
                ${
                  teacher.message
                    ? `<blockquote class="af-quote">${esc(teacher.message)}</blockquote>`
                    : `<p class="af-muted-note">Pesan wali kelas akan tampil di sini setelah ditambahkan melalui Ruang Pengelola.</p>`
                }
              </div>
            </div>
          </article>

          <div class="af-roster-preview">
            <div class="af-roster-preview-head">
              <div>
                <span class="af-kicker">OUR PEOPLE · 32 OFFICIAL MEMBERS</span>
                <h3 class="af-serif">Tiga Puluh Dua Nama, Satu Angkatan</h3>
              </div>
              <a href="#people" class="af-btn af-btn--ghost">Lihat Semua 32 Siswa ${ICONS.arrowRight}</a>
            </div>
            <div class="af-roster-ticker" role="list" aria-label="Pratinjau daftar anggota kelas">
              ${(content.students || [])
                .slice(0, 12)
                .map((s) => {
                  const sPhoto = safeImageURL(s.photo);
                  return `
                    <a href="#people" role="listitem" class="af-roster-pill">
                      ${
                        sPhoto
                          ? `<img src="${esc(sPhoto)}" alt="" loading="lazy" style="object-position:${safePosition(s.position)}" />`
                          : `<span class="af-roster-num af-mono">${String(s.id).padStart(2, '0')}</span>`
                      }
                      <strong>${esc(s.name)}</strong>
                    </a>
                  `;
                })
                .join('')}
              <a href="#people" class="af-roster-pill af-roster-pill--more">+${Math.max(0, (content.students?.length || 32) - 12)} anggota lainnya →</a>
            </div>

            <div class="af-letters-callout">
              <div>
                <span class="af-mono">LETTERS AFTER THE FRAME</span>
                <p>${messages.length ? `${messages.length} surat anonim telah disetujui dan tersimpan untuk anggota kelas.` : 'Kirim pesan tanpa nama untuk teman satu angkatan. Ditinjau moderator sebelum tampil.'}</p>
              </div>
              ${
                content.settings?.messagesEnabled !== false
                  ? `<button type="button" class="af-btn af-btn--secondary" data-open-compose>${ICONS.mail} <span>Tulis Surat</span></button>`
                  : ''
              }
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="af-final-cut" data-reveal-section aria-labelledby="final-cut-heading">
      <div class="af-container">
        <div class="af-final-inner">
          <span class="af-kicker">FINAL CUT · CLOSING FRAME</span>
          <h2 id="final-cut-heading" class="af-serif af-final-title">${esc(exp.finalTitle || 'Frame terakhir, bukan cerita terakhir.')}</h2>

          ${
            farewellPhoto
              ? `<figure class="af-final-figure">
                  <img src="${esc(farewellPhoto)}" alt="Dokumentasi penutup kelas XII IPS" loading="lazy" style="object-position:${safePosition(content.farewell?.position)}" />
                </figure>`
              : ''
          }

          ${
            cleanFarewell
              ? `<div class="af-final-prose">
                  ${isExampleFarewell ? '<span class="af-mono af-example-tag">TEKS CONTOH · DAPAT DIUBAH DI RUANG PENGELOLA</span>' : ''}
                  <p>${esc(cleanFarewell).replace(/\n/g, '<br>')}</p>
                </div>`
              : ''
          }

          <div class="af-final-credits">
            <p class="af-mono">${esc(exp.credits || 'Dikurasi untuk dan oleh XII IPS.')}</p>
            <div class="af-hero-actions">
              <button type="button" class="af-btn af-btn--ghost" data-scroll-top>Kembali ke Awal ↑</button>
              <a href="#archive" class="af-btn af-btn--primary">Jelajahi Arsip Lengkap ${ICONS.arrowRight}</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;
}
