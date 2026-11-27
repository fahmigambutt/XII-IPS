import '../server/environment.js';
import { DEFAULT_BACKEND_ORIGIN, backendOrigin } from '../server/origins.js';

export async function checkBackend(origin, { timeout = 15000 } = {}) {
  for (const path of ['/api/health', '/api/content']) {
    const response = await fetch(`${origin}${path}`, { signal: AbortSignal.timeout(timeout), redirect: 'error' });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
      throw new Error(`${path} mengembalikan HTTP ${response.status} atau bukan JSON. Pastikan URL menunjuk backend, bukan hosting statis.`);
    }
    const data = await response.json();
    if (path.endsWith('/health') ? data.status !== 'ok' || !['sqlite', 'd1', 'd1-r2'].includes(data.storage) : !Array.isArray(data.students) || data.students.length !== 32 || !data.cover) {
      throw new Error(`${path} tidak mengembalikan data buku kenangan yang valid.`);
    }
  }
}

if (process.env.VERCEL === '1' || process.argv.includes('--require')) {
  try {
    await checkBackend(backendOrigin(process.env.YEARBOOK_API_URL ?? DEFAULT_BACKEND_ORIGIN));
    console.log('Backend terhubung: health dan 32 siswa tervalidasi.');
  } catch (error) {
    console.error(`Build dihentikan: ${error.message}`);
    process.exitCode = 1;
  }
}
