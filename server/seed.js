import { EXPERIENCE_DEFAULTS, SETTINGS_DEFAULTS } from './content-model.js';

export const officialNames = [
  'AHMAD KUSYAIRI', 'AISYAH', 'AISYATURRIDHA', 'ALIFAH HUSNA', 'ANITA ZAHRA',
  'ARNITA NUR ZAHRA', 'AZIZAH', 'FAHMI ADRIAN', 'FATIA ZAHWA ALYA',
  'INDAH SRI RAHAYU', 'ISNAWATI', 'M. ALFIANOR', 'M. FAUZAN RAHMAN',
  'MADINA', 'MAULIDA', 'MONESA JAHRA', 'MUHAMMAD FARID FADHILLAH',
  'MUHAMMAD IQBAL', 'MUHAMMAD NIZAR', 'MUHAMMAD RAYYAN KHALI S',
  'NAILA MAHFUZHA', 'NAUFA NOR AZHORA', 'NOOR ALMIRA LAILA', 'NOR ASSYIFA',
  'NUR AZIZAH', 'NURRIPA SABILA', 'RAISYA SABILA', 'RIANTI DWI ANGGITA',
  'SHAYESHA SHABRINA SHARON', 'SHERA AZZAHRA', 'UMARUL AL-FAJRI', 'ZASKIA',
];

export function createSeed() {
  return {
    version: 1,
    cover: { title: 'XII IPS', year: '2025/2026/2027', tagline: 'OUR MEMORIES, OUR STORY', image: '' },
    experience: { ...EXPERIENCE_DEFAULTS },
    teacher: { name: 'Perdini Adma Sari, S.Pd.', subject: '', photo: '', message: '', note: '', position: '50% 50%' },
    students: officialNames.map((name, i) => ({ id: i + 1, name, photo: '', description: '', position: '50% 50%' })),
    // No placeholder memories: every archive entry must come from real class documentation.
    memories: [],
    pages: [],
    farewell: { text: 'Contoh teks — Terima kasih telah menjadi bagian dari cerita ini. Semoga langkah kita selanjutnya dipenuhi kebaikan, keberanian, dan kenangan yang selalu menghangatkan hati.', photo: '', position: '50% 50%' },
    settings: { ...SETTINGS_DEFAULTS },
  };
}
