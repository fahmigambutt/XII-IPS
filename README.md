# XII — AFTER THE FRAME (`XII IPS`)

**The Infinite Memory Experience** — arsip digital sinematik untuk kelas **XII IPS (2025/2026/2027)** dengan pendekatan *Editorial Cinematic Architecture* dan eksplorasi bergaya platform streaming premium yang 100% berlandaskan dokumentasi kelas asli.

## Prinsip Utama

- **100% Dokumentasi Asli:** Hanya menampilkan foto, video, keterangan, tanggal, dan pesan yang benar-benar berasal dari kelas atau diunggah melalui **Admin Content Studio** (`#admin`). Tidak pernah menggunakan foto stok, ilustrasi AI, avatar, atau ruang kelas virtual 3D.
- **Identitas Editorial Orisinal:** Palet *Carbon Black*, *Obsidian*, *Deep Graphite*, *Warm Ivory*, *Soft Silver*, dan aksen tunggal *Archival Amber* (`#D4A359`) dengan tipografi self-hosted (`Cormorant Garamond`, `Archivo Variable`, `IBM Plex Mono`).
- **Eksplorasi Streaming & 3D Selektif:**
  - **Opening Intro** cepat (~1,4 detik) yang langsung dapat dilewati (`Esc` / klik).
  - **Hero Sinematik** dengan *WebGL2 Atmospheric Film-Light Stage* selektif (otomatis jeda di luar layar & memiliki fallback CSS murni saat WebGL tidak tersedia atau `prefers-reduced-motion` aktif).
  - **Streaming Collections** dengan tata letak berbeda sesuai karakter koleksi (*Featured Memories*, *Everyday Moments*, *Class Activities*, *Unforgettable Days*, *Random Moments*, *Our Journey*, *Final Chapter*), lengkap dengan *horizontal rail* native snap, tombol navigasi, kontrol keyboard, dan *pointer drag* terukur.
  - **Memory Detail Experience** dengan transisi *shared-element* (FLIP), pemutaran video asli / penampil foto layar penuh, penanda anggota kelas, koleksi terkait, dan pengembalian fokus saat ditutup (`Escape`).
  - **Archive Discovery Engine** dengan pencarian instan, filter kategori/tahun/jenis media/anggota kelas, *Random Memory*, *Memory Timeline* berbasis tanggal ISO terverifikasi, serta *Memory Relationship Graph* berbasis data penandaan nyata.
  - **Memory Cinema** untuk pemutaran video MP4/WebM dan *slideshow* foto dengan kontrol durasi, *seek bar*, *caption*, layar penuh, dan audio opsional tanpa *autoplay* suara.
  - **Our People & Moderated Letters** yang memuat Wali Kelas (`Perdini Adma Sari, S.Pd.`), seluruh **32 anggota resmi XII IPS**, serta surat anonim dengan moderasi server.
  - **Admin Content Studio (`#admin`)** terintegrasi untuk mengelola identitas pengalaman, unggah satu/banyak foto (konversi otomatis ke WebP tanpa EXIF + kontrol titik potong wajah), unggah video MP4/WebM (beserta ekstraksi poster frame otomatis), kategori, tanggal, penanda 32 siswa, izin publikasi (*draft* vs publik), moderasi pesan, pergantian akun/password, dan *backup/restore* penuh.

---

## Menjalankan Secara Lokal (Express + SQLite)

Prasyarat: **Node.js >= 22.13**.

```powershell
npm install
npm run dev
```

Buka **http://127.0.0.1:5173** (atau jalankan `./MULAI-WEBSITE.ps1`). Vite meneruskan `/api` dan `/uploads` ke server Express lokal yang menyimpan database serta unggahan di folder `data/`.

Untuk membuat akun admin lokal:

```powershell
./BUAT-ADMIN.ps1
```

Atau secara manual melalui environment:

```powershell
$env:ADMIN_USERNAME = 'pengelola'
$env:ADMIN_PASSWORD = 'password-minimal-12-karakter'
npm run admin:create
Remove-Item Env:ADMIN_PASSWORD
```

Buka `#admin` (atau klik tombol **Admin** di navigasi atas) untuk masuk ke **Admin Content Studio**.

---

## Menjalankan & Deploy dengan Cloudflare Workers + D1 (+ R2 Opsional)

Pengembangan lokal di runtime Workers (`workerd` + D1 lokal di `.wrangler/`):

```powershell
npm run cloudflare:dev
```

Deploy ke Cloudflare produksi:

```powershell
npx wrangler login
npm run cloudflare:check
npm run cloudflare:deploy
./BUAT-ADMIN-CLOUDFLARE.ps1 -Remote
```

- Secara bawaan, foto WebP, audio, dan video hingga **4 MiB per berkas** disimpan langsung di D1 dalam potongan 512 KiB tanpa mewajibkan R2.
- Jika R2 diaktifkan (`npm run cloudflare:deploy -- --r2`), batas unggahan meningkat hingga **12 MiB per berkas** dengan dukungan HTTP `Range` (`206 Partial Content`) untuk *streaming* video.
- Jika menggunakan frontend Vercel (`https://kelasips.vercel.app`) di depan backend Worker, atur `YEARBOOK_API_URL` ke origin HTTPS Worker sesuai panduan di [docs/SERVER.md](docs/SERVER.md).

---

## Perintah Build & Pengujian Kualitas (QA)

```powershell
# Unit & API integration tests (Express, autentikasi, validasi, selector, proxy)
npm test

# Pengujian runtime Cloudflare Workers + D1 + R2
npm run test:worker

# Build bundel produksi ke dist/
npm run build

# Browser QA terisolasi (publik + Admin Content Studio)
npm run test:browser

# Pemeriksaan matriks responsif (320px s.d. 1920px) & navigasi sentuh
npm run test:mobile

# Pemeriksaan bundel produksi dengan CSP ketat, metrik performa, & pemulihan offline
npm run test:production

# Pemeriksaan end-to-end browser di atas Wrangler + D1 lokal
npm run test:worker:browser
```

---

## Struktur Proyek

- `src/main.js` — Orkestrator aplikasi publik, pemuatan data, dan *lazy-loading* `#admin`.
- `src/styles/` — `tokens.css`, `base.css`, `components.css`, `views.css` (*Editorial Cinematic Architecture*).
- `src/motion/` — `adaptive-motion.js` (*Adaptive Motion Intelligence*, perspektif 3D kartu, transisi *shared-element* FLIP, koreografi GSAP ScrollTrigger) dan `webgl-stage.js` (*Hero WebGL2 Atmospheric Stage* dengan *cleanup* & *fallback*).
- `src/components/` — `poster-card.js`, `rail.js`, `memory-detail.js`, `memory-cinema.js`, `lightbox.js`.
- `src/views/` — `opening-intro.js`, `home-view.js`, `archive-view.js`, `people-view.js`, `about-view.js`.
- `src/data/selectors.js` — Pencarian, pengelompokan koleksi, linimasa ISO, dan grafik keterhubungan faktual.
- `src/admin.js`, `src/admin.css`, `src/image-upload.js` — **Admin Content Studio** dan pemrosesan WebP / poster video.
- `server/` — Model konten bersama (`content-model.js`), deteksi tipe media (`media-types.js`), validasi skema (`validation.js`), seed 32 siswa resmi (`seed.js`), dan backend Express (`app.js`, `database.js`).
- `workers/`, `migrations/`, `wrangler.jsonc` — Backend Cloudflare Workers, D1/R2 storage, serta migrasi SQL.
- `tests/`, `scripts/` — Pengujian unit, API, Worker, dan otomasi QA Playwright.
