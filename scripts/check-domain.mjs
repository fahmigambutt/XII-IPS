import { Resolver } from 'node:dns/promises';
import { pathToFileURL } from 'node:url';
import { DEFAULT_BACKEND_ORIGIN } from '../server/origins.js';

const DOMAIN = process.env.CUSTOM_DOMAIN || 'ipsbetheone.my.id';
const WWW_DOMAIN = `www.${DOMAIN}`;
const BACKEND = process.env.YEARBOOK_API_URL || DEFAULT_BACKEND_ORIGIN;

export async function inspectCustomDomain({ domain = DOMAIN, backend = BACKEND } = {}) {
  const resolver = new Resolver();
  resolver.setServers(['1.1.1.1', '8.8.8.8']);

  const safeResolve = async (fn) => {
    try { return await fn(); } catch { return []; }
  };

  const [ns, apexA, wwwCname, wwwA] = await Promise.all([
    safeResolve(() => resolver.resolveNs(domain)),
    safeResolve(() => resolver.resolve4(domain)),
    safeResolve(() => resolver.resolveCname(`www.${domain}`)),
    safeResolve(() => resolver.resolve4(`www.${domain}`)),
  ]);

  const originChecks = {};
  for (const candidate of [`https://${domain}`, `https://www.${domain}`]) {
    try {
      const res = await fetch(`${backend}/api/pavilion/verify-pin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: candidate,
        },
        body: JSON.stringify({ pin: '' }),
        signal: AbortSignal.timeout(10000),
      });
      // HTTP 401 means Origin passed checkOrigin() and reached PIN validation (HTTP 403 means Origin rejected)
      originChecks[candidate] = { status: res.status, allowed: res.status !== 403 };
    } catch (err) {
      originChecks[candidate] = { status: 0, allowed: false, error: err.message };
    }
  }

  let httpsReachable = false;
  let httpsStatus = 0;
  if (apexA.length > 0) {
    try {
      const res = await fetch(`https://${domain}/api/health`, {
        signal: AbortSignal.timeout(10000),
      });
      httpsStatus = res.status;
      httpsReachable = res.ok;
    } catch {
      httpsReachable = false;
    }
  }

  return {
    domain,
    nameservers: ns,
    apexA,
    wwwCname,
    wwwA,
    originChecks,
    httpsReachable,
    httpsStatus,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const report = await inspectCustomDomain();
  console.log(`\n=== Status Domain: ${report.domain} ===`);
  console.log(`Nameserver aktif : ${report.nameservers.join(', ') || '(belum terdeteksi)'}`);
  console.log(`Record A (@)     : ${report.apexA.join(', ') || '(BELUM DIISI — arahkan @ ke 216.198.79.1 atau ganti NS ke ns1.vercel-dns.com & ns2.vercel-dns.com)'}`);
  console.log(`Record CNAME www : ${report.wwwCname.join(', ') || report.wwwA.join(', ') || '(BELUM DIISI — arahkan www ke 79992a6e3a8b95a0.vercel-dns-017.com)'}`);
  for (const [origin, state] of Object.entries(report.originChecks)) {
    console.log(`Izin Backend API : ${origin} -> ${state.allowed ? 'AKTIF (Diizinkan)' : `DITOLAK (HTTP ${state.status})`}`);
  }
  console.log(`HTTPS Live Check : ${report.httpsReachable ? `AKTIF (HTTP ${report.httpsStatus})` : 'Menunggu propagasi DNS & pemasangan domain di Vercel'}\n`);
}
