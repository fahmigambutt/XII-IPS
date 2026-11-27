# Perbaikan buku pada HP

Three.js yang digunakan memerlukan WebGL2. Pesan lama menyebut semua kegagalan inisialisasi sebagai masalah pengaturan WebGL, lalu meninggalkan halaman tanpa buku. Sekarang kegagalan tersebut otomatis memulihkan buku memakai CSS 3D dan canvas halaman yang sama.

Mode WebGL mobile tidak lagi membuat PMREM, bayangan, atau shader bump yang berat. DPR dibatasi 1, tekstur 768×960, anisotropy 1, dan cache foto enam gambar. Renderer CSS mempunyai sampul berengsel, sisi depan/belakang halaman, fokus satu halaman di HP, navigasi berurutan, swipe, zoom/pinch, foto, serta pesan. Animasi lipatannya lebih sederhana daripada mesh Three.js.

`npm run test:mobile` menjalankan 10 pemeriksaan tampilan dengan touch dan DPR 3, lalu dua pemeriksaan gesture sentuh:

- Layar 360×800, 390×844, 412×915, dan 390×650, masing-masing dengan WebGL normal dan dinonaktifkan.
- WebGL2 tidak tersedia, termasuk kondisi browser yang hanya mempunyai WebGL1.
- Context WebGL terhenti pada halaman 4, lalu renderer CSS mempertahankan halaman dan navigasinya.

Pemeriksaan mencakup buku terlihat, tombol di dalam viewport, navigasi, zoom/reset, tutup/buka, admin, foto pada kertas, serta pengiriman pesan pending ke database sementara. Swipe satu jari dan pinch dua jari diuji lewat event sentuh Chrome, termasuk mengetuk sampul dan mengatur ulang zoom. Lihat [hasil tampilan](qa/mobile-results.json), [hasil gesture](qa/mobile-gestures-results.json), [sampul tanpa WebGL](qa/mobile-css-closed-390.png), dan [halaman tanpa WebGL](qa/mobile-css-open-390.png).

Pengujian memakai Chrome desktop dengan emulasi perangkat serta context grafis yang sengaja dinonaktifkan. Ini tidak menggantikan pengujian pada HP Android fisik atau semua variasi browser dalam aplikasi.
