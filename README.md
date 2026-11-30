# XII E IPS — THE CRIMSON PAVILION

**3D Immersive Scroll Web** untuk keluarga besar **XII E IPS (Class of 2027)** yang terinspirasi oleh kemewahan ruang pameran *Cartier Watches & Wonders*, dipadukan dengan **Panel Admin Ringan Terisolasi** di `/admin`.

## Arsitektur & Fitur Utama

### 1. Public 3D Showcase (`/`)
- **Persistent Luxury HUD (`PersistentHUD.jsx`):** Hairline progres emas di tepi atas, indikator ruangan aktif (`01 / 06` s.d. `06 / 06`), kontrol audio opsional tanpa *autoplay*, dan tautan gembok menuju `/admin`.
- **Three.js Spatial Backdrop (`SpaceEngine.js` & `CurtainShader.js`):** Satu `<canvas>` WebGL hemat baterai (`dpr` dibatasi `[1, 1.5]`, otomatis berhenti saat tab tidak aktif atau saat berpindah ke `/admin`) dengan partikel debu emas dan atmosfer beludru *crimson*.
- **Room 1 — The Velvet Curtain & Opening (`Room1Opening.jsx`):** Tirai beludru merah tua berlipit 3D yang tersibak mengikuti guliran layar, *fly-through* `"WELCOME TO CLASS"` pada sumbu Z, dan kemunculan `"XII E IPS"` dengan pantulan lantai arsitektural.
- **Room 2 — The Alcove of Honor (`Room2Teacher.jsx`):** Panggung khusus Wali Kelas **Perdini Adma Sari, S.Pd.** dengan monolit kaca gelap berperspektif 3D (`±8°`) dan dialog pesan lengkap.
- **Room 3 — The 32 Portraits Boutique Rack (`Room3StudentsRack.jsx`):** Rak melengkung 3D satu-per-satu untuk **32 anggota resmi XII E IPS** dengan *DOM virtualization* ketat (`<= 7` kartu aktif di DOM setiap saat), *scrubber*, loncat cepat **Cari Nama**, geser sentuh horizontal di ponsel, dan tombol anti-*scroll-trap* **Lewati ke Kenangan ↓**.
- **Room 4 — The Diagonal 35mm Film Rail (`Room4MemoriesRail.jsx`):** Rel film sinema 35mm diagonal satu-per-satu lengkap dengan lubang *sprocket*, penampil perbesaran foto asli, dan tombol **Lewati ↓**.
- **Room 5 — The Constellation of Floating Cards (`Room5Anonymous.jsx`):** Konstelasi kartu surat anonim dua sisi (*Crimson*, *Gold*, *Obsidian*) yang membalik **180° 3D** (`rotateY(180deg)`) saat diklik, filter penerima, dan formulir pengiriman pesan anonim instan.
- **Room 6 — The Final Curtain (`Room6Closing.jsx`):** Epilog puitis baris demi baris, tirai beludru yang kembali menutup panggung, emblem emas `XII E IPS`, dan tombol **Putar Ulang dari Awal ↑**.

### 2. Isolated Lightweight Admin Panel (`/admin`)
- Dimuat secara terpisah melalui `React.lazy` + pemisahan *chunk* di `vite.config.js`: membuka `/admin` **tidak pernah** mengunduh bundel `three`, `gsap`, atau `lenis`; membuka `/` **tidak pernah** mengunduh kode `AdminPage`.
- Login cepat menggunakan PIN/Password Admin (bawaan: `adminxiiips`, dapat diganti langsung dari tab **Penutup & Backup**).
- Kompresi foto sisi klien otomatis ke **WebP** (`imageCompressor.js`) dan penyimpanan hibrida (`storageService.js`): tersinkronisasi ke server Express SQLite / Cloudflare Workers D1 jika online, serta tetap berjalan 100% mandiri melalui `localStorage` jika dibuka tanpa server.

---

## Menjalankan Secara Lokal

Prasyarat: **Node.js >= 22.13**.

```powershell
npm install
npm run dev
```

- Halaman Publik 3D: **http://127.0.0.1:5173/**
- Panel Admin Ringan: **http://127.0.0.1:5173/admin** (PIN bawaan: `adminxiiips`)

---

## Build, Pengujian & Deployment

```powershell
# Unit, API & Hosting tests
npm test

# Pengujian runtime Cloudflare Workers + D1 + R2
npm run test:worker

# Build produksi ke dist/
npm run build

# Browser QA (Public 3D Pavilion + Isolated Admin Panel)
npm run test:browser

# Matriks responsif (320px s.d. 1920px) & interaksi sentuh mobile
npm run test:mobile

# Pemeriksaan bundel produksi (CSP, CLS, SPA /admin)
npm run test:production

# Deploy ke Cloudflare Workers + D1 produksi
npm run cloudflare:deploy

# Verifikasi status DNS, HTTPS & izin Origin domain ipsbetheone.my.id
npm run domain:check
```

---

## Domain Produksi (`ipsbetheone.my.id`)

- **Domain Utama:** `https://ipsbetheone.my.id` (serta redirect `https://www.ipsbetheone.my.id`)
- **Domain Mirror Vercel:** `https://kelasips.vercel.app`
- **Backend API & D1:** `https://xii-ips.fahmigambutt.workers.dev`
- **Konfigurasi DNS Proyek `kelasips`:**
  - **Opsi Nameserver Vercel:** `ns1.vercel-dns.com`, `ns2.vercel-dns.com`
  - **Opsi DNS Record (`ns3.domainmurah.net`, `ns4.domainmurah.net`):**
    - Record `A` — Host `@` -> `216.198.79.1`
    - Record `CNAME` — Host `www` -> `79992a6e3a8b95a0.vercel-dns-017.com`
