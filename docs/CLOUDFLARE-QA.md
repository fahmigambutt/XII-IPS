# Verifikasi Cloudflare Workers

Deployment publik memakai frontend https://kelasips.vercel.app dan backend https://xii-ips.fahmigambutt.workers.dev, dengan D1 untuk data serta unggahan. R2 tetap opsional.

- Pengujian otomatis mencakup API, D1/R2, origin/CSRF, pembatasan IP proxy, CAS, unggahan, backup/restore, dan persistensi setelah runtime dimulai ulang.
- Enam pemeriksaan browser dengan Wrangler lokal: [hasil Worker](qa/worker-results.json), termasuk foto 4000×3000 yang diperkecil menjadi WebP 1800×1350.
- Enam pemeriksaan browser pada domain Vercel publik: [hasil produksi](qa/live-results.json), meliputi buku online, login, penyimpanan CMS setelah reload, foto melalui proxy, pesan pending, dan ketiadaan kesalahan JavaScript.
- Data surat uji produksi dihapus setelah diverifikasi. Teks kelas dipertahankan; tes penyimpanan hanya menaikkan versi konten.

Foto uji tidak diterapkan pada konten kelas. Kredensial admin dan token penyedia tidak termasuk laporan, Git, maupun aset frontend.
