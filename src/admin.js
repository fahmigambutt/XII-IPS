import './admin.css';
import { CATEGORIES, normalizeContent } from '../server/content-model.js';
import { inspectVideoFile, preparePhoto } from './image-upload.js';

const escapeHtml = (value = '') =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const clone = (value) => structuredClone(value);

const MENU = [
  ['overview', 'Ringkasan'],
  ['identity', 'Identitas & Hero'],
  ['memories', 'Dokumentasi & Video'],
  ['teacher', 'Wali Kelas'],
  ['students', '32 Anggota Kelas'],
  ['messages', 'Surat Anonim'],
  ['settings', 'Pemutaran & Akun'],
  ['backup', 'Backup & Restore'],
];

const mediaSource = (value) => (/^(\/uploads\/|blob:)/.test(String(value || '')) ? value : '');
const asDate = (value) => (value ? new Date(value).toLocaleString('id-ID') : '');

/** Real same-origin administration for XII — After the Frame; all mutations enforce session CSRF. */
export async function mountAdmin(container, { onExit = () => {}, onSaved = () => {} } = {}) {
  const abort = new AbortController();
  let disposed = false;
  let csrfToken = '';
  let username = '';
  let content;
  let draft;
  let messages = [];
  let section = 'overview';
  let studentId = 1;
  let memoryId = '';
  let search = '';
  let memoryFilter = 'all';
  let messageFilter = 'all';
  let messageSearch = '';
  let dirty = false;
  let busy = false;
  let uploading = 0;
  let notice = '';
  let noticeError = false;
  const objectUrls = new Set();

  async function api(url, options = {}) {
    const { body, ...rest } = options;
    const isForm = body instanceof FormData;
    let response;
    try {
      response = await fetch(url, {
        ...rest,
        credentials: 'same-origin',
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(30000)]),
        headers: {
          Accept: 'application/json',
          ...(!isForm && body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
          ...options.headers,
        },
        ...(body !== undefined ? { body: isForm ? body : JSON.stringify(body) } : {}),
      });
    } catch (error) {
      if (abort.signal.aborted) throw error;
      throw new Error(
        error.name === 'TimeoutError'
          ? 'Server terlalu lama merespons. Coba lagi.'
          : 'Koneksi ke server terputus. Periksa koneksi internet lalu coba lagi.',
      );
    }
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error('Layanan data belum tersedia. Silakan coba lagi setelah server terhubung.');
    }
    const data = await response.json().catch(() => {
      throw new Error('Respons server tidak dapat dibaca. Coba lagi.');
    });
    if (!response.ok) {
      const error = new Error(data.error || data.message || `Permintaan gagal (${response.status}).`);
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function inform(message, error = false) {
    notice = message;
    noticeError = error;
    const target = container.querySelector('[data-admin-notice]');
    if (target) {
      target.textContent = message;
      target.classList.toggle('is-error', error);
      target.hidden = !message;
    }
  }

  function canLeave() {
    if ((dirty || uploading) && !confirm('Ada perubahan atau unggahan yang belum disimpan. Keluar dan abaikan perubahan?')) {
      return false;
    }
    dirty = false;
    return true;
  }

  function beforeUnload(event) {
    if (!dirty && !uploading) return;
    event.preventDefault();
    event.returnValue = '';
  }

  const getPath = (path) => path.split('.').reduce((obj, key) => obj?.[key], draft);

  function setPath(path, value) {
    const keys = path.split('.');
    const key = keys.pop();
    const object = keys.reduce((obj, item) => obj[item], draft);
    object[key] = value;
    dirty = true;
    container.querySelectorAll('[data-unsaved]').forEach((el) => {
      el.textContent = 'Perubahan belum disimpan';
    });
  }

  function field(label, path, { type = 'text', textarea = false, max = 500, required = false, help = '', placeholder = '' } = {}) {
    const value = getPath(path) ?? '';
    const id = `admin-${path.replaceAll('.', '-')}`;
    return `
      <label class="ad-field" for="${id}">
        <span>${escapeHtml(label)}</span>
        ${
          textarea
            ? `<textarea id="${id}" aria-label="${escapeHtml(label)}" ${help ? `aria-describedby="${id}-help"` : ''} data-path="${path}" rows="4" maxlength="${max}" placeholder="${escapeHtml(placeholder)}" ${required ? 'required' : ''}>${escapeHtml(value)}</textarea>`
            : `<input id="${id}" aria-label="${escapeHtml(label)}" ${help ? `aria-describedby="${id}-help"` : ''} data-path="${path}" type="${type}" value="${escapeHtml(value)}" maxlength="${max}" placeholder="${escapeHtml(placeholder)}" ${required ? 'required' : ''} />`
        }
        ${help ? `<small id="${id}-help">${escapeHtml(help)}</small>` : ''}
      </label>
    `;
  }

  function select(label, path, options) {
    return `
      <label class="ad-field">
        <span>${escapeHtml(label)}</span>
        <select aria-label="${escapeHtml(label)}" data-path="${path}">
          ${options.map(([value, text]) => `<option value="${escapeHtml(value)}" ${String(getPath(path)) === String(value) ? 'selected' : ''}>${escapeHtml(text)}</option>`).join('')}
        </select>
      </label>
    `;
  }

  function checkbox(label, path, help = '') {
    return `
      <label class="ad-check">
        <input type="checkbox" data-path="${path}" ${getPath(path) ? 'checked' : ''} />
        <span>${escapeHtml(label)}${help ? `<small>${escapeHtml(help)}</small>` : ''}</span>
      </label>
    `;
  }

  function photoEditor(path, positionPath, { landscape = false, audio = false, ratioPath = '' } = {}) {
    const source = getPath(path) || '';
    const position = positionPath ? getPath(positionPath) || '50% 50%' : '50% 50%';
    const coords = position.split(' ').map((v) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : 50));
    return `
      <div class="ad-photo-editor">
        ${
          audio
            ? source
              ? `<audio controls src="${escapeHtml(mediaSource(source))}"></audio>`
              : '<div class="ad-muted">Belum ada musik latar yang diunggah.</div>'
            : `<div class="ad-photo ${landscape ? 'is-landscape' : ''}" data-photo-preview="${path}">
                ${
                  mediaSource(source)
                    ? `<img src="${escapeHtml(mediaSource(source))}" alt="Preview foto" style="object-position:${escapeHtml(position)}" />`
                    : '<span aria-hidden="true">▧</span><small>Foto belum diunggah</small>'
                }
              </div>`
        }
        <div class="ad-photo-actions">
          <label class="ad-button ad-secondary ad-upload">
            ${source ? 'Ganti' : 'Unggah'} ${audio ? 'audio' : 'foto'}
            <input
              type="file"
              accept="${audio ? 'audio/mpeg,audio/wav,audio/ogg' : 'image/jpeg,image/png,image/webp'}"
              data-upload="${path}"
              ${ratioPath ? `data-ratio-path="${ratioPath}"` : ''}
              class="ad-file-input"
            />
          </label>
          ${source ? `<button type="button" class="ad-text-button ad-danger" data-remove-media="${path}">Hapus ${audio ? 'audio' : 'foto'}</button>` : ''}
        </div>
        ${
          positionPath
            ? `<fieldset class="ad-crop">
                <legend>Titik fokus wajah / objek</legend>
                <label>Horizontal <input aria-label="Posisi horizontal foto" type="range" min="0" max="100" value="${coords[0]}" data-crop="${positionPath}" data-axis="0" data-image="${path}" /></label>
                <label>Vertikal <input aria-label="Posisi vertikal foto" type="range" min="0" max="100" value="${coords[1]}" data-crop="${positionPath}" data-axis="1" data-image="${path}" /></label>
              </fieldset>`
            : ''
        }
        <small class="ad-muted">${audio ? 'MP3, WAV, atau OGG berizin (maks. 4 MB pada D1 / 12 MB dengan R2).' : 'JPG, PNG, atau WebP (dioptimalkan otomatis ke WebP tanpa EXIF).'}</small>
      </div>
    `;
  }

  function videoEditor(videoPath, posterPath, ratioPath) {
    const source = getPath(videoPath) || '';
    return `
      <div class="ad-photo-editor">
        ${
          mediaSource(source)
            ? `<div class="ad-video-preview"><video controls playsinline preload="metadata" src="${escapeHtml(mediaSource(source))}"></video></div>`
            : '<div class="ad-muted">Opsional: lampirkan rekaman video asli kelas (MP4 H.264 atau WebM).</div>'
        }
        <div class="ad-photo-actions">
          <label class="ad-button ad-secondary ad-upload">
            ${source ? 'Ganti video' : 'Unggah video (MP4/WebM)'}
            <input
              type="file"
              accept="video/mp4,video/webm"
              data-upload-video="${videoPath}"
              data-poster-path="${posterPath}"
              data-ratio-path="${ratioPath}"
              class="ad-file-input"
            />
          </label>
          ${source ? `<button type="button" class="ad-text-button ad-danger" data-remove-media="${videoPath}">Hapus video</button>` : ''}
        </div>
        <small class="ad-muted">Maks. 4 MB pada penyimpanan D1 standar, atau hingga 12 MB pada Express / R2. Poster frame diambil otomatis dari video bila foto poster belum diisi.</small>
      </div>
    `;
  }

  const actionsBar = () => `
    <div class="ad-form-actions">
      <button type="submit" class="ad-button" ${busy || uploading ? 'disabled' : ''}>${busy ? 'Menyimpan…' : 'Simpan perubahan'}</button>
      <button type="button" class="ad-button ad-secondary" data-action="preview">Preview</button>
      <button type="button" class="ad-text-button" data-action="cancel">Batalkan perubahan</button>
      <small class="ad-muted" data-unsaved>${dirty ? 'Perubahan belum disimpan' : 'Tersimpan di database'}</small>
    </div>
  `;

  function renderLogin() {
    if (disposed) return;
    container.innerHTML = `
      <div class="admin-app ad-login">
        <button type="button" class="ad-back" data-action="exit">← Kembali ke arsip publik</button>
        <div class="ad-login-intro">
          <span class="ad-eyebrow">XII — AFTER THE FRAME</span>
          <h1>Ruang Kurasi &<br><em>Dokumentasi Kelas.</em></h1>
          <p>Kelola foto dan video asli kelas XII IPS, atur koleksi streaming, tandai 32 anggota resmi, dan moderasi surat anonim dalam satu studio terintegrasi.</p>
        </div>
        <section class="ad-login-card">
          <span class="ad-eyebrow">ADMIN STUDIO</span>
          <h2>Masuk Pengelola</h2>
          <p class="ad-muted">Gunakan akun admin yang terdaftar di server.</p>
          <div data-admin-notice role="status" aria-live="polite" class="ad-notice ${noticeError ? 'is-error' : ''}" ${notice ? '' : 'hidden'}>${escapeHtml(notice)}</div>
          <form data-admin-login>
            <label class="ad-field"><span>Username</span><input name="username" autocomplete="username" required maxlength="80" /></label>
            <label class="ad-field">
              <span>Password</span>
              <span class="ad-password">
                <input id="admin-password" aria-label="Password" name="password" type="password" autocomplete="current-password" required maxlength="256" />
                <button type="button" data-action="show-password" aria-label="Tampilkan password">Lihat</button>
              </span>
            </label>
            <button class="ad-button" type="submit" ${busy ? 'disabled' : ''}>${busy ? 'Memeriksa…' : 'Masuk Studio ↗'}</button>
          </form>
          <p class="ad-muted">ID dan password dapat diganti melalui menu Pemutaran & Akun setelah masuk.</p>
        </section>
      </div>
    `;
  }

  function overviewPanel() {
    const publishedCount = draft.memories.filter((m) => m.published !== false).length;
    const videoCount = draft.memories.filter((m) => m.video).length;
    const draftCount = draft.memories.filter((m) => m.published === false).length;
    const cards = [
      [draft.students.length, 'Anggota resmi'],
      [draft.students.filter((s) => s.photo).length, 'Foto siswa terisi'],
      [publishedCount, 'Dokumentasi publik'],
      [videoCount, 'Rekaman video'],
      [draftCount, 'Draft / privat'],
      [messages.filter((m) => m.status === 'pending').length, 'Pesan menunggu moderasi'],
    ];

    return `
      <div class="ad-welcome">
        <div>
          <span class="ad-eyebrow">THE INFINITE MEMORY EXPERIENCE</span>
          <h2>Studio Arsip Autentik XII IPS</h2>
          <p>Setiap perubahan yang disimpan langsung memperbarui homepage, koleksi streaming, halaman Archive, Memory Cinema, dan profil 32 siswa tanpa membangun ulang kode.</p>
          <div class="ad-photo-actions">
            <button type="button" class="ad-button" data-section="memories">Kelola Dokumentasi & Video ↗</button>
            <button type="button" class="ad-button ad-secondary" data-section="students">Lengkapi 32 Siswa</button>
            <button type="button" class="ad-button ad-secondary" data-section="messages">Moderasi Surat (${messages.filter((m) => m.status === 'pending').length})</button>
          </div>
        </div>
        <div class="ad-mini-cover">
          <small>${escapeHtml(draft.experience.tagline)}</small>
          <strong>${escapeHtml(draft.cover.title)} — ${escapeHtml(draft.experience.title)}</strong>
          <span class="ad-muted">${escapeHtml(draft.cover.year)}</span>
        </div>
      </div>

      <div class="ad-stats">
        ${cards.map(([n, label]) => `<article><strong>${n}</strong><span>${label}</span></article>`).join('')}
      </div>

      <div class="ad-panel">
        <h3>Piagam Keaslian & Privasi</h3>
        <p class="ad-muted">Unggah hanya dokumentasi kelas yang asli dan memiliki izin publikasi. Metadata EXIF/GPS dihapus otomatis saat foto dikonversi ke WebP. Nonaktifkan centang Publikasi pada dokumentasi apabila izin masih ditinjau.</p>
      </div>
    `;
  }

  function identityPanel() {
    return `
      <form data-admin-save>
        <div class="ad-editor-grid">
          <div class="ad-panel">
            <h3>Identitas Kelas & Pengalaman</h3>
            ${field('Nama Kelas / Edisi', 'cover.title', { required: true, max: 100 })}
            ${field('Tahun Angkatan', 'cover.year', { required: true, max: 50 })}
            ${field('Judul Pengalaman Utama', 'experience.title', { required: true, max: 80 })}
            ${field('Subjudul Pengalaman', 'experience.subtitle', { max: 160 })}
            ${field('Tagline Utama', 'experience.tagline', { max: 200 })}
            ${field('Tagline Sampul / Edisi', 'cover.tagline', { max: 200 })}
            ${field('Deskripsi Tentang Arsip (Hero & About)', 'experience.about', { textarea: true, max: 2000 })}
            ${checkbox('Tampilkan Opening Intro sinematik (dapat dilewati pengunjung)', 'experience.introEnabled')}
          </div>

          <div class="ad-panel">
            <h3>Visual Hero & Penutup (Final Cut)</h3>
            <span class="ad-eyebrow">GAMBAR SAMPUL HERO (OPSIONAL)</span>
            ${photoEditor('cover.image', null, { landscape: true })}
            <hr style="border:0;border-top:1px solid var(--border-subtle);width:100%" />
            ${field('Judul Penutup (Final Cut)', 'experience.finalTitle', { max: 200 })}
            ${field('Pesan Penutup / Perpisahan Kelas', 'farewell.text', { textarea: true, max: 4000, help: 'Gunakan pesan asli yang disepakati kelas.' })}
            ${field('Kredit Pembuat & Kurator Arsip', 'experience.credits', { max: 600 })}
            <span class="ad-eyebrow">FOTO PENUTUP FINAL CUT (OPSIONAL)</span>
            ${photoEditor('farewell.photo', 'farewell.position', { landscape: true })}
          </div>
        </div>
        ${actionsBar()}
      </form>
    `;
  }

  function teacherPanel() {
    return `
      <form data-admin-save>
        <div class="ad-editor-grid">
          <div class="ad-panel">
            <h3>Profil Wali Kelas</h3>
            ${field('Nama lengkap', 'teacher.name', { required: true, max: 120 })}
            ${field('Mata pelajaran / peran', 'teacher.subject', { max: 150 })}
            ${field('Pesan untuk kelas', 'teacher.message', { textarea: true, max: 4000 })}
            ${field('Catatan tambahan', 'teacher.note', { textarea: true, max: 2000 })}
          </div>
          <div class="ad-panel">
            <h3>Foto Wali Kelas</h3>
            ${photoEditor('teacher.photo', 'teacher.position')}
          </div>
        </div>
        ${actionsBar()}
      </form>
    `;
  }

  function studentsPanel() {
    const index = Math.max(0, draft.students.findIndex((s) => Number(s.id) === Number(studentId)));
    const selected = draft.students[index];
    const filtered = draft.students.filter((s) => s.name.toLocaleLowerCase('id').includes(search.toLocaleLowerCase('id')));

    return `
      <div class="ad-student-grid">
        <section class="ad-panel ad-student-list">
          <label class="ad-field">
            <span>Cari dari 32 siswa resmi</span>
            <input type="search" data-student-search value="${escapeHtml(search)}" placeholder="Ketik nama…" autocomplete="off" />
          </label>
          <div data-student-results>${renderStudentList(filtered, selected.id)}</div>
        </section>

        <form data-admin-save>
          <div class="ad-panel">
            <div class="ad-section-head">
              <h3>Anggota #${String(selected.id).padStart(2, '0')}</h3>
              <span class="ad-badge">${selected.photo ? 'Foto terisi' : 'Belum ada foto'}</span>
            </div>
            <div class="ad-profile-grid">
              ${photoEditor(`students.${index}.photo`, `students.${index}.position`)}
              <div style="display:flex;flex-direction:column;gap:1rem">
                ${field('Nama lengkap resmi', `students.${index}.name`, { required: true, max: 120, help: 'Perubahan nama resmi akan meminta konfirmasi sebelum disimpan.' })}
                ${field('Deskripsi / catatan singkat yang disetujui', `students.${index}.description`, { textarea: true, max: 1000, help: 'Jangan mengarang biodata atau informasi pribadi sensitif.' })}
              </div>
            </div>
          </div>
          ${actionsBar()}
        </form>
      </div>
    `;
  }

  function renderStudentList(list, activeId) {
    return list.length
      ? list
          .map(
            (s) => `
          <button type="button" class="ad-student-item ${s.id === activeId ? 'is-active' : ''}" data-student="${s.id}">
            <span class="af-mono">${String(s.id).padStart(2, '0')}</span>
            <strong>${escapeHtml(s.name)}</strong>
            <small>${s.photo ? '●' : '○'}</small>
          </button>
        `,
          )
          .join('')
      : '<p class="ad-muted">Nama tidak ditemukan.</p>';
  }

  function memoriesPanel() {
    const indexed = draft.memories
      .map((m, index) => ({ ...m, index }))
      .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));

    const visibleList = indexed.filter((m) => {
      if (memoryFilter === 'published') return m.published !== false;
      if (memoryFilter === 'draft') return m.published === false;
      if (memoryFilter === 'featured') return Boolean(m.featured);
      if (memoryFilter === 'video') return Boolean(m.video);
      return true;
    });

    let selected = indexed.find((m) => String(m.id) === String(memoryId)) || visibleList[0] || indexed[0];
    if (selected) memoryId = selected.id;

    const categoryOptions = CATEGORIES.map((c) => [c.id, c.label]);

    return `
      <div class="ad-gallery-tools">
        <button type="button" class="ad-button" data-action="add-memory">+ Dokumentasi Baru</button>
        <label class="ad-button ad-secondary ad-upload">
          Unggah Banyak Foto
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple data-bulk-upload class="ad-file-input" />
        </label>
        <label class="ad-button ad-secondary ad-upload">
          + Unggah Video Baru
          <input type="file" accept="video/mp4,video/webm" data-new-video-upload class="ad-file-input" />
        </label>
        <select aria-label="Filter daftar dokumentasi" data-memory-filter style="min-height:44px;background:var(--color-obsidian);color:var(--color-ivory);border:1px solid var(--border-subtle);padding:0 0.75rem;border-radius:3px">
          ${[
            ['all', `Semua (${indexed.length})`],
            ['published', 'Publik'],
            ['draft', 'Draft / Privat'],
            ['featured', 'Featured'],
            ['video', 'Video'],
          ]
            .map(([v, label]) => `<option value="${v}" ${memoryFilter === v ? 'selected' : ''}>${label}</option>`)
            .join('')}
        </select>
      </div>

      <div class="ad-student-grid">
        <section class="ad-panel ad-memory-list">
          ${
            visibleList.length
              ? visibleList
                  .map(
                    (m) => `
                <button type="button" class="ad-memory-item ${String(m.id) === String(memoryId) ? 'is-active' : ''}" data-memory="${escapeHtml(m.id)}">
                  ${
                    mediaSource(m.photo || m.thumb)
                      ? `<img src="${escapeHtml(mediaSource(m.photo || m.thumb))}" alt="" loading="lazy" />`
                      : `<span class="ad-memory-empty">${m.video ? '▶' : '▧'}</span>`
                  }
                  <span>
                    <small class="ad-eyebrow">${escapeHtml(m.category || 'everyday')}${m.published === false ? ' · DRAFT' : ''}</small>
                    <strong style="display:block">${escapeHtml(m.title || m.caption || 'Tanpa judul')}</strong>
                  </span>
                </button>
              `,
                  )
                  .join('')
              : '<p class="ad-muted">Belum ada dokumentasi pada filter ini. Klik "+ Dokumentasi Baru" atau "Unggah Banyak Foto".</p>'
          }
        </section>

        ${
          selected
            ? `<form data-admin-save>
                <div class="ad-panel">
                  <div class="ad-section-head">
                    <h3>Edit Dokumentasi</h3>
                    <div class="ad-order">
                      <button type="button" class="ad-button ad-secondary" data-action="memory-up" aria-label="Naikkan urutan">↑</button>
                      <button type="button" class="ad-button ad-secondary" data-action="memory-down" aria-label="Turunkan urutan">↓</button>
                      <button type="button" class="ad-text-button ad-danger" data-action="delete-memory">Hapus</button>
                    </div>
                  </div>

                  <div class="ad-editor-grid">
                    <div>
                      <span class="ad-eyebrow">FOTO UTAMA / POSTER VIDEO</span>
                      ${photoEditor(`memories.${selected.index}.photo`, `memories.${selected.index}.position`, { landscape: true, ratioPath: `memories.${selected.index}.ratio` })}
                    </div>
                    <div>
                      <span class="ad-eyebrow">REKAMAN VIDEO (OPSIONAL)</span>
                      ${videoEditor(`memories.${selected.index}.video`, `memories.${selected.index}.photo`, `memories.${selected.index}.ratio`)}
                    </div>
                  </div>

                  <div class="ad-two-columns">
                    ${field('Judul Dokumentasi', `memories.${selected.index}.title`, { max: 140, placeholder: 'Mis. Hari terakhir ujian praktik' })}
                    ${select('Koleksi / Kategori', `memories.${selected.index}.category`, categoryOptions)}
                  </div>

                  <div class="ad-two-columns">
                    ${field('Tanggal Terverifikasi (opsional)', `memories.${selected.index}.date`, { type: 'date', help: 'Digunakan pada Memory Timeline jika terisi.' })}
                    ${field('Teks Alternatif Aksesibilitas (Alt)', `memories.${selected.index}.alt`, { max: 300, placeholder: 'Deskripsi singkat isi foto untuk pembaca layar' })}
                  </div>

                  ${field('Caption Singkat', `memories.${selected.index}.caption`, { max: 400 })}
                  ${field('Cerita / Konteks Faktual', `memories.${selected.index}.description`, { textarea: true, max: 2000 })}

                  <div class="ad-two-columns">
                    ${checkbox('Jadikan Featured Memory (Sorotan Utama)', `memories.${selected.index}.featured`, 'Ditampilkan pada Featured Collection atau Hero.')}
                    ${checkbox('Izin Publikasi Terverifikasi (Tampilkan ke Publik)', `memories.${selected.index}.published`, 'Matikan jika ingin menyimpan sebagai draft privat.')}
                  </div>

                  <div class="ad-field">
                    <span>Tandai Anggota Kelas dalam Dokumentasi (${(selected.people || []).length} dipilih)</span>
                    <div class="ad-people-picker">
                      ${draft.students
                        .map((s) => {
                          const checked = (selected.people || []).includes(Number(s.id));
                          return `
                            <label class="ad-person-tag-item">
                              <input type="checkbox" data-memory-person="${s.id}" data-memory-index="${selected.index}" ${checked ? 'checked' : ''} />
                              <span>${String(s.id).padStart(2, '0')} · ${escapeHtml(s.name)}</span>
                            </label>
                          `;
                        })
                        .join('')}
                    </div>
                    <small>Menghubungkan dokumentasi ke filter anggota dan Memory Relationship Graph secara faktual.</small>
                  </div>
                </div>
                ${actionsBar()}
              </form>`
            : `<form data-admin-save>
                <div class="ad-panel">
                  <h3>Arsip Dokumentasi Masih Kosong</h3>
                  <p class="ad-muted">Unggah foto atau video asli kelas menggunakan tombol di atas, lalu klik Simpan perubahan untuk menerbitkannya ke website.</p>
                </div>
                ${actionsBar()}
              </form>`
        }
      </div>
    `;
  }

  function messagesPanel() {
    const filtered = messages.filter(
      (m) =>
        (messageFilter === 'all' || m.status === messageFilter) &&
        `${m.recipientName || draft.students.find((s) => Number(s.id) === Number(m.recipientId))?.name || ''} ${m.body}`
          .toLowerCase()
          .includes(messageSearch.toLowerCase()),
    );
    const statusName = { pending: 'Menunggu', approved: 'Disetujui', hidden: 'Disembunyikan', rejected: 'Ditolak' };

    return `
      <div class="ad-panel">
        <div class="ad-two-columns">
          <label class="ad-field">
            <span>Cari penerima / isi surat</span>
            <input type="search" data-message-search value="${escapeHtml(messageSearch)}" placeholder="Cari pesan…" />
          </label>
          <label class="ad-field">
            <span>Status moderasi</span>
            <select data-message-filter>
              ${[
                ['all', 'Semua pesan'],
                ['pending', 'Menunggu moderasi'],
                ['approved', 'Disetujui'],
                ['hidden', 'Disembunyikan'],
                ['rejected', 'Ditolak'],
              ]
                .map(([v, t]) => `<option value="${v}" ${messageFilter === v ? 'selected' : ''}>${t}</option>`)
                .join('')}
            </select>
          </label>
        </div>
        <div class="ad-section-head">
          <p class="ad-muted">${filtered.length} pesan ditampilkan · Pengirim tetap anonim</p>
          <button type="button" class="ad-text-button" data-action="refresh-messages">Muat ulang ↻</button>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:1rem" data-message-results>
        ${
          filtered.length
            ? filtered
                .map(
                  (m) => `
              <article class="ad-panel">
                <div class="ad-section-head">
                  <div>
                    <span class="ad-eyebrow">UNTUK ${escapeHtml(m.recipientName || draft.students.find((s) => Number(s.id) === Number(m.recipientId))?.name || 'Siswa')}</span>
                    <p class="ad-muted">${escapeHtml(asDate(m.createdAt))}</p>
                  </div>
                  <span class="ad-badge ad-status-${escapeHtml(m.status)}">${statusName[m.status] || escapeHtml(m.status)}</span>
                </div>
                <p>${escapeHtml(m.body)}</p>
                <div class="ad-message-actions">
                  ${[
                    ['approved', 'Setujui'],
                    ['hidden', 'Sembunyikan'],
                    ['rejected', 'Tolak'],
                  ]
                    .map(
                      ([status, label]) =>
                        `<button type="button" class="ad-button ad-secondary" data-moderate="${escapeHtml(m.id)}" data-status="${status}" ${m.status === status ? 'disabled' : ''}>${label}</button>`,
                    )
                    .join('')}
                  <button type="button" class="ad-text-button ad-danger" data-delete-message="${escapeHtml(m.id)}">Hapus permanen</button>
                </div>
              </article>
            `,
                )
                .join('')
            : '<div class="ad-panel"><p class="ad-muted">Belum ada pesan pada kategori ini.</p></div>'
        }
      </div>
    `;
  }

  function settingsPanel() {
    return `
      <form data-admin-save>
        <div class="ad-editor-grid">
          <section class="ad-panel">
            <h3>Adaptive Motion & Memory Cinema</h3>
            ${select('Profil kualitas visual & gerak', 'settings.quality', [
              ['high', 'High — WebGL atmosferik & perspektif 3D penuh'],
              ['balanced', 'Balanced — Direkomendasikan'],
              ['lite', 'Lite — Hemat daya, tanpa WebGL'],
            ])}
            ${checkbox('Partikel debu cahaya proyektor pada Hero', 'settings.particles')}
            ${checkbox('Terima pengiriman surat anonim baru', 'settings.messagesEnabled', 'Setiap pesan baru tetap masuk antrean moderasi.')}
            ${checkbox('Sediakan tombol audio & musik latar', 'settings.audioEnabled', 'Tidak pernah autoplay; hanya menyala atas klik pengunjung.')}
            <div class="ad-two-columns">
              <label class="ad-field">
                <span>Durasi default slide foto (detik)</span>
                <input type="number" min="2" max="20" step="1" data-path="settings.slideSeconds" value="${Number(draft.settings.slideSeconds) || 5}" />
              </label>
              <label class="ad-field">
                <span>Volume default audio (0–1)</span>
                <input type="range" min="0" max="1" step="0.05" data-path="settings.volume" value="${Number(draft.settings.volume) || 0.2}" />
              </label>
            </div>
          </section>

          <section class="ad-panel">
            <h3>Musik Latar Berizin (Opsional)</h3>
            ${photoEditor('settings.audioUrl', null, { audio: true })}
            <p class="ad-muted">Pastikan musik memiliki izin penggunaan. Digunakan secara opsional saat pengunjung menyalakan suara di header atau Memory Cinema.</p>
          </section>
        </div>
        ${actionsBar()}
      </form>

      <form class="ad-panel" data-admin-account>
        <span class="ad-eyebrow">KEAMANAN AKUN PENGELOLA</span>
        <h3>Ganti ID dan Password Admin</h3>
        <p class="ad-muted">Masukkan password saat ini untuk memperbarui kredensial. Seluruh sesi login perangkat lain akan diakhiri otomatis.</p>
        <div class="ad-two-columns">
          <label class="ad-field"><span>ID admin baru</span><input name="newUsername" aria-label="ID admin baru" autocomplete="username" spellcheck="false" value="${escapeHtml(username)}" required minlength="3" maxlength="80" pattern="[a-zA-Z0-9_.@\\-]{3,80}" /></label>
          <label class="ad-field"><span>Password saat ini</span><input name="currentPassword" aria-label="Password saat ini" type="password" autocomplete="current-password" required maxlength="256" /></label>
        </div>
        <div class="ad-two-columns">
          <label class="ad-field"><span>Password baru (12–256 karakter)</span><input name="newPassword" aria-label="Password baru" type="password" autocomplete="new-password" required minlength="12" maxlength="256" /></label>
          <label class="ad-field"><span>Ulangi password baru</span><input name="confirmPassword" aria-label="Ulangi password baru" type="password" autocomplete="new-password" required minlength="12" maxlength="256" /></label>
        </div>
        <p class="ad-muted" data-account-result role="status" aria-live="polite"></p>
        <div><button class="ad-button" type="submit">Simpan Kredensial Baru</button></div>
      </form>
    `;
  }

  function backupPanel() {
    return `
      <div class="ad-editor-grid">
        <section class="ad-panel">
          <span class="ad-eyebrow">CADANGAN ARSIP</span>
          <h3>Backup & Export JSON</h3>
          <p class="ad-muted">Unduh salinan lengkap berisi konfigurasi, daftar siswa, dokumentasi, pesan, serta berkas media terenkode.</p>
          <div class="ad-backup-buttons">
            <button type="button" class="ad-button" data-action="backup">Unduh Backup Lengkap ↓</button>
            <button type="button" class="ad-button ad-secondary" data-action="export-manifest">Export Media Manifest</button>
            <button type="button" class="ad-button ad-secondary" data-action="export-students">Export 32 Siswa</button>
            <button type="button" class="ad-button ad-secondary" data-action="export-messages">Export Pesan</button>
          </div>
        </section>

        <section class="ad-panel">
          <span class="ad-eyebrow">PEMULIHAN ARSIP</span>
          <h3>Restore dari Backup</h3>
          <p class="ad-muted">Mengganti seluruh konten dan pesan dengan isi berkas backup yang tervalidasi. Akun admin tidak berubah.</p>
          <label class="ad-field">
            <span>Pilih berkas backup JSON</span>
            <input type="file" accept="application/json,.json" data-restore-file />
          </label>
        </section>
      </div>
    `;
  }

  function render() {
    if (disposed || !draft) return;
    const title = MENU.find(([key]) => key === section)?.[1] || 'Studio';
    const panels = {
      overview: overviewPanel,
      identity: identityPanel,
      memories: memoriesPanel,
      teacher: teacherPanel,
      students: studentsPanel,
      messages: messagesPanel,
      settings: settingsPanel,
      backup: backupPanel,
    };

    container.innerHTML = `
      <div class="admin-app ad-shell">
        <aside class="ad-sidebar">
          <button type="button" class="ad-brand" data-action="exit">
            <span class="ad-brand-mark">XII</span>
            <span><strong>AFTER THE FRAME</strong><small>ADMIN CONTENT STUDIO</small></span>
          </button>
          <nav aria-label="Navigasi dashboard">
            ${MENU.map(
              ([key, label], index) => `
              <button type="button" data-section="${key}" class="${section === key ? 'is-active' : ''}" ${section === key ? 'aria-current="page"' : ''}>
                <span>${String(index + 1).padStart(2, '0')}</span>
                ${label}
                ${key === 'messages' && messages.some((m) => m.status === 'pending') ? '<i class="ad-dot"></i>' : ''}
              </button>
            `,
            ).join('')}
          </nav>
          <div class="ad-sidebar-footer">
            <span>Admin: <strong>${escapeHtml(username)}</strong></span>
            <button type="button" data-action="logout">Keluar Akun ↗</button>
            <button type="button" data-action="exit">← Lihat Website Publik</button>
          </div>
        </aside>

        <div class="ad-main">
          <header class="ad-header">
            <div>
              <span class="ad-eyebrow">XII IPS · ARCHIVE MANAGEMENT</span>
              <h1>${escapeHtml(title)}</h1>
            </div>
            <span class="ad-header-status"><span class="ad-dot"></span> Server Terhubung · v${draft.version}</span>
          </header>
          <div class="ad-content">
            <div data-admin-notice role="status" aria-live="polite" class="ad-notice ${noticeError ? 'is-error' : ''}" ${notice ? '' : 'hidden'}>${escapeHtml(notice)}</div>
            ${panels[section]()}
          </div>
          <footer class="ad-footer">XII — AFTER THE FRAME · Authentic Class Memory Studio</footer>
        </div>
      </div>
    `;
  }

  async function load() {
    const [data, messageData] = await Promise.all([api('/api/admin/content'), api('/api/admin/messages')]);
    content = normalizeContent(data.content || data);
    draft = clone(content);
    messages = messageData.messages || [];
    dirty = false;
    render();
  }

  async function save() {
    if (busy || uploading) return;
    const renamed = draft.students.filter((s) => s.name !== content.students.find((old) => old.id === s.id)?.name);
    if (renamed.length && !confirm(`Anda mengubah ${renamed.length} nama siswa resmi. Simpan perubahan nama ini?`)) return;
    busy = true;
    inform('Menyimpan perubahan ke server…');
    try {
      const saved = await api('/api/admin/content', { method: 'PUT', body: { content: draft } });
      content = normalizeContent(saved.content || saved);
      draft = clone(content);
      dirty = false;
      await onSaved(clone(content));
      inform('Perubahan berhasil disimpan dan dipublikasikan.');
    } finally {
      busy = false;
      render();
    }
  }

  async function uploadImageOrAudio(file, path, ratioPath = '') {
    if (!file) return;
    const isAudio = path === 'settings.audioUrl';
    if (file.size > 12 * 1024 * 1024) throw new Error('Ukuran berkas maksimal 12 MB.');
    uploading++;
    let previewUrl;
    if (!isAudio && file.type.startsWith('image/')) {
      previewUrl = URL.createObjectURL(file);
      objectUrls.add(previewUrl);
      const wrapper = container.querySelector(`[data-photo-preview="${path}"]`);
      if (wrapper) wrapper.innerHTML = `<img src="${escapeHtml(previewUrl)}" alt="Preview unggahan" />`;
    }
    inform('Mengunggah dan mengoptimalkan media…');
    try {
      const prepared = isAudio ? file : await preparePhoto(file);
      const form = new FormData();
      form.append('file', prepared);
      const result = await api('/api/admin/upload', { method: 'POST', body: form });
      setPath(path, result.url);
      if (ratioPath && prepared.ratio) setPath(ratioPath, prepared.ratio);
      inform('Media berhasil diunggah. Klik Simpan perubahan untuk menerbitkan.');
    } finally {
      uploading--;
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        objectUrls.delete(previewUrl);
      }
      render();
    }
  }

  async function uploadVideo(file, videoPath, posterPath, ratioPath) {
    if (!file) return;
    if (!['video/mp4', 'video/webm'].includes(file.type)) {
      throw new Error('Pilih video berformat MP4 atau WebM.');
    }
    if (file.size > 12 * 1024 * 1024) {
      throw new Error('Ukuran video maksimal 12 MB (atau 4 MB pada penyimpanan D1 tanpa R2).');
    }
    uploading++;
    inform('Mengunggah rekaman video kelas…');
    try {
      const form = new FormData();
      form.append('file', file);
      const result = await api('/api/admin/upload', { method: 'POST', body: form });
      setPath(videoPath, result.url);

      const meta = await inspectVideoFile(file);
      if (meta?.ratio && ratioPath) setPath(ratioPath, meta.ratio);
      if (meta?.posterFile && posterPath && !getPath(posterPath)) {
        const posterForm = new FormData();
        posterForm.append('file', meta.posterFile);
        const posterRes = await api('/api/admin/upload', { method: 'POST', body: posterForm }).catch(() => null);
        if (posterRes?.url) setPath(posterPath, posterRes.url);
      }
      inform('Video berhasil diunggah. Klik Simpan perubahan untuk menerbitkan.');
    } finally {
      uploading--;
      render();
    }
  }

  function createBlankMemory(overrides = {}) {
    const id = `mem-${crypto.randomUUID().slice(0, 8)}`;
    const maxOrder = draft.memories.reduce((max, m) => Math.max(max, Number(m.order) || 0), -1);
    return {
      id,
      title: '',
      description: '',
      caption: '',
      category: 'everyday',
      type: 'photo',
      photo: '',
      thumb: '',
      video: '',
      date: '',
      alt: '',
      position: '50% 50%',
      ratio: null,
      order: maxOrder + 1,
      featured: false,
      published: true,
      people: [],
      ...overrides,
    };
  }

  function downloadJSON(data, filename) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function showPreviewDialog() {
    container.querySelector('dialog')?.remove();
    const dialog = document.createElement('dialog');
    dialog.className = 'ad-preview-dialog';
    let body = '';
    if (section === 'identity') {
      body = `<p class="ad-eyebrow">${escapeHtml(draft.cover.title)} · ${escapeHtml(draft.cover.year)}</p><h3>${escapeHtml(draft.experience.title)}</h3><p class="ad-muted">${escapeHtml(draft.experience.tagline)}</p>${mediaSource(draft.cover.image) ? `<img src="${escapeHtml(mediaSource(draft.cover.image))}" alt="Sampul" />` : ''}<p>${escapeHtml(draft.experience.about)}</p>`;
    } else if (section === 'teacher' || section === 'students') {
      const person = section === 'teacher' ? draft.teacher : draft.students.find((s) => Number(s.id) === Number(studentId));
      body = `${mediaSource(person?.photo) ? `<img src="${escapeHtml(mediaSource(person.photo))}" alt="${escapeHtml(person.name)}" style="object-position:${escapeHtml(person.position || '50% 50%')}" />` : ''}<h3>${escapeHtml(person?.name || '')}</h3><p class="ad-muted">${escapeHtml(person?.subject || person?.description || '')}</p><p>${escapeHtml(person?.message || '')}</p>`;
    } else if (section === 'memories') {
      const m = draft.memories.find((item) => String(item.id) === String(memoryId));
      body = m
        ? `${mediaSource(m.photo) ? `<img src="${escapeHtml(mediaSource(m.photo))}" alt="${escapeHtml(m.alt || m.title)}" />` : ''}<h3>${escapeHtml(m.title || m.caption || 'Tanpa judul')}</h3><p class="ad-muted">${escapeHtml(m.category)} · ${escapeHtml(m.date || 'Tanpa tanggal')}</p><p>${escapeHtml(m.description || m.caption || '')}</p>`
        : '<p class="ad-muted">Belum ada dokumentasi dipilih.</p>';
    } else {
      body = `<p>Kualitas gerak: <strong>${escapeHtml(draft.settings.quality)}</strong> · Durasi slide: <strong>${draft.settings.slideSeconds} detik</strong>.</p>`;
    }
    dialog.innerHTML = `<div class="ad-section-head"><span class="ad-eyebrow">PRATINJAU DRAFT</span><button type="button" class="ad-button ad-secondary" data-close-preview>Tutup ×</button></div><div style="margin-top:1rem">${body}</div>`;
    container.append(dialog);
    dialog.showModal();
    dialog.querySelector('[data-close-preview]').onclick = () => dialog.close();
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  }

  async function onClick(event) {
    const el = event.target.closest('button,[data-section]');
    if (!el) return;
    const action = el.dataset.action;
    try {
      if (el.dataset.section) { section = el.dataset.section; notice = ''; render(); return; }
      if (el.dataset.student) { studentId = Number(el.dataset.student); render(); return; }
      if (el.dataset.memory) { memoryId = el.dataset.memory; render(); return; }
      if (el.dataset.removeMedia) {
        if (confirm('Hapus berkas media ini dari entri?')) {
          setPath(el.dataset.removeMedia, '');
          render();
        }
        return;
      }
      if (el.dataset.moderate) {
        await api(`/api/admin/messages/${encodeURIComponent(el.dataset.moderate)}`, { method: 'PATCH', body: { status: el.dataset.status } });
        messages = (await api('/api/admin/messages')).messages;
        inform('Status pesan diperbarui.');
        await onSaved(clone(content));
        render();
        return;
      }
      if (el.dataset.deleteMessage) {
        if (!confirm('Hapus pesan ini secara permanen?')) return;
        await api(`/api/admin/messages/${encodeURIComponent(el.dataset.deleteMessage)}`, { method: 'DELETE' });
        messages = messages.filter((m) => String(m.id) !== el.dataset.deleteMessage);
        inform('Pesan dihapus.');
        await onSaved(clone(content));
        render();
        return;
      }
      if (action === 'exit') { if (canLeave()) onExit(); return; }
      if (action === 'show-password') {
        const input = container.querySelector('#admin-password');
        input.type = input.type === 'password' ? 'text' : 'password';
        el.textContent = input.type === 'password' ? 'Lihat' : 'Sembunyikan';
        return;
      }
      if (action === 'logout') {
        if (!canLeave()) return;
        await api('/api/auth/logout', { method: 'POST' });
        csrfToken = '';
        draft = undefined;
        content = undefined;
        notice = 'Sesi admin ditutup.';
        noticeError = false;
        renderLogin();
        return;
      }
      if (action === 'cancel') {
        if (!dirty || confirm('Batalkan semua perubahan yang belum disimpan?')) {
          draft = clone(content);
          dirty = false;
          inform('Perubahan dikembalikan ke kondisi tersimpan.');
          render();
        }
        return;
      }
      if (action === 'preview') { showPreviewDialog(); return; }
      if (action === 'refresh-messages') {
        messages = (await api('/api/admin/messages')).messages;
        inform('Daftar pesan diperbarui.');
        render();
        return;
      }
      if (action === 'add-memory') {
        const item = createBlankMemory();
        draft.memories.push(item);
        memoryId = item.id;
        dirty = true;
        render();
        return;
      }
      if (action === 'delete-memory') {
        if (!confirm('Hapus dokumentasi ini? Klik Simpan perubahan sesudahnya untuk menerapkan.')) return;
        draft.memories = draft.memories.filter((m) => String(m.id) !== String(memoryId));
        memoryId = '';
        dirty = true;
        render();
        return;
      }
      if (action === 'memory-up' || action === 'memory-down') {
        const sorted = [...draft.memories].sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
        sorted.forEach((m, idx) => { m.order = idx; });
        const idx = sorted.findIndex((m) => String(m.id) === String(memoryId));
        const swapIdx = idx + (action === 'memory-up' ? -1 : 1);
        if (idx >= 0 && swapIdx >= 0 && swapIdx < sorted.length) {
          [sorted[idx].order, sorted[swapIdx].order] = [sorted[swapIdx].order, sorted[idx].order];
          dirty = true;
          render();
        }
        return;
      }
      if (action === 'backup') {
        inform('Menyiapkan berkas backup…');
        const backup = await api('/api/admin/backup');
        downloadJSON(backup, `xii-afterframe-backup-${new Date().toISOString().slice(0, 10)}.json`);
        inform('Backup berhasil diunduh.');
        return;
      }
      if (action === 'export-students') {
        downloadJSON(content.students, 'xii-ips-32-siswa.json');
        inform('Daftar 32 siswa berhasil diexport.');
        return;
      }
      if (action === 'export-messages') {
        const data = await api('/api/admin/messages');
        downloadJSON(data.messages, 'xii-ips-pesan.json');
        inform('Daftar pesan berhasil diexport.');
        return;
      }
      if (action === 'export-manifest') {
        const manifest = {
          memories: content.memories.map((m) => ({
            id: m.id,
            title: m.title || m.caption || m.id,
            type: m.video ? 'video' : 'photo',
            category: m.category,
            src: m.video || m.photo,
            poster: m.photo || undefined,
            date: m.date || undefined,
            alt: m.alt || m.title || m.caption || 'Dokumentasi kelas XII IPS',
            consentStatus: m.published !== false ? 'approved' : 'pending',
          })),
        };
        downloadJSON(manifest, 'xii-afterframe-manifest.json');
        inform('Media manifest berhasil diexport.');
      }
    } catch (error) {
      if (error.name !== 'AbortError') inform(error.message, true);
    }
  }

  function onInput(event) {
    const el = event.target;
    if (el.dataset.path) {
      let value = el.type === 'checkbox' ? el.checked : el.value;
      if (el.type === 'range' || el.type === 'number') value = Number(value);
      setPath(el.dataset.path, value);
      return;
    }
    if (el.dataset.crop) {
      const coords = (getPath(el.dataset.crop) || '50% 50%').split(' ');
      coords[Number(el.dataset.axis)] = `${el.value}%`;
      setPath(el.dataset.crop, coords.join(' '));
      const img = container.querySelector(`[data-photo-preview="${el.dataset.image}"] img`);
      if (img) img.style.objectPosition = coords.join(' ');
      return;
    }
    if (el.hasAttribute('data-student-search')) {
      search = el.value;
      const box = container.querySelector('[data-student-results]');
      if (box) {
        box.innerHTML = renderStudentList(
          draft.students.filter((s) => s.name.toLowerCase().includes(search.toLowerCase())),
          studentId,
        );
      }
    }
  }

  async function onChange(event) {
    const el = event.target;
    try {
      if (el.hasAttribute('data-memory-filter')) { memoryFilter = el.value; render(); return; }
      if (el.hasAttribute('data-message-filter')) { messageFilter = el.value; render(); return; }
      if (el.hasAttribute('data-message-search')) {
        messageSearch = el.value;
        render();
        container.querySelector('[data-message-search]')?.focus();
        return;
      }
      if (el.dataset.memoryPerson) {
        const memIdx = Number(el.dataset.memoryIndex);
        const pid = Number(el.dataset.memoryPerson);
        const set = new Set(draft.memories[memIdx].people || []);
        if (el.checked) set.add(pid);
        else set.delete(pid);
        draft.memories[memIdx].people = [...set].sort((a, b) => a - b);
        dirty = true;
        container.querySelectorAll('[data-unsaved]').forEach((node) => { node.textContent = 'Perubahan belum disimpan'; });
        return;
      }
      if (el.dataset.upload) {
        await uploadImageOrAudio(el.files?.[0], el.dataset.upload, el.dataset.ratioPath || '');
        return;
      }
      if (el.dataset.uploadVideo) {
        await uploadVideo(el.files?.[0], el.dataset.uploadVideo, el.dataset.posterPath || '', el.dataset.ratioPath || '');
        return;
      }
      if (el.hasAttribute('data-new-video-upload') && el.files?.[0]) {
        const file = el.files[0];
        const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        const item = createBlankMemory({ title: cleanTitle, type: 'video' });
        draft.memories.push(item);
        memoryId = item.id;
        dirty = true;
        const idx = draft.memories.length - 1;
        await uploadVideo(file, `memories.${idx}.video`, `memories.${idx}.photo`, `memories.${idx}.ratio`);
        return;
      }
      if (el.hasAttribute('data-bulk-upload')) {
        const files = [...(el.files || [])];
        if (!files.length) return;
        if (files.length > 30) throw new Error('Unggah maksimal 30 foto sekaligus.');
        for (const file of files) {
          const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
          const item = createBlankMemory({ title: cleanTitle, caption: cleanTitle });
          draft.memories.push(item);
          memoryId = item.id;
          dirty = true;
          const idx = draft.memories.length - 1;
          await uploadImageOrAudio(file, `memories.${idx}.photo`, `memories.${idx}.ratio`);
        }
        inform(`${files.length} foto selesai diunggah. Periksa kategori/judul lalu klik Simpan perubahan.`);
        render();
        return;
      }
      if (el.hasAttribute('data-restore-file') && el.files?.[0]) {
        if (el.files[0].size > 150 * 1024 * 1024) throw new Error('Ukuran backup maksimal 150 MB.');
        const backup = JSON.parse(await el.files[0].text());
        if (!confirm('RESTORE akan mengganti seluruh konten dan pesan saat ini. Lanjutkan pemulihan?')) {
          el.value = '';
          return;
        }
        inform('Memulihkan data dari backup…');
        await api('/api/admin/restore', { method: 'POST', body: { backup } });
        await load();
        await onSaved(clone(content));
        inform('Data berhasil dipulihkan dari backup.');
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        inform(error instanceof SyntaxError ? 'Berkas bukan JSON backup yang valid.' : error.message, true);
      }
    }
  }

  async function onSubmit(event) {
    event.preventDefault();
    try {
      if (event.target.hasAttribute('data-admin-login')) {
        if (busy) return;
        const form = new FormData(event.target);
        busy = true;
        const btn = event.target.querySelector('button[type="submit"]');
        btn.disabled = true;
        btn.textContent = 'Memeriksa…';
        try {
          const data = await api('/api/auth/login', {
            method: 'POST',
            body: { username: form.get('username'), password: form.get('password') },
          });
          csrfToken = data.csrfToken;
          username = data.username;
          notice = '';
          await load();
        } finally {
          busy = false;
          if (!draft && btn.isConnected) {
            btn.disabled = false;
            btn.textContent = 'Masuk Studio ↗';
          }
        }
      } else if (event.target.hasAttribute('data-admin-account')) {
        const form = new FormData(event.target);
        const resultEl = event.target.querySelector('[data-account-result]');
        const btn = event.target.querySelector('button[type="submit"]');
        if (form.get('newPassword') !== form.get('confirmPassword')) {
          resultEl.textContent = 'Konfirmasi password baru tidak sama.';
          event.target.elements.confirmPassword.focus();
          return;
        }
        btn.disabled = true;
        resultEl.textContent = 'Memperbarui kredensial…';
        try {
          const data = await api('/api/admin/account', {
            method: 'POST',
            body: {
              currentPassword: form.get('currentPassword'),
              newUsername: form.get('newUsername'),
              newPassword: form.get('newPassword'),
            },
          });
          csrfToken = data.csrfToken;
          username = data.username;
          inform('ID dan password admin berhasil diperbarui. Sesi perangkat lain telah dicabut.');
          render();
        } catch (error) {
          resultEl.textContent = error.message;
          btn.disabled = false;
        }
      } else if (event.target.hasAttribute('data-admin-save')) {
        await save();
      }
    } catch (error) {
      if (error.name !== 'AbortError') inform(error.message, true);
    }
  }

  container.addEventListener('click', onClick);
  container.addEventListener('input', onInput);
  container.addEventListener('change', onChange);
  container.addEventListener('submit', onSubmit);
  window.addEventListener('beforeunload', beforeUnload);

  container.innerHTML = '<div class="admin-app ad-loading" role="status">Membuka Admin Content Studio…</div>';
  try {
    const session = await api('/api/auth/session');
    csrfToken = session.csrfToken;
    username = session.username;
    await load();
  } catch (error) {
    if (error.name !== 'AbortError') {
      if (error.status !== 401) {
        notice = 'Tidak dapat terhubung ke server API. Pastikan backend berjalan.';
        noticeError = true;
      }
      renderLogin();
    }
  }

  return {
    get hasUnsavedChanges() {
      return dirty || uploading > 0;
    },
    canLeave,
    dispose() {
      disposed = true;
      abort.abort();
      window.removeEventListener('beforeunload', beforeUnload);
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
      container.removeEventListener('click', onClick);
      container.removeEventListener('input', onInput);
      container.removeEventListener('change', onChange);
      container.removeEventListener('submit', onSubmit);
      container.querySelector('dialog')?.remove();
    },
  };
}
