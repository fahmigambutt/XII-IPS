import { CATEGORIES } from '../../server/content-model.js';
import { renderPosterCard } from '../components/poster-card.js';
import {
  filterAndSortMemories,
  pickRandomMemory,
  selectAvailableYears,
  selectRelationshipGraph,
  selectTimeline,
} from '../data/selectors.js';
import {
  ICONS,
  escapeHTML as esc,
  formatDateID,
} from '../utils/dom.js';

export function renderArchiveView({ content, memories, initialCategory = 'all', initialPersonId = 0 }) {
  const years = selectAvailableYears(memories);
  const hasVideos = memories.some((m) => m.type === 'video');
  const hasFeatured = memories.some((m) => m.featured);
  const timeline = selectTimeline(memories);
  const graph = selectRelationshipGraph(memories, content.students || []);

  return `
    <section class="af-page-hero af-container" aria-labelledby="archive-heading">
      <div>
        <span class="af-kicker">MEMORY DISCOVERY ENGINE</span>
        <h1 id="archive-heading" class="af-serif af-page-title">Archive & Discovery</h1>
        <p class="af-section-note">Cari berdasarkan judul, keterangan, tanggal terverifikasi, kategori, atau anggota kelas yang ditandai dalam dokumentasi.</p>
      </div>
      <div class="af-page-hero-actions">
        <button type="button" class="af-btn af-btn--secondary" data-archive-random ${memories.length ? '' : 'disabled'}>
          ${ICONS.shuffle} <span>Random Memory</span>
        </button>
      </div>
    </section>

    <section class="af-discovery af-container" data-archive-root data-initial-cat="${esc(initialCategory)}" data-initial-person="${Number(initialPersonId) || 0}">
      <div class="af-filter-console" role="search" aria-label="Filter dan pencarian arsip">
        <div class="af-search-box">
          ${ICONS.search}
          <label class="sr-only" for="af-archive-search">Cari kenangan</label>
          <input
            id="af-archive-search"
            type="search"
            placeholder="Cari judul, momen, nama anggota kelas, atau tanggal…"
            autocomplete="off"
            data-filter-query
          />
        </div>

        <div class="af-filter-selects">
          ${
            years.length
              ? `<label class="af-select-wrap">
                  <span class="af-mono">TAHUN</span>
                  <select data-filter-year aria-label="Filter tahun">
                    <option value="all">Semua tahun</option>
                    ${years.map((y) => `<option value="${esc(y)}">${esc(y)}</option>`).join('')}
                  </select>
                </label>`
              : ''
          }
          ${
            hasVideos
              ? `<label class="af-select-wrap">
                  <span class="af-mono">MEDIA</span>
                  <select data-filter-media aria-label="Filter jenis media">
                    <option value="all">Semua media</option>
                    <option value="photo">Foto</option>
                    <option value="video">Video</option>
                  </select>
                </label>`
              : ''
          }
          <label class="af-select-wrap">
            <span class="af-mono">URUTAN</span>
            <select data-filter-sort aria-label="Urutkan hasil">
              <option value="curated">Urutan kurasi</option>
              <option value="newest">Tanggal terbaru</option>
              <option value="oldest">Tanggal terlama</option>
              <option value="title">Judul A–Z</option>
            </select>
          </label>
        </div>
      </div>

      <div class="af-category-bar" role="toolbar" aria-label="Kategori kenangan">
        <button type="button" class="af-chip ${initialCategory === 'all' ? 'is-active' : ''}" data-filter-cat="all">Semua (${memories.length})</button>
        ${hasFeatured ? `<button type="button" class="af-chip ${initialCategory === 'featured' ? 'is-active' : ''}" data-filter-cat="featured">Featured</button>` : ''}
        ${CATEGORIES.map((cat) => {
          const count = memories.filter((m) => m.category === cat.id).length;
          if (!count && initialCategory !== cat.id) return '';
          return `<button type="button" class="af-chip ${initialCategory === cat.id ? 'is-active' : ''}" data-filter-cat="${esc(cat.id)}">${esc(cat.label)} (${count})</button>`;
        }).join('')}
      </div>

      <div class="af-active-person-banner" data-person-banner hidden></div>

      <div class="af-discovery-status">
        <p class="af-mono" data-archive-count aria-live="polite"></p>
        <button type="button" class="af-link-pill" data-filter-reset hidden>Reset filter ×</button>
      </div>

      <div class="af-archive-grid" data-archive-results></div>

      <section class="af-timeline-section" aria-labelledby="timeline-heading">
        <header class="af-section-head">
          <div>
            <span class="af-kicker">MEMORY TIMELINE · VERIFIED CHRONOLOGY</span>
            <h2 id="timeline-heading" class="af-serif af-section-title">Perjalanan Berdasarkan Tanggal Valid</h2>
          </div>
          <span class="af-mono">${timeline.length} titik waktu terverifikasi</span>
        </header>
        ${
          timeline.length
            ? `<ol class="af-timeline-track" aria-label="Linimasa dokumentasi kelas">
                ${timeline
                  .map(
                    (item) => `
                  <li class="af-timeline-node">
                    <button type="button" class="af-timeline-card" data-open-memory="${esc(item.id)}">
                      <time class="af-mono af-timeline-date" datetime="${esc(item.date)}">${esc(formatDateID(item.date))}</time>
                      <strong>${esc(item.displayTitle)}</strong>
                      <span>${esc(item.categoryMeta?.label || '')}</span>
                    </button>
                  </li>
                `,
                  )
                  .join('')}
              </ol>`
            : `<div class="af-honest-panel">
                <p class="af-mono">KRONOLOGI BELUM TERSEDIA</p>
                <p>Linimasa hanya menampilkan dokumentasi yang memiliki tanggal terverifikasi (YYYY-MM-DD) dan tidak mengarang urutan waktu palsu. Tambahkan tanggal kegiatan saat mengunggah dokumentasi di Ruang Pengelola.</p>
              </div>`
        }
      </section>

      ${
        graph
          ? renderRelationshipGraphSection(graph)
          : `<section class="af-graph-section" aria-labelledby="graph-heading">
              <header class="af-section-head">
                <div>
                  <span class="af-kicker">MEMORY RELATIONSHIP GRAPH</span>
                  <h2 id="graph-heading" class="af-serif af-section-title">Peta Keterhubungan Dokumentasi</h2>
                </div>
              </header>
              <div class="af-honest-panel">
                <p class="af-mono">MENUNGGU DATA RELASI FAKTUAL</p>
                <p>Peta relasi hanya dibangun ketika anggota kelas ditandai secara nyata pada foto/video di Ruang Pengelola, sehingga tidak ada garis hubungan rekaan.</p>
              </div>
            </section>`
      }
    </section>
  `;
}

function renderRelationshipGraphSection(graph) {
  const nodes = graph.nodes.slice(0, 16);
  const cx = 360;
  const cy = 190;
  const rx = 250;
  const ry = 135;
  const positioned = nodes.map((node, i) => {
    const angle = (i / Math.max(1, nodes.length)) * Math.PI * 2 - Math.PI / 2;
    return {
      ...node,
      x: Math.round(cx + Math.cos(angle) * rx),
      y: Math.round(cy + Math.sin(angle) * ry),
    };
  });
  const posById = new Map(positioned.map((n) => [n.id, n]));
  const visibleEdges = graph.edges.filter((e) => posById.has(e.source) && posById.has(e.target));

  return `
    <section class="af-graph-section" aria-labelledby="graph-heading">
      <header class="af-section-head">
        <div>
          <span class="af-kicker">MEMORY RELATIONSHIP GRAPH · DATA-DRIVEN</span>
          <h2 id="graph-heading" class="af-serif af-section-title">Jejaring Kebersamaan dalam Frame</h2>
          <p class="af-section-note">Dihitung langsung dari ${graph.taggedCount} dokumentasi yang memiliki penanda anggota kelas. Pilih nama untuk memfilter arsip.</p>
        </div>
      </header>
      <div class="af-graph-wrap">
        <svg class="af-graph-svg" viewBox="0 0 720 380" role="img" aria-label="Grafik keterhubungan anggota kelas dalam dokumentasi">
          ${visibleEdges
            .map((edge) => {
              const a = posById.get(edge.source);
              const b = posById.get(edge.target);
              return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="rgba(212,163,89,${Math.min(0.65, 0.18 + edge.weight * 0.12)})" stroke-width="${Math.min(3, 0.9 + edge.weight * 0.4)}"/>`;
            })
            .join('')}
          ${positioned
            .map(
              (n) => `
              <g class="af-graph-node" data-graph-person="${n.id}" tabindex="0" role="button" aria-label="Filter dokumentasi ${esc(n.name)} (${n.count} frame)">
                <circle cx="${n.x}" cy="${n.y}" r="${Math.min(20, 9 + n.count * 2)}" fill="#16181d" stroke="#d4a359" stroke-width="1.5"/>
                <text x="${n.x}" y="${n.y + 4}" text-anchor="middle" fill="#f3efe6" font-size="10" font-family="IBM Plex Mono, monospace">${String(n.id).padStart(2, '0')}</text>
                <text x="${n.x}" y="${n.y + 28}" text-anchor="middle" fill="#a7abb5" font-size="10" font-family="Archivo Variable, sans-serif">${esc(n.name.split(' ')[0])}</text>
              </g>
            `,
            )
            .join('')}
        </svg>
      </div>
    </section>
  `;
}

export function mountArchiveController(container, { content, memories, onOpenMemory }) {
  const root = container.querySelector('[data-archive-root]');
  if (!root) return () => {};

  const state = {
    query: '',
    category: root.dataset.initialCat || 'all',
    year: 'all',
    mediaType: 'all',
    personId: Number(root.dataset.initialPerson) || 0,
    sort: 'curated',
  };

  const resultsEl = root.querySelector('[data-archive-results]');
  const countEl = root.querySelector('[data-archive-count]');
  const resetBtn = root.querySelector('[data-filter-reset]');
  const personBanner = root.querySelector('[data-person-banner]');
  const queryInput = root.querySelector('[data-filter-query]');
  const randomBtn = container.querySelector('[data-archive-random]');

  function renderResults() {
    const filtered = filterAndSortMemories(memories, state, content.students || []);
    const isFiltered = state.query !== '' || state.category !== 'all' || state.year !== 'all' || state.mediaType !== 'all' || state.personId !== 0;

    countEl.textContent = `${filtered.length} dari ${memories.length} dokumentasi ditampilkan`;
    resetBtn.hidden = !isFiltered;

    if (state.personId) {
      const student = (content.students || []).find((s) => Number(s.id) === state.personId);
      personBanner.hidden = false;
      personBanner.innerHTML = `
        <span class="af-mono">FILTER ANGGOTA: <strong>${esc(student?.name || `#${state.personId}`)}</strong></span>
        <button type="button" class="af-chip" data-clear-person>Hapus filter anggota ×</button>
      `;
    } else {
      personBanner.hidden = true;
      personBanner.innerHTML = '';
    }

    root.querySelectorAll('[data-filter-cat]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.filterCat === state.category);
    });

    if (!memories.length) {
      resultsEl.innerHTML = `
        <div class="af-empty-archive">
          <span class="af-kicker">ARCHIVE STANDBY</span>
          <h2 class="af-serif">Belum Ada Foto atau Video di Arsip Publik</h2>
          <p>Seluruh fitur pencarian, filter kategori, urutan waktu, dan penampil layar penuh sudah aktif. Unggah dokumentasi asli kelas melalui Ruang Pengelola untuk mulai mengisi arsip.</p>
          <div class="af-hero-actions">
            <a href="#people" class="af-btn af-btn--secondary">Lihat 32 Siswa Resmi ${ICONS.arrowRight}</a>
            <a href="#admin" class="af-btn af-btn--ghost">Buka Ruang Pengelola</a>
          </div>
        </div>
      `;
      return;
    }

    if (!filtered.length) {
      resultsEl.innerHTML = `
        <div class="af-empty-archive">
          <span class="af-mono">0 HASIL PENCARIAN</span>
          <h2 class="af-serif">Tidak ada dokumentasi yang cocok.</h2>
          <p>Coba kata kunci lain atau kembalikan semua filter ke awal.</p>
          <button type="button" class="af-btn af-btn--secondary" data-empty-reset>Tampilkan Semua Dokumentasi</button>
        </div>
      `;
      return;
    }

    resultsEl.innerHTML = filtered
      .map((m, idx) => {
        const isWide = filtered.length >= 4 && idx % 7 === 0;
        const mod = isWide ? 'af-grid-item--wide' : '';
        return `<div class="af-grid-item ${mod}">${renderPosterCard(m, { variant: isWide ? 'wide' : 'wall', eager: idx < 4 })}</div>`;
      })
      .join('');
  }

  const onInput = (e) => {
    if (e.target.matches('[data-filter-query]')) {
      state.query = e.target.value;
      renderResults();
    }
  };

  const onChange = (e) => {
    if (e.target.matches('[data-filter-year]')) { state.year = e.target.value; renderResults(); }
    if (e.target.matches('[data-filter-media]')) { state.mediaType = e.target.value; renderResults(); }
    if (e.target.matches('[data-filter-sort]')) { state.sort = e.target.value; renderResults(); }
  };

  const onClick = (e) => {
    const catBtn = e.target.closest('[data-filter-cat]');
    if (catBtn) {
      state.category = catBtn.dataset.filterCat;
      renderResults();
      return;
    }
    if (e.target.closest('[data-clear-person]')) {
      state.personId = 0;
      renderResults();
      return;
    }
    if (e.target.closest('[data-filter-reset]') || e.target.closest('[data-empty-reset]')) {
      state.query = '';
      state.category = 'all';
      state.year = 'all';
      state.mediaType = 'all';
      state.personId = 0;
      state.sort = 'curated';
      if (queryInput) queryInput.value = '';
      root.querySelectorAll('select').forEach((sel) => { sel.selectedIndex = 0; });
      renderResults();
      return;
    }
    const graphNode = e.target.closest('[data-graph-person]');
    if (graphNode) {
      state.personId = Number(graphNode.dataset.graphPerson);
      renderResults();
      resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const onGraphKey = (e) => {
    const graphNode = e.target.closest?.('[data-graph-person]');
    if (graphNode && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      state.personId = Number(graphNode.dataset.graphPerson);
      renderResults();
      resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const onRandom = () => {
    const picked = pickRandomMemory(memories);
    if (picked) onOpenMemory?.(picked.id, null, randomBtn);
  };

  root.addEventListener('input', onInput);
  root.addEventListener('change', onChange);
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onGraphKey);
  randomBtn?.addEventListener('click', onRandom);

  renderResults();

  return () => {
    root.removeEventListener('input', onInput);
    root.removeEventListener('change', onChange);
    root.removeEventListener('click', onClick);
    root.removeEventListener('keydown', onGraphKey);
    randomBtn?.removeEventListener('click', onRandom);
  };
}
