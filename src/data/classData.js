export const OFFICIAL_STUDENT_NAMES = [
  'AHMAD KUSYAIRI',
  'AISYAH',
  'AISYATURRIDHA',
  'ALIFAH HUSNA',
  'ANITA ZAHRA',
  'ARNITA NUR ZAHRA',
  'AZIZAH',
  'FAHMI ADRIAN',
  'FATIA ZAHWA ALYA',
  'INDAH SRI RAHAYU',
  'ISNAWATI',
  'M. ALFIANOR',
  'M. FAUZAN RAHMAN',
  'MADINA',
  'MAULIDA',
  'MONESA JAHRA',
  'MUHAMMAD FARID FADHILLAH',
  'MUHAMMAD IQBAL',
  'MUHAMMAD NIZAR',
  'MUHAMMAD RAYYAN KHALI S',
  'NAILA MAHFUZHA',
  'NAUFA NOR AZHORA',
  'NOOR ALMIRA LAILA',
  'NOR ASSYIFA',
  'NUR AZIZAH',
  'NURRIPA SABILA',
  'RAISYA SABILA',
  'RIANTI DWI ANGGITA',
  'SHAYESHA SHABRINA SHARON',
  'SHERA AZZAHRA',
  'UMARUL AL-FAJRI',
  'ZASKIA',
];

export function getMonogram(name = '') {
  const cleaned = String(name || '')
    .replace(/,.*$/, '')
    .replace(/^M\.\s+/i, 'MUHAMMAD ')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (!parts.length) return 'XII';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const DEFAULT_THEME_AUDIO_URL = '/audio/theme-song.m4a';

export function createDefaultClassData() {
  return {
    version: 1,
    meta: {
      className: 'XII E IPS',
      pavilionTitle: 'THE CRIMSON PAVILION',
      cohortYear: 'CLASS OF 2027',
      audioUrl: DEFAULT_THEME_AUDIO_URL,
    },
    teacher: {
      name: 'Perdini Adma Sari, S.Pd.',
      role: 'Wali Kelas XII E IPS',
      photo: '',
      quote: 'Jadilah generasi yang tidak hanya cerdas dalam berpikir, tetapi juga luas hatinya dalam melangkah.',
      message:
        'Setiap pertemuan di kelas ini adalah bagian dari perjalanan panjang kalian. Jaga kejujuran, rasa hormat, dan keberanian untuk terus bertumbuh ke mana pun langkah kalian menuju setelah gerbang sekolah ini.',
    },
    students: OFFICIAL_STUDENT_NAMES.map((name, idx) => ({
      id: idx + 1,
      number: String(idx + 1).padStart(2, '0'),
      name,
      nickname: '',
      photo: '',
      hobby: '',
      quote: '',
      instagram: '',
    })),
    memories: [
      {
        id: 'mem-01',
        code: 'FRAME 01 // 2025',
        title: 'Awal Babak Bersama',
        date: '2025',
        description: 'Slot dokumentasi asli kelas XII E IPS — unggah foto kebersamaan melalui Panel Admin (/admin).',
        photo: '',
      },
      {
        id: 'mem-02',
        code: 'FRAME 02 // 2025',
        title: 'Hari-Hari di Ruang Kelas',
        date: '2025',
        description: 'Ruang arsip untuk momen belajar, diskusi, dan tawa sederhana yang terekam apa adanya.',
        photo: '',
      },
      {
        id: 'mem-03',
        code: 'FRAME 03 // 2026',
        title: 'Jejak Kegiatan Angkatan',
        date: '2026',
        description: 'Dokumentasi kegiatan bersama keluarga XII E IPS menunggu foto asli dari galeri kelas.',
        photo: '',
      },
      {
        id: 'mem-04',
        code: 'FRAME 04 // 2026',
        title: 'Di Luar Jam Pelajaran',
        date: '2026',
        description: 'Potongan cerita spontan yang membuat masa putih abu-abu selalu punya alasan untuk dikenang.',
        photo: '',
      },
      {
        id: 'mem-05',
        code: 'FRAME 05 // 2027',
        title: 'Menjelang Garis Akhir',
        date: '2027',
        description: 'Frame dokumenter menjelang kelulusan — siap diisi foto asli melalui Panel Admin.',
        photo: '',
      },
    ],
    messages: [
      {
        id: 'msg-seed-1',
        recipient: 'Untuk Semua',
        body: 'Selamat datang di ruang pesan anonim XII E IPS. Ketuk kartu ini untuk membalik 180°, atau kirim pesan pertamamu untuk teman sekelas.',
        theme: 'Crimson',
        createdAt: '2026-11-30T00:00:00.000Z',
        hidden: false,
      },
      {
        id: 'msg-seed-2',
        recipient: 'Perdini Adma Sari, S.Pd.',
        body: 'Terima kasih atas kesabaran dan bimbingan Ibu mendampingi perjalanan keluarga besar XII E IPS.',
        theme: 'Gold',
        createdAt: '2026-11-30T00:01:00.000Z',
        hidden: false,
      },
      {
        id: 'msg-seed-3',
        recipient: 'Untuk Semua',
        body: 'Semoga setiap nama di angkatan ini menemukan jalan terbaiknya masing-masing tanpa melupakan tempat kita pernah bertumbuh.',
        theme: 'Obsidian',
        createdAt: '2026-11-30T00:02:00.000Z',
        hidden: false,
      },
    ],
    closing: {
      epilogueLines: [
        'Waktu tidak pernah benar-benar menghentikan langkah kita.',
        'Ia hanya menyimpan tawa, nama, dan tatapan di balik tirai ingatan.',
        'Tiga puluh dua cerita pernah duduk di bawah atap yang sama,',
        'sebelum masing-masing melangkah menuju langitnya sendiri.',
      ],
      credits: 'XII E IPS — CLASS OF 2027',
      closingQuote: 'Every ending is a quiet beginning',
    },
  };
}
