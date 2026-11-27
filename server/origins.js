export const DEFAULT_BACKEND_ORIGIN = 'https://xii-ips.fahmigambutt.workers.dev';

export function parsePublicOrigins(value = '') {
  return new Set(value.split(',').map((item) => item.trim()).filter(Boolean).map((item) => {
    let url;
    try { url = new URL(item); } catch { throw new Error('PUBLIC_ORIGINS harus berisi origin HTTP/HTTPS yang dipisahkan koma.'); }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new Error('PUBLIC_ORIGINS hanya boleh berisi origin, tanpa path, kredensial, query, atau fragmen.');
    }
    return url.origin;
  }));
}

export function backendOrigin(value) {
  if (!value?.trim()) throw new Error('YEARBOOK_API_URL belum diatur. Deploy backend Cloudflare Workers, lalu isi URL HTTPS Worker di Environment Variables Vercel dan redeploy.');
  let url;
  try { url = new URL(value.trim()); } catch { throw new Error('YEARBOOK_API_URL harus berupa origin HTTPS backend yang valid.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('YEARBOOK_API_URL harus berupa origin HTTPS, tanpa path /api, kredensial, query, atau fragmen.');
  }
  for (const host of [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]) {
    if (host && url.host === host.replace(/^https?:\/\//, '').replace(/\/$/, '')) throw new Error('YEARBOOK_API_URL harus menunjuk backend, bukan domain frontend Vercel ini.');
  }
  return url.origin;
}
