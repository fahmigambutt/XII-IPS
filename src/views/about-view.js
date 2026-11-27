import { renderCollectionSection } from '../components/rail.js';
import { renderMemoryCinemaMarkup } from '../components/memory-cinema.js';
import { renderPosterCard } from '../components/poster-card.js';
import { selectCollections } from '../data/selectors.js';
import { ICONS, escapeHTML as esc } from '../utils/dom.js';

export function renderCollectionsView({ memories }) {
  const collections = selectCollections(memories);
  return `
    <section class="af-page-hero af-container" aria-labelledby="collections-heading">
      <div>
        <span class="af-kicker">CURATED STREAMING CATALOG</span>
        <h1 id="collections-heading" class="af-serif af-page-title">Collections</h1>
        <p class="af-section-note">Setiap bab kenangan disusun dengan ritme visual yang mengikuti karakter dokumentasinya.</p>
      </div>
      <div class="af-page-hero-actions">
        <a href="#archive" class="af-btn af-btn--secondary">${ICONS.search} <span>Cari di Seluruh Arsip</span></a>
      </div>
    </section>

    ${
      collections.length
        ? `<div class="af-collections-stack">
            ${collections.map((col, idx) => renderCollectionSection(col, idx)).join('')}
          </div>`
        : `<section class="af-container">
            <div class="af-empty-archive">
              <span class="af-kicker">COLLECTIONS STANDBY</span>
              <h2 class="af-serif">Koleksi Menunggu Dokumentasi Asli</h2>
              <p>Tidak ada koleksi kosong atau foto pengganti yang dipaksakan tampil. Unggah foto atau video kegiatan kelas melalui Ruang Pengelola dan pilih kategorinya untuk mengaktifkan rel koleksi.</p>
              <div class="af-hero-actions">
                <a href="#admin" class="af-btn af-btn--primary">Buka Ruang Pengelola ${ICONS.arrowRight}</a>
                <a href="#people" class="af-btn af-btn--ghost">Lihat 32 Anggota Kelas</a>
              </div>
            </div>
          </section>`
    }
  `;
}

export function renderVideosView({ content, memories }) {
  const videos = memories.filter((m) => m.type === 'video' && m.video);
  return `
    <section class="af-page-hero af-container" aria-labelledby="videos-heading">
      <div>
        <span class="af-kicker">SCREENING ROOM & REELS</span>
        <h1 id="videos-heading" class="af-serif af-page-title">Videos & Memory Cinema</h1>
        <p class="af-section-note">Tonton dokumentasi video asli kelas atau putar rangkaian foto dalam mode layar penuh dengan kendali penuh atas durasi dan suara.</p>
      </div>
    </section>

    <div class="af-container">
      ${renderMemoryCinemaMarkup(content, memories)}
    </div>

    ${
      videos.length
        ? `<section class="af-container af-video-catalog" data-reveal-section aria-labelledby="video-grid-heading">
            <header class="af-section-head">
              <div>
                <span class="af-kicker">ORIGINAL VIDEO CLIPS</span>
                <h2 id="video-grid-heading" class="af-serif af-section-title">Rekaman Video Kelas (${videos.length})</h2>
              </div>
            </header>
            <div class="af-archive-grid">
              ${videos.map((v) => `<div class="af-grid-item">${renderPosterCard(v, { variant: 'wide' })}</div>`).join('')}
            </div>
          </section>`
        : ''
    }
  `;
}

export function renderAboutView({ content, memories, messages = [] }) {
  const exp = content.experience || {};
  return `
    <section class="af-page-hero af-container" aria-labelledby="about-heading">
      <div>
        <span class="af-kicker">ABOUT THIS ARCHIVE</span>
        <h1 id="about-heading" class="af-serif af-page-title">${esc(content.cover?.title || 'XII IPS')} — ${esc(exp.title || 'AFTER THE FRAME')}</h1>
        <p class="af-section-note">${esc(exp.tagline || 'A LIVING ARCHIVE OF EVERYTHING WE SHARED')}</p>
      </div>
    </section>

    <section class="af-container af-about-grid" data-reveal-section>
      <article class="af-about-card af-about-card--lead">
        <span class="af-kicker">EDITORIAL STATEMENT</span>
        <h2 class="af-serif">Arsip Hidup Milik Kelas Kami Sendiri</h2>
        <p>${esc(exp.about || '')}</p>
        <p>Dirancang dengan pendekatan <em>Editorial Cinematic Architecture</em>: memadukan kemudahan eksplorasi platform streaming modern dengan ketenangan tipografi publikasi dokumenter.</p>
      </article>

      <article class="af-about-card">
        <span class="af-kicker">${ICONS.shield} MEDIA INTEGRITY & PRIVACY</span>
        <h2 class="af-serif">Piagam Keaslian Dokumentasi</h2>
        <ul class="af-charter-list">
          <li><strong>100% Dokumentasi Asli:</strong> Tanpa foto stok, ilustrasi AI, wajah sintetis, atau kronologi palsu.</li>
          <li><strong>Perlindungan Privasi:</strong> Metadata EXIF/GPS dihapus otomatis saat foto diunggah melalui server.</li>
          <li><strong>Kontrol Publikasi:</strong> Setiap dokumentasi memiliki status izin publikasi yang dikelola admin kelas, dan pesan anonim dimoderasi sebelum tampil.</li>
        </ul>
      </article>

      <article class="af-about-card">
        <span class="af-kicker">COHORT SPECIFICATION</span>
        <dl class="af-spec-list">
          <div><dt class="af-mono">KELAS</dt><dd>${esc(content.cover?.title || 'XII IPS')}</dd></div>
          <div><dt class="af-mono">ANGKATAN</dt><dd>${esc(content.cover?.year || '2025/2026/2027')}</dd></div>
          <div><dt class="af-mono">WALI KELAS</dt><dd>${esc(content.teacher?.name || 'Perdini Adma Sari, S.Pd.')}</dd></div>
          <div><dt class="af-mono">ANGGOTA RESMI</dt><dd>${content.students?.length || 32} Siswa</dd></div>
          <div><dt class="af-mono">ARSIP PUBLIK</dt><dd>${memories.length} Dokumentasi · ${messages.length} Surat</dd></div>
          <div><dt class="af-mono">KREDIT</dt><dd>${esc(exp.credits || 'Dikurasi untuk dan oleh XII IPS.')}</dd></div>
        </dl>
        <div class="af-hero-actions">
          <a href="#admin" class="af-btn af-btn--secondary">Buka Ruang Pengelola ${ICONS.arrowUpRight}</a>
        </div>
      </article>
    </section>
  `;
}
