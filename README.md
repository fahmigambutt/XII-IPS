# XII IPS Memories

Yearbook hardcover 3D untuk XII IPS angkatan **2025/2026/2027**. Jalur online utama memakai **Cloudflare Workers + D1**, termasuk penyimpanan foto/audio kecil tanpa memerlukan aktivasi R2. Mulai deploy dari PowerShell:

```powershell
npm ci
npx wrangler login
npm run cloudflare:deploy
./BUAT-ADMIN-CLOUDFLARE.ps1 -Remote
```

Buka URL Worker yang ditampilkan setelah deploy. Perintah terakhir meminta kredensial admin produksi secara interaktif; akun lokal tidak ikut dipublikasikan. Panduan pengembangan lokal, akun, verifikasi, dan frontend Vercel ada di [docs/SERVER.md](docs/SERVER.md).

Frontend memakai Vite, JavaScript ES Modules, Three.js, dan GSAP. Workers menyajikan frontend dan API; D1 menyimpan konten, akun, sesi, pesan, serta unggahan hingga **4 MiB per berkas**. **R2 bersifat opsional** untuk unggahan hingga 12 MiB. Backend Express dengan SQLite dan berkas lokal tetap tersedia untuk penggunaan lokal atau server Node sendiri.

Buku memakai **cover kain merah vintage, kertas tua, dan latar meja kayu**, mengikuti [brief asli](docs/PROMPTWEB.md). Pengalaman membaca tetap berada di buku 3D: tidak ada mode baca HTML, panel **IN THIS BOOK**, tombol lewati intro, atau tautan lompat bab.

## Menjalankan dengan Cloudflare Workers

Pasang Node.js 22.13 atau lebih baru, lalu jalankan dari folder proyek:

```powershell
npm ci
npm run cloudflare:dev
```

Perintah ini membangun frontend, menerapkan migrasi D1 **lokal**, lalu menjalankan Wrangler pada **http://127.0.0.1:8787**. Data pengembangan Cloudflare tersimpan di `.wrangler/`, terpisah dari database Express di `data/` dan data Cloudflare produksi. Di terminal kedua, buat akun lokal Worker melalui `./BUAT-ADMIN-CLOUDFLARE.ps1` atau `npm run admin:create:cloudflare` dengan `ADMIN_USERNAME` dan `ADMIN_PASSWORD`; langkah lengkap ada di [panduan server](docs/SERVER.md).

Untuk menerbitkan backend beserta frontend ke Cloudflare:

```powershell
npx wrangler login
npm run cloudflare:check
npm run cloudflare:deploy
```

Skrip deploy memeriksa akun Cloudflare, menyiapkan D1 yang belum ada, menyimpan ID akun/database dalam `wrangler.jsonc`, menerapkan migrasi remote, membangun frontend, lalu menjalankan deploy. Secara default, foto dan audio disimpan pada D1 dalam potongan 512 KiB dengan batas **4 MiB per berkas**; R2 tidak diperlukan. `cloudflare:setup` hanya menyiapkan sumber daya dan migrasi remote; `cloudflare:build` membangun frontend serta memeriksa bundel Worker dengan dry run tanpa menerbitkan situs.

Jika akun sudah mengaktifkan R2, gunakan `npm run cloudflare:deploy -- --r2` untuk menambahkan bucket/binding R2 dan mendukung berkas hingga **12 MiB**. Skrip tidak mengaktifkan langganan atau menaikkan paket. Aktivasi dan biaya mengikuti akun Cloudflare; lihat [prasyarat resmi R2](https://developers.cloudflare.com/r2/get-started/). Cadangkan isi sebelum mengganti konfigurasi penyimpanan, mengikuti [panduan server](docs/SERVER.md).

Sesudah deploy berhasil, buat akun pada D1 produksi melalui `./BUAT-ADMIN-CLOUDFLARE.ps1 -Remote` atau `npm run admin:create:cloudflare -- --remote`, dengan kredensial yang dimasukkan melalui environment proses. Membuat akun lokal tidak membuat akun produksi. Verifikasi login, simpan, foto, serta pesan pada URL hasil deploy sebelum menganggap situs siap digunakan.

## Memperbaiki koneksi frontend Vercel

Deployment statis sebelumnya hanya menyajikan buku 3D; `/api/content` tidak memiliki backend yang berjalan. Frontend kemudian menampilkan konten awal dan status koneksi. Login, perubahan konten, pesan, serta unggahan memerlukan API yang sesungguhnya.

Setelah Worker diterbitkan, atur `YEARBOOK_API_URL` pada Vercel ke origin HTTPS Worker, tambahkan origin frontend yang diizinkan pada `PUBLIC_ORIGINS` di konfigurasi Worker, lalu deploy ulang Vercel dengan `vercel.mjs`. Browser tetap memakai `/api/*` dan `/uploads/*` pada domain frontend sendiri. Jika seluruh situs memakai URL Worker, konfigurasi Vercel ini tidak diperlukan.

## Alternatif lokal: Express di Windows

Pasang Node.js 22.13 atau lebih baru; Node.js 24/26 disarankan untuk SQLite bawaan. Buka PowerShell di folder proyek:

```powershell
npm install
npm run dev
```

Buka **http://127.0.0.1:5173**. Peluncur memberi backend port kosong secara otomatis dan menampilkan alamatnya di terminal; Vite meneruskan `/api` dan `/uploads` ke alamat tersebut. Tutup dengan `Ctrl+C`. Port frontend 5173 harus tersedia. Aplikasi lain pada port 3001 dapat tetap berjalan.

Tersedia juga peluncur PowerShell: `./MULAI-WEBSITE.ps1`. Jika tab browser masih memperlihatkan desain lama, tekan **Ctrl+F5** setelah server siap. Untuk produksi, bangun ulang dengan `npm run build` sebelum memulai server hasil revisi.

Database dan aset dibuat otomatis di `data/`. Jangan hapus direktori ini jika ingin mempertahankan perubahan dan pesan. Folder `data/`, `node_modules/`, `.env`, serta hasil build tidak dimasukkan ke Git.

## Akun admin dan penggantian ID/password

Akun Worker disimpan di D1. Buat dengan `npm run admin:create:cloudflare` untuk D1 lokal atau tambahkan `-- --remote` untuk D1 produksi. Akun Express disimpan di database lokal `data/`, yang tidak diunggah ke GitHub; gunakan `./BUAT-ADMIN.ps1` atau CLI di bawah. Ketiga lingkungan itu memiliki akun masing-masing, dan tidak tersedia akun bawaan pada deployment baru.

Tombol **ADMIN** berada di kiri bawah ketika buku tertutup. Masuk dengan akun yang dibuat, lalu buka **Pengaturan → Ganti ID dan password** untuk mengubahnya. Masukkan password saat ini, ID baru, password baru, dan pengulangan password. Password pengganti harus **12–256 karakter**. Setelah tersimpan, sesi browser lain diakhiri; browser yang sedang dipakai menerima sesi baru.

Akun Worker memakai hash **PBKDF2** melalui Web Crypto; Express memakai **scrypt**. Kredensial akun tidak ditanam di JavaScript frontend. Dashboard dan seluruh API pengelolaan tetap memeriksa autentikasi server walaupun URL dibuka langsung. Akun/password tidak termasuk backup konten; buat akun baru ketika pindah dari Express ke Worker.

Untuk Express, tersedia `./BUAT-ADMIN.ps1` atau perintah manual berikut. Password normal minimal 12 karakter dan dibaca secara tersembunyi. Untuk Worker, gunakan alur yang sama dengan mengganti perintah `npm run admin:create` menjadi `npm run admin:create:cloudflare`; tambahkan `-- --remote` hanya saat menargetkan D1 produksi:

```powershell
$env:ADMIN_USERNAME = 'pengelola'
$yearbookPassword = Read-Host 'Password admin (minimal 12 karakter)' -AsSecureString
$yearbookCredential = [System.Net.NetworkCredential]::new('', $yearbookPassword)
$env:ADMIN_PASSWORD = $yearbookCredential.Password
npm run admin:create
Remove-Item Env:ADMIN_PASSWORD
Remove-Variable yearbookCredential,yearbookPassword
```

Untuk mengganti password akun yang sudah ada melalui CLI, atur variabel yang sama lalu jalankan `npm run admin:create -- --replace`, atau jalankan `./BUAT-ADMIN.ps1 -Replace`. Semua sesi lama akun tersebut dicabut. Peluncur PowerShell memakai `ADMIN_USERNAME` dan `ADMIN_PASSWORD`, memulihkan nilai lingkungan sebelumnya setelah selesai, dan melaporkan kegagalan perintah.

Khusus Express dengan direktori `data/` yang benar-benar baru, pasangan awal yang diminta pengguna dapat dibuat dengan flag eksplisit berikut. Pengecualian ini hanya berlaku untuk pasangan tepat `admin` / `admin`; penggantian melalui dashboard tetap memakai aturan 12 karakter. Flag ini tidak tersedia pada CLI Cloudflare.

```powershell
$env:ADMIN_USERNAME = 'admin'
$env:ADMIN_PASSWORD = 'admin'
npm run admin:create -- --requested-bootstrap
Remove-Item Env:ADMIN_PASSWORD,Env:ADMIN_USERNAME
```

## Isi dan pengelolaan

Pemetaan editorial berjumlah tepat 12 halaman:

| Halaman | Isi |
| --- | --- |
| 1 | Cover hardcover |
| 2 | Daftar isi tercetak, tanpa navigasi lompat bab |
| 3 | Wali kelas: Perdini Adma Sari, S.Pd. |
| 4–6 | Foto kebersamaan, minimal tiga slot foto tiap halaman |
| 7–10 | Seluruh 32 siswa resmi, delapan siswa per halaman |
| 11 | Pesan anonim |
| 12 | Perpisahan dan tombol Tutup Buku |

Satu endpaper dekoratif dapat terlihat pada buku fisik; itu bukan halaman konten ke-13. Daftar siswa awal mengikuti ejaan dan urutan dalam brief. Tidak ada foto wajah sintetis atau foto kenangan rekaan. Foto yang belum diunggah ditandai **FOTO BELUM DITAMBAHKAN**. Teks perpisahan awal berlabel contoh.

Dashboard menyediakan pengubahan cover, profil wali kelas, foto/nama/keterangan siswa, galeri beserta urutan dan halaman, judul/subjudul/teks/ornamen halaman, perpisahan, pengaturan visual/audio, serta moderasi pesan. Preview perubahan sebelum menyimpan; data yang disimpan muncul dari API tanpa membangun ulang frontend. Identitas siswa tetap memakai 32 ID yang sama; pengubahan nama dilakukan secara sadar oleh admin.

Unggah JPG, PNG, atau WebP melalui dashboard. Browser membaca orientasi foto lalu mengecilkan dan mengubahnya menjadi WebP maksimal **1800 × 1800** sebelum dikirim. Worker memeriksa struktur/dimensi WebP dan menghapus metadata tanpa mengodekan ulang unggahan biasa; permintaan API langsung berupa JPEG/PNG memakai Photon/WASM dengan batas gambar sumber **4 megapiksel**. Express memakai Sharp dan disk lokal. Gunakan kontrol posisi foto untuk mengatur crop tanpa mengubah wajah. Audio opsional menerima MP3, WAV, atau OGG. Batas berkas adalah **4 MiB pada D1** atau **12 MiB jika R2 aktif**; batas audio mengikuti mode yang sama. Musik latar belum disertakan. Suara kertas baru aktif sesudah interaksi pengguna.

Pesan dikirim tanpa nama pengirim, hanya penerima dari 32 siswa dan isi pesan. Form tulis pesan dan kumpulan surat yang sudah disetujui dapat dibuka saat halaman **11** sedang terlihat. Dialog surat hanya untuk fitur pesan; bukan mode membaca buku terpisah. Pesan baru berstatus **pending** dan tidak tampil sampai disetujui admin. Tersedia validasi panjang, honeypot, penyaringan konten dasar, pembatasan pengiriman, serta tindakan setujui/tolak/sembunyikan/hapus. Penyaringan dasar tidak menggantikan penilaian moderator.

## Membaca buku 3D

Klik sampul atau **Buka buku kenangan**. Buku selalu dimulai dari halaman **2**. Baca berurutan dengan roda scroll mouse, tombol sebelumnya/berikutnya, tombol panah keyboard, atau drag/swipe halaman. Daftar isi hanya tercetak pada kertas; nomor kemajuan bukan tombol lompat halaman. Intro tidak mempunyai tombol skip.

Pada desktop, buku memperlihatkan dua halaman sekaligus: **2–3 → 4–5 → 6–7 → 8–9 → 10–11 → 12**. Pada ponsel, kamera memusatkan satu halaman dan bergerak berurutan: **2 → 3 → 4 → … → 12**, tetap dalam scene 3D yang sama.

| Kontrol | Fungsi |
| --- | --- |
| Scroll mouse / tombol panah / tombol sebelumnya-berikutnya | Membuka halaman berurutan |
| Drag halaman / swipe satu jari | Membalik atau berpindah fokus halaman |
| Tombol `+` dan `−`, tombol keyboard `+`/`−`, atau Ctrl+scroll | Memperbesar dan memperkecil isi buku |
| Pinch dua jari | Zoom dan menggeser posisi pada layar sentuh |
| Shift+drag sesudah zoom, atau drag dengan tombol kanan mouse | Menggeser posisi buku |
| **Atur ulang** | Mengembalikan zoom dan posisi kamera |
| **Tutup buku** / Escape | Menutup cover; saat dibuka kembali, mulai lagi dari halaman 2 |

Klik foto asli yang sudah diunggah pada permukaan kertas untuk memperbesarnya dalam lightbox. Placeholder tidak dianggap foto asli. Galeri dengan lebih dari tiga foto disusun menjadi grid pada tekstur halaman sehingga foto tambahan tetap tampil dalam buku 3D.

Animasi memakai controller yang sama agar input tidak menjalankan beberapa flip sekaligus. Nomor halaman berubah setelah perpindahan selesai. Halaman perpisahan tidak menutup otomatis. Audio bersifat opsional dan tidak menyala sebelum diaktifkan pengguna. Preferensi `prefers-reduced-motion` mengurangi gerakan tanpa mengalihkan isi ke mode HTML.

Perangkat yang mendukung WebGL2 memakai mesh Three.js. Pada HP, pencahayaan, bayangan, resolusi, dan cache foto dibatasi untuk menghemat memori. Jika WebGL2 tidak tersedia atau context terhenti, buku otomatis memakai renderer CSS 3D dengan tekstur canvas yang sama, sampul berengsel, halaman dua sisi, swipe, zoom, foto, dan pesan. Animasi lipatan CSS lebih sederhana; tidak ada mode baca HTML terpisah. Halaman aktif dipertahankan ketika renderer dipulihkan. Dashboard serta penyimpanan server tetap dapat digunakan.

## Backup dan restore

Menu **Backup dan Restore** mengekspor JSON berisi konten, pesan, serta aset yang disertakan oleh server. Simpan backup di tempat pribadi karena dapat berisi foto kelas dan pesan yang belum disetujui. Ekspor siswa dan pesan juga tersedia dari dashboard.

Restore meminta konfirmasi karena mengganti konten dan pesan. Server memvalidasi struktur, 32 ID siswa, metadata, dan berkas. Backup tidak membawa password atau sesi admin. Untuk pindah dari Express ke Worker, ekspor backup dari dashboard Express, buat akun D1 yang baru, lalu restore di dashboard Worker. Batas ukuran dan jumlah operasi backup berbeda menurut mode penyimpanan; lihat [panduan server](docs/SERVER.md). Data lokal tidak berpindah otomatis saat deploy. Untuk salinan penuh instalasi Express, hentikan server lalu salin seluruh `data/` ke penyimpanan aman; jangan menyalin hanya SQLite saat server masih menulis dalam mode WAL.

## Produksi Cloudflare dan alternatif server Node

Jalur utama adalah `npm run cloudflare:deploy`; frontend, API, D1, serta R2 opsional dijelaskan di [docs/SERVER.md](docs/SERVER.md). `npm run build` sendiri hanya membangun frontend dan belum menerbitkan API atau memigrasikan database.

Untuk alternatif Express pada server Node dengan disk persisten:

```powershell
npm run build
$env:NODE_ENV = 'production'
npm start
```

Backend Express produksi menyajikan hasil build `dist/` dan API pada port 3001; jika sudah dipakai, atur misalnya `$env:PORT = '3002'` sebelum `npm start`. Untuk akses publik, jalankan proses Node di belakang reverse proxy HTTPS dengan disk persisten. Cookie admin produksi memakai `Secure`.

Variabel lingkungan Express dan integrasi frontend:

| Variabel | Default / fungsi |
| --- | --- |
| `PORT` | `3001` |
| `HOST` | `127.0.0.1`; atur `0.0.0.0` hanya bila perlu diakses melalui jaringan/proxy |
| `DATA_DIR` | Direktori `data/` proyek; gunakan disk persisten dalam deployment |
| `NODE_ENV` | Atur `production` untuk menyajikan `dist/` |
| `SECURE_COOKIES` | Cookie `Secure` untuk HTTPS; aktif secara default dalam produksi |
| `TRUST_PROXY` | Atur `1` hanya jika memakai tepat satu reverse proxy tepercaya |
| `PUBLIC_ORIGINS` | Origin frontend yang diizinkan melakukan perubahan melalui reverse proxy; misalnya `https://kelasips.vercel.app`, pisahkan beberapa origin dengan koma |
| `YEARBOOK_API_URL` | Origin backend HTTPS (Worker atau Express) untuk rewrite Vercel; juga dipakai proxy Vite saat pengembangan |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Hanya untuk perintah pembuatan/penggantian akun admin |

Peluncur Express memuat `.env.local`, lalu `.env`; environment proses yang sudah ada tetap didahulukan. Worker memakai binding dan `vars` pada `wrangler.jsonc`; konfigurasi lokal dan remote dijelaskan dalam panduan server. Jangan memasukkan password ke source atau Git.

## Pemeriksaan

```powershell
npm test
npm run test:worker
npm run build
npm run test:browser
npm run test:production
```

`npm run test:worker` memeriksa API Worker dengan D1 lokal dan jalur R2 opsional. Pemeriksaan browser yang sudah ada memakai backend Express sementara; itu tidak membuktikan alur browser Worker atau deployment publik. Catatan pemeriksaan sebelumnya, screenshot, serta batasnya tersedia di [docs/QA.md](docs/QA.md). Setelah deploy, uji login, simpan, unggah, pesan, moderasi, serta pemuatan ulang dari URL yang sebenarnya.

Skrip browser memakai database sementara dan password acak yang dihapus sesudah pengujian; data kelas di `data/` tidak disentuh. Diperlukan Chrome yang terpasang, atau Chromium Playwright yang didukung skrip terkait. Target 60 FPS bukan jaminan di semua perangkat. Simulasi kertas memakai deformasi mesh real-time, bukan path tracing atau simulasi mekanik kertas sempurna.

## Struktur

- `src/BookRig.js`, `src/PageCurlSolver.js`: model hardcover, engsel, kamera, deformasi halaman, dan interaksi.
- `src/PageTextureRenderer.js`: tekstur cover/kertas vintage, layout editorial, dan area klik foto pada permukaan 3D.
- `src/page-content.js`: metadata halaman serta utilitas escaping/validasi URL gambar; tidak menyediakan mode baca untuk pengunjung.
- `src/admin.js`, `src/admin.css`: dashboard terintegrasi.
- `src/AudioManager.js`: audio opsional.
- `server/`: database, data awal resmi, validasi, autentikasi, upload, API, dan penyajian produksi.
- `workers/`, `migrations/`, `wrangler.jsonc`: API Cloudflare, migrasi D1, penyimpanan unggahan D1/R2, serta penyajian aset hasil build.
- `scripts/`: server pengembangan, pembuatan admin, dan pemeriksaan browser.
- `tests/`: pengujian fungsi inti dan API.
- `docs/`: brief, laporan pemeriksaan, dan bukti visual.

Ornamen botanikal, permukaan meja kayu, serat kain merah, dan kertas tua dibuat secara prosedural. Font Cormorant Garamond dan DM Sans disertakan melalui Fontsource; salinan lisensi ada di `public/licenses/`. Panduan engineering komunitas: [Three.js Skills](https://github.com/cesartevisual/threejs-skills), yang bukan produk resmi Three.js.
