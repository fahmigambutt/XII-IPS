import {
  ICONS,
  escapeHTML as esc,
  initialsOf,
  safeImageURL,
  safePosition,
} from '../utils/dom.js';

export function renderPeopleView({ content, memories, messages = [] }) {
  const teacher = content.teacher || {};
  const teacherPhoto = safeImageURL(teacher.photo);
  const students = content.students || [];
  const withPhotoCount = students.filter((s) => safeImageURL(s.photo)).length;
  const messagesEnabled = content.settings?.messagesEnabled !== false;

  return `
    <section class="af-page-hero af-container" aria-labelledby="people-heading">
      <div>
        <span class="af-kicker">OUR PEOPLE · OFFICIAL CLASS ROSTER</span>
        <h1 id="people-heading" class="af-serif af-page-title">Wali Kelas & 32 Anggota XII IPS</h1>
        <p class="af-section-note">Seluruh nama sesuai daftar resmi kelas tanpa biodata atau kutipan karangan. Foto profil tampil segera setelah diunggah melalui Ruang Pengelola.</p>
      </div>
      <div class="af-page-hero-actions">
        ${
          messagesEnabled
            ? `<button type="button" class="af-btn af-btn--primary" data-open-compose>${ICONS.mail} <span>Tulis Pesan Anonim</span></button>`
            : ''
        }
      </div>
    </section>

    <section class="af-container af-people-teacher-wrap" data-reveal-section aria-label="Profil Wali Kelas">
      <article class="af-teacher-feature">
        <div class="af-teacher-feature-media">
          ${
            teacherPhoto
              ? `<button type="button" class="af-photo-zoom-btn" data-zoom-single="${esc(teacherPhoto)}" data-zoom-title="${esc(teacher.name)}" aria-label="Perbesar foto ${esc(teacher.name)}">
                  <img src="${esc(teacherPhoto)}" alt="${esc(teacher.name)}" style="object-position:${safePosition(teacher.position)}" />
                </button>`
              : `<div class="af-monogram-plate af-monogram-plate--lg" role="img" aria-label="Foto wali kelas belum ditambahkan">
                  <span class="af-serif">${esc(initialsOf(teacher.name))}</span>
                  <small class="af-mono">FOTO BELUM DITAMBAHKAN</small>
                </div>`
          }
        </div>
        <div class="af-teacher-feature-body">
          <span class="af-kicker">WALI KELAS</span>
          <h2 class="af-serif">${esc(teacher.name || 'Perdini Adma Sari, S.Pd.')}</h2>
          <p class="af-mono af-accent-text">${esc(teacher.subject || 'XII IPS · Pembimbing Angkatan')}</p>
          ${
            teacher.message
              ? `<blockquote class="af-quote">${esc(teacher.message).replace(/\n/g, '<br>')}</blockquote>`
              : `<p class="af-muted-note">Pesan dan kesan wali kelas belum ditambahkan.</p>`
          }
          ${teacher.note ? `<p class="af-teacher-note">${esc(teacher.note)}</p>` : ''}
        </div>
      </article>
    </section>

    <section class="af-container af-roster-section" data-people-root aria-labelledby="roster-heading">
      <header class="af-section-head">
        <div>
          <span class="af-kicker">CLASS MEMBERS · 01 — 32</span>
          <h2 id="roster-heading" class="af-serif af-section-title">Daftar Anggota Kelas</h2>
        </div>
        <div class="af-roster-controls">
          <div class="af-search-box af-search-box--compact">
            ${ICONS.search}
            <label class="sr-only" for="people-search">Cari nama anggota kelas</label>
            <input id="people-search" type="search" placeholder="Cari dari 32 nama…" autocomplete="off" data-people-query />
          </div>
          <span class="af-mono">${withPhotoCount} / ${students.length} foto terisi</span>
        </div>
      </header>

      <div class="af-roster-grid" data-people-grid>
        ${renderStudentCards(students, memories, messagesEnabled)}
      </div>
    </section>

    <section class="af-container af-letters-section" id="letters" data-reveal-section aria-labelledby="letters-heading">
      <header class="af-section-head">
        <div>
          <span class="af-kicker">ANONYMOUS MESSAGES · MODERATED</span>
          <h2 id="letters-heading" class="af-serif af-section-title">Kata-Kata yang Tinggal</h2>
          <p class="af-section-note">Pesan dikirim tanpa identitas pengirim dan ditinjau admin sebelum dipublikasikan.</p>
        </div>
        ${
          messagesEnabled
            ? `<button type="button" class="af-btn af-btn--secondary" data-open-compose>${ICONS.mail} <span>Kirim Surat Baru</span></button>`
            : '<span class="af-mono">PENGIRIMAN PESAN DINONAKTIFKAN</span>'
        }
      </header>

      ${
        messages.length
          ? `<div class="af-letters-grid">
              ${messages
                .map(
                  (m) => `
                <blockquote class="af-letter-card">
                  <header>
                    <span class="af-mono">UNTUK ${esc(m.recipientName || students.find((s) => s.id === m.recipientId)?.name || 'TEMAN KELAS')}</span>
                  </header>
                  <p>${esc(m.body)}</p>
                  <footer class="af-mono">— seseorang dari cerita ini</footer>
                </blockquote>
              `,
                )
                .join('')}
            </div>`
          : `<div class="af-honest-panel">
              <p class="af-mono">BELUM ADA SURAT YANG DIPUBLIKASIKAN</p>
              <p>Jadilah yang pertama menuliskan pesan baik untuk salah satu dari 32 anggota kelas XII IPS.</p>
            </div>`
      }
    </section>
  `;
}

function renderStudentCards(students, memories, messagesEnabled) {
  if (!students.length) {
    return `<p class="af-muted-note">Nama tidak ditemukan dalam daftar 32 anggota kelas.</p>`;
  }
  return students
    .map((student) => {
      const photo = safeImageURL(student.photo);
      const taggedCount = memories.filter((m) => (m.people || []).includes(Number(student.id))).length;
      return `
        <article class="af-person-card" data-tilt-card>
          <div class="af-person-media">
            ${
              photo
                ? `<button
                    type="button"
                    class="af-photo-zoom-btn"
                    data-zoom-single="${esc(photo)}"
                    data-zoom-title="${esc(student.name)}"
                    data-zoom-caption="${esc(student.description || '')}"
                    aria-label="Perbesar foto ${esc(student.name)}"
                  >
                    <img src="${esc(photo)}" alt="${esc(student.name)}" loading="lazy" decoding="async" style="object-position:${safePosition(student.position)}" />
                  </button>`
                : `<div class="af-person-placeholder" role="img" aria-label="Foto ${esc(student.name)} belum ditambahkan">
                    <span class="af-mono af-person-index">${String(student.id).padStart(2, '0')}</span>
                    <strong class="af-serif">${esc(initialsOf(student.name))}</strong>
                    <small class="af-mono">FOTO BELUM DIUNGGAH</small>
                  </div>`
            }
          </div>
          <div class="af-person-body">
            <div class="af-person-head">
              <span class="af-mono">#${String(student.id).padStart(2, '0')}</span>
              ${taggedCount ? `<a href="#archive" class="af-mono af-person-tag" data-filter-person-jump="${student.id}">${taggedCount} frame ↗</a>` : ''}
            </div>
            <h3>${esc(student.name)}</h3>
            ${student.description ? `<p>${esc(student.description)}</p>` : ''}
            ${
              messagesEnabled
                ? `<button type="button" class="af-person-letter" data-open-compose="${student.id}">Kirim surat →</button>`
                : ''
            }
          </div>
        </article>
      `;
    })
    .join('');
}

export function mountPeopleController(container, { content, memories }) {
  const root = container.querySelector('[data-people-root]');
  if (!root) return () => {};
  const input = root.querySelector('[data-people-query]');
  const grid = root.querySelector('[data-people-grid]');
  const messagesEnabled = content.settings?.messagesEnabled !== false;

  const onInput = () => {
    const q = String(input.value || '').trim().toLowerCase();
    const filtered = (content.students || []).filter((s) => s.name.toLowerCase().includes(q));
    grid.innerHTML = renderStudentCards(filtered, memories, messagesEnabled);
  };

  input?.addEventListener('input', onInput);
  return () => input?.removeEventListener('input', onInput);
}
