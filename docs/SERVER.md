# Backend Cloudflare Workers dan deployment

Jalur deployment utama menyajikan frontend dan API dari satu **Cloudflare Worker**. **D1** menyimpan konten, akun, sesi, pesan, serta foto/audio kecil hingga **4 MiB per berkas**, tanpa memerlukan aktivasi R2. **R2 bersifat opsional** untuk berkas hingga 12 MiB. Backend Express/SQLite tetap tersedia sebagai alternatif lokal atau untuk server Node sendiri.

Menerbitkan `dist/` saja hanya menampilkan buku 3D. Login, pesan, perubahan konten, serta unggahan memerlukan Worker yang berjalan beserta binding D1. Status koneksi pada frontend berarti konten awal sedang ditampilkan dan operasi server belum tersedia; menyembunyikan status tersebut tidak memperbaiki API.

## 1. Pasang dan uji Worker secara lokal

Gunakan Node.js 22.13 atau lebih baru dan PowerShell dari folder proyek:

```powershell
npm ci
npm run cloudflare:dev
```

Wrangler dipasang sebagai dependensi proyek oleh `npm ci`. Skrip dev membangun frontend, menerapkan migrasi D1 lokal, lalu menjalankan Worker pada **http://127.0.0.1:8787**. Frontend yang disajikan berasal dari build `dist/`; setelah mengubah kode frontend, bangun ulang atau mulai ulang perintah dev. Jika binding R2 telah ditambahkan ke konfigurasi, Wrangler juga menyediakan penyimpanan R2 lokal.

Data lokal Cloudflare berada di `.wrangler/`. Data itu berbeda dari database Express di `data/`, serta berbeda dari D1/R2 produksi. Jangan hapus `.wrangler/` jika masih memerlukan data pengembangan tersebut. Pengembangan lokal tidak memerlukan pembuatan database remote atau penerbitan situs.

Di terminal kedua, buat akun lokal dengan:

```powershell
./BUAT-ADMIN-CLOUDFLARE.ps1
```

Peluncur meminta username dan password secara interaktif. Username harus 3–80 karakter dan password 12–256 karakter. Login melalui tombol **ADMIN** ketika buku tertutup. Akun Express yang dibuat dengan `BUAT-ADMIN.ps1` tidak berlaku pada Worker.

## 2. Hubungkan akun Cloudflare

```powershell
npx wrangler login
npm run cloudflare:check
```

`wrangler login` membuka alur masuk Cloudflare; selesaikan pada akun yang akan menyimpan data kelas. `cloudflare:check` membaca status akun melalui Wrangler. Jalur utama hanya memerlukan akses Workers dan D1. Jika tergabung pada beberapa akun Cloudflare, pilih `CLOUDFLARE_ACCOUNT_ID` yang sesuai; skrip hanya memilih otomatis ketika tersedia tepat satu akun, dan menolak akun yang berbeda dari `account_id` yang telah tersimpan dalam konfigurasi.

R2 tidak diperlukan untuk deploy default. Jika kelak ingin memakainya, R2 harus sudah diaktifkan pada akun. Cloudflare dapat meminta penyelesaian checkout untuk menambah langganan R2; aktivasi ini dilakukan pemilik akun di dashboard, bukan oleh skrip proyek. Kuota dan biaya mengikuti akun serta pemakaian aktual. Lihat [prasyarat R2](https://developers.cloudflare.com/r2/get-started/) dan [harga R2](https://developers.cloudflare.com/r2/pricing/).

Workers Free memiliki batas CPU 10 ms per permintaan. Dashboard memproses foto pada browser agar unggahan WebP biasa tidak dikodekan ulang oleh Worker. Jalur API langsung JPEG/PNG dengan WASM dan backup besar tetap dapat melampaui batas CPU; periksa log pada deployment sebenarnya. Hasil tes lokal tidak mengukur batas CPU produksi, dan skrip tidak mengaktifkan paket berbayar. Lihat [batas CPU resmi Workers](https://developers.cloudflare.com/workers/platform/limits/#cpu-time).

## 3. Terbitkan backend beserta frontend

```powershell
npm run cloudflare:deploy
```

Skrip menjalankan urutan berikut:

1. Memeriksa autentikasi Cloudflare dan konfigurasi proyek.
2. Menemukan atau membuat D1 sesuai nama pada `wrangler.jsonc`.
3. Menyimpan ID akun dan database D1 yang ditemukan/dibuat pada konfigurasi.
4. Menerapkan migrasi pada D1 **remote**.
5. Membangun frontend dan menjalankan deploy Worker beserta aset statis.

Jika autentikasi belum tersedia, selesaikan prasyarat yang ditampilkan lalu ulangi perintah. Pembuatan ulang deployment menggunakan database yang sama; jangan mengganti nama binding atau ID database untuk melakukan pembaruan biasa. Simpan perubahan konfigurasi yang memuat ID akun/database agar deployment berikutnya tetap mengarah ke data yang sama. Berkas foto dan audio pada mode ini disimpan dalam tabel D1, dibagi menjadi potongan 512 KiB.

Tersedia pula perintah berikut:

| Perintah | Perilaku |
| --- | --- |
| `npm run cloudflare:check` | Memeriksa autentikasi Cloudflare, tanpa deploy |
| `npm run cloudflare:setup` | Menyiapkan D1 dan menerapkan migrasi remote, tanpa build/deploy |
| `npm run cloudflare:build` | Membangun frontend dan bundel Worker dengan dry run, tanpa deploy remote |
| `npm run cloudflare:dev` | Membangun frontend, migrasi D1 lokal, menjalankan Worker lokal |
| `npm run cloudflare:deploy` | Menyiapkan D1 remote, membangun, lalu menerbitkan situs |

Untuk R2 opsional, setelah akun sudah mengaktifkannya:

```powershell
npm run cloudflare:deploy -- --r2
```

Flag `--r2` memeriksa akses R2, menemukan/membuat bucket, menambahkan binding `UPLOADS` ke konfigurasi, lalu melakukan deploy. Flag ini tidak mengaktifkan langganan atau metode pembayaran. Jika R2 belum aktif dan Cloudflare mengembalikan error 10042, gunakan deploy default tanpa `--r2` untuk tetap menjalankan situs dengan D1. Setelah R2 ditambahkan, unggahan baru masuk R2 dan aset D1 lama tetap dapat dibaca melalui fallback; penambahan binding tidak menyalin aset lama ke bucket. Simpan backup sebelum mengubah konfigurasi penyimpanan.

Gunakan URL HTTPS Worker yang dikembalikan deploy. Jika seluruh situs diakses dari URL ini, tidak diperlukan server Node, VPS, Docker, atau Vercel. Cookie admin memakai `Secure` pada HTTPS; pengembangan lokal memakai HTTP lokal.

Keberadaan berkas deployment atau hasil tes lokal tidak berarti situs sudah diterbitkan. URL publik baru dapat dinyatakan siap setelah deploy berhasil dan pemeriksaan pada URL tersebut lulus.

## 4. Buat akun D1 produksi

Akun lokal tidak disalin saat deploy. Setelah D1 remote siap, jalankan:

```powershell
./BUAT-ADMIN-CLOUDFLARE.ps1 -Remote
```

Untuk mengganti password akun yang sudah ada dan mencabut sesi lamanya, gunakan `-Remote -Replace`. Tanpa `-Remote`, peluncur hanya mengubah D1 lokal.

Alternatif CLI membaca kredensial melalui environment proses. Contoh PowerShell berikut memulihkan nilai environment sebelumnya setelah selesai dan tidak memasukkan password sebagai argumen perintah:

```powershell
$yearbookPreviousUsername = [Environment]::GetEnvironmentVariable('ADMIN_USERNAME', 'Process')
$yearbookPreviousPassword = [Environment]::GetEnvironmentVariable('ADMIN_PASSWORD', 'Process')
try {
    $env:ADMIN_USERNAME = Read-Host 'Username admin (3-80 karakter)'
    $yearbookSecret = Read-Host 'Password admin (minimal 12 karakter)' -AsSecureString
    $yearbookCredential = [System.Net.NetworkCredential]::new('', $yearbookSecret)
    $env:ADMIN_PASSWORD = $yearbookCredential.Password
    npm run admin:create:cloudflare -- --remote
    if ($LASTEXITCODE -ne 0) { throw 'Pembuatan akun admin Cloudflare gagal.' }
} finally {
    [Environment]::SetEnvironmentVariable('ADMIN_USERNAME', $yearbookPreviousUsername, 'Process')
    [Environment]::SetEnvironmentVariable('ADMIN_PASSWORD', $yearbookPreviousPassword, 'Process')
    Remove-Variable yearbookSecret,yearbookCredential,yearbookPreviousUsername,yearbookPreviousPassword -ErrorAction SilentlyContinue
}
```

Hapus `-- --remote` dari perintah untuk menargetkan D1 lokal. Tambahkan `--replace` setelah `--remote` hanya untuk mengganti akun yang sudah ada secara sadar. Worker tidak menyediakan akun atau password bawaan, dan pengecualian `--requested-bootstrap` pada Express tidak berlaku pada CLI Cloudflare.

Worker menyimpan hash PBKDF2 melalui Web Crypto, sedangkan Express memakai scrypt. Akun dan sesi tidak masuk backup konten. Ketika berpindah dari Express, buat akun Worker baru; menyalin tabel akun Express bukan cara migrasi yang didukung.

## 5. Mempertahankan frontend Vercel

Bagian ini hanya diperlukan jika buku dibuka melalui domain frontend terpisah seperti `ipsbetheone.my.id` (`www.ipsbetheone.my.id`) atau `kelasips.vercel.app`. Backend dan penyimpanan tetap berada di Cloudflare.

1. Terbitkan Worker terlebih dahulu dan periksa `/api/health` serta `/api/content` pada origin HTTPS Worker.
2. Pada `vars` di `wrangler.jsonc`, atur `PUBLIC_ORIGINS` ke seluruh origin frontend yang sebenarnya, misalnya `https://ipsbetheone.my.id, https://www.ipsbetheone.my.id, https://kelasips.vercel.app`. Untuk beberapa domain, pisahkan dengan koma. Gabungkan dengan konfigurasi yang sudah ada; jangan mengganti seluruh isi `wrangler.jsonc`.
3. Deploy ulang Worker agar perubahan `PUBLIC_ORIGINS` aktif.
4. Pada environment build proyek Vercel, atur `YEARBOOK_API_URL` ke **origin HTTPS Worker**, tanpa path, query, kredensial, atau garis miring tambahan. Gunakan URL hasil deploy, bukan URL contoh, URL frontend Vercel itu sendiri, atau `localhost`.
5. Deploy ulang source Vercel yang menyertakan `vercel.mjs`. Rewrite meneruskan `/api/*` dan `/uploads/*` ke Worker; pemeriksaan backend menolak build Vercel jika health atau data kelas tidak valid.
6. Ulangi pemeriksaan login, simpan, pesan, dan unggahan dari domain frontend Vercel.

Browser tetap mengakses API, cookie, foto, dan audio melalui origin frontend sendiri. `PUBLIC_ORIGINS` mengizinkan mutasi dari origin frontend yang disebut tepat; ini bukan CORS wildcard. Origin Worker sendiri selalu diterima. Origin preview Vercel harus ditambahkan secara eksplisit jika memang digunakan.

Untuk pembatasan per IP melalui Vercel, simpan nilai acak panjang yang sama sebagai Secret `YEARBOOK_PROXY_SECRET` pada Vercel dan `VERCEL_PROXY_SECRET` pada Worker. `vercel.mjs` menambahkan token sebagai header permintaan di server; token tidak dikirim ke browser. Worker hanya mempercayai IP pengunjung Vercel jika token valid. Tanpa pasangan secret tersebut, Worker memakai IP koneksi Cloudflare sehingga pengunjung melalui proxy dapat berbagi batas pengiriman. Deployment proyek ini sudah memakai pasangan secret tersebut; jangan menaruh nilainya dalam source atau berkas publik.

Contoh nilai konfigurasi, dengan URL Worker diganti hasil deploy yang sesungguhnya:

```text
Cloudflare vars: PUBLIC_ORIGINS=https://ipsbetheone.my.id, https://www.ipsbetheone.my.id, https://kelasips.vercel.app
Vercel build env: YEARBOOK_API_URL=https://nama-worker.subdomain-akun.workers.dev
```

## 6. Periksa alur setelah deploy

Periksa endpoint dari origin yang akan dipakai pengunjung:

```powershell
$yearbookOrigin = 'https://GANTI-DENGAN-URL-WORKER-ANDA.workers.dev'
Invoke-RestMethod -Uri "$yearbookOrigin/api/health"
(Invoke-RestMethod -Uri "$yearbookOrigin/api/content").students.Count
Invoke-RestMethod -Uri "$yearbookOrigin/api/messages"
```

Health harus mengembalikan status `ok` dengan penyimpanan `d1` pada mode default atau `d1-r2` jika binding R2 aktif. Konten harus berisi 32 siswa, dan endpoint pesan harus mengembalikan JSON. HTTP 200 yang berisi HTML belum membuktikan API tersedia.

Kemudian uji alur berikut dari browser:

1. Buka buku dan pindahkan halaman pada desktop maupun ponsel.
2. Masuk admin, simpan perubahan kecil, lalu muat ulang dan pastikan perubahan tetap ada.
3. Unggah satu foto, simpan konten, muat ulang, dan periksa foto di buku.
4. Kirim surat anonim. Pastikan surat masuk sebagai `pending` dan belum terlihat publik.
5. Setujui surat dari dashboard dan pastikan surat yang disetujui tampil di buku.
6. Deploy ulang tanpa mengganti D1/binding penyimpanan, lalu pastikan konten, surat, serta aset sebelumnya tetap dapat dibaca.

`npm run test:worker` menguji API dengan D1 lokal dan jalur R2 opsional. Pemeriksaan `test:browser` dan `test:production` yang sudah ada memakai Express sementara. Hasil tersebut tidak menggantikan pemeriksaan browser Worker dan URL publik sebenarnya.

## Penyimpanan, unggahan, dan backup

| Binding / lokasi | Isi |
| --- | --- |
| `DB` / D1 | Konten, akun, sesi, pesan, metadata aset, pembatasan permintaan; pada mode default juga foto/audio dalam tabel objek dan potongan data |
| `UPLOADS` / R2, opsional | Foto WebP dan audio baru ketika binding R2 aktif |
| `ASSETS` / `dist/` | HTML, CSS, JavaScript, font, dan aset statis hasil build |
| `.wrangler/` | D1/R2 pengembangan lokal, tidak ikut deploy |
| `data/` | Database serta unggahan alternatif Express, tidak ikut deploy |

Dashboard menerima JPG, PNG, dan WebP. Browser mendekode foto dengan orientasi EXIF, menggambarnya pada canvas maksimal **1800 × 1800**, lalu mengirim WebP. Worker memvalidasi struktur RIFF, tipe, dan dimensi serta menghapus metadata EXIF/XMP/ICC. Unggahan WebP biasa tidak menjalankan pengodean ulang WASM. Permintaan API langsung JPEG/PNG atau gambar yang perlu diubah memakai jalur Photon/WASM; batas gambar sumber API adalah **4 megapiksel**.

Batas ukuran berkas tersimpan adalah **4 MiB dengan D1** atau **12 MiB dengan R2**. Audio MP3, WAV, dan OGG diperiksa penanda formatnya dan mengikuti batas ukuran yang sama. Berkas yang melampaui batas mode penyimpanan ditolak dengan HTTP 413. SVG tidak diterima.

Upload mengembalikan URL `/uploads/...` pada origin situs. Unggahan baru belum mengubah isi buku: admin perlu menyimpan perubahan konten yang merujuk URL tersebut. Worker menyajikan berkas D1 atau R2 melalui endpoint unggahan; bucket R2 opsional tidak perlu dibuka sebagai bucket publik.

Ekspor dan restore dashboard memakai format `xii-ips-yearbook/v1`. Backup memuat konten, pesan, dan aset, tetapi tidak membawa password atau sesi admin. Backup Worker dibatasi **200 berkas**, total **20 MiB data aset** sebelum base64, serta **32 MiB JSON permintaan** saat restore. Batas ini berbeda dari Express yang mendukung 80 MiB aset dan 120 MiB JSON.

Pada mode D1 tanpa R2, ekspor dashboard dibatasi **45 berkas** agar seluruh permintaan tetap memenuhi anggaran kueri D1. Restore D1 diperiksa sebelum penulisan berkas dan hanya diteruskan jika perkiraan operasi SQL tidak melebihi **40**; jumlahnya bergantung pada berkas yang sudah ada, potongan 512 KiB untuk berkas baru, serta kelompok 250 pesan. Karena itu, backup yang memenuhi batas byte belum tentu memenuhi batas operasi D1. Permintaan yang terlalu besar ditolak dengan HTTP 413; gunakan ekspor/impor D1 melalui CLI untuk salinan penuh atau penyimpanan R2 untuk alur yang lebih besar. Migrasi aset dalam beberapa batch belum disediakan oleh dashboard.

Untuk memindahkan isi Express yang memenuhi batas tersebut, ekspor dari dashboard lama, buat akun D1 baru, lalu restore di dashboard Worker. Restore mengganti konten dan pesan; simpan backup tujuan terlebih dahulu. Setelah selesai, periksa jumlah siswa, isi pesan, dan foto. Salinan `data/` atau `.wrangler/` bukan backup D1/R2 produksi.

Untuk salinan penuh mode D1, gunakan [ekspor/impor D1 melalui CLI](https://developers.cloudflare.com/d1/best-practices/import-export-data/), simpan berkas SQL di lokasi pribadi di luar repositori, dan pastikan prosedur pemulihan diuji. Ekspor penuh D1 mencakup akun/sesi dan potongan berkas yang tersimpan di database, berbeda dari backup konten dashboard. Jika R2 aktif, cadangkan objek R2 juga; ekspor D1 saja tidak membawa foto/audio yang berada pada bucket R2.

## Konfigurasi dan kontrak API

`wrangler.jsonc` menentukan entry point `workers/index.js`, migrasi D1, binding `DB` dan `ASSETS`, serta `PUBLIC_ORIGINS`. Binding `UPLOADS` ditambahkan jika memakai R2. Worker memakai native `fetch`; Express dan SQLite berbasis disk tidak dijalankan di dalam Worker. Data persisten berada di D1 atau R2 opsional, terpisah dari aset hasil build.

Endpoint publik adalah `GET /api/health`, `GET /api/content`, `GET /api/messages`, dan `POST /api/messages`. Daftar pesan publik hanya berisi pesan yang disetujui. Pesan baru berstatus `pending`.

Login memakai `POST /api/auth/login` dengan JSON `{username,password}`. Respons mengembalikan `{username,csrfToken}` dan cookie sesi `HttpOnly; SameSite=Strict`, ditambah `Secure` pada HTTPS. `GET /api/auth/session` memperoleh identitas dan token sesi. Seluruh mutasi admin, termasuk logout, membutuhkan header `x-csrf-token`.

`GET /api/admin/content` mengembalikan konten. `PUT /api/admin/content` menerima `{content}` dan mengembalikan konten tersimpan dengan `version` baru. Versi lama ditolak dengan HTTP 409. Unggahan memakai `POST /api/admin/upload` dengan `FormData` field `file`. Backup memakai `GET /api/admin/backup`; restore memakai `POST /api/admin/restore` dengan `{backup}`. Kesalahan API berbentuk `{error:"Pesan yang dapat ditampilkan"}`.

## Alternatif: Express lokal atau server Node sendiri

Jalur Express tetap berjalan dengan `npm run dev` untuk pengembangan. Frontend berada pada `http://127.0.0.1:5173` dan proxy Vite meneruskan `/api` serta `/uploads` ke backend lokal. Data berada di `data/` secara default. Akun dibuat dengan `./BUAT-ADMIN.ps1` atau `npm run admin:create`, terpisah dari akun Cloudflare.

Untuk produksi pada server Node dengan disk persisten:

```powershell
npm ci
npm run build
$env:NODE_ENV = 'production'
npm start
```

Atur `DATA_DIR` ke direktori persisten dan gunakan reverse proxy HTTPS. `HOST` default `127.0.0.1` dan `PORT` default `3001`. Server di jaringan kontainer dapat memakai `HOST=0.0.0.0`; `SECURE_COOKIES=true` dan konfigurasi `TRUST_PROXY` harus sesuai jalur HTTPS/proxy sebenarnya. Peluncur memuat `.env.local`, lalu `.env`, dengan environment proses yang sudah ada tetap didahulukan.

Express memproses ulang foto dengan Sharp dan menyimpan hasil di disk; batas piksel sumbernya berbeda dari Worker. Untuk backup penuh Express, hentikan backend lalu salin seluruh `data/`, bukan hanya `.sqlite` ketika proses masih menulis WAL. Frontend Vercel juga dapat memakai origin HTTPS Express melalui `YEARBOOK_API_URL`, dengan `PUBLIC_ORIGINS` yang sesuai.

## Rujukan resmi Cloudflare

- [Static Assets dan binding Worker](https://developers.cloudflare.com/workers/static-assets/binding/)
- [Memulai D1](https://developers.cloudflare.com/d1/get-started/) dan [migrasi D1](https://developers.cloudflare.com/d1/reference/migrations/)
- [Memulai R2](https://developers.cloudflare.com/r2/get-started/) dan [mengakses R2 dari Worker](https://developers.cloudflare.com/r2/api/workers/workers-api-usage/)
- [Wrangler](https://developers.cloudflare.com/workers/wrangler/commands/) dan [Web Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/)
