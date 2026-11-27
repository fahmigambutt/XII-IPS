import '../server/environment.js';
import { mkdtemp, writeFile, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { hashPassword, validateCredentials } from '../workers/security.js';
import { runWrangler, projectDir } from './cloudflare.mjs';

const username = process.env.ADMIN_USERNAME, password = process.env.ADMIN_PASSWORD;
const remote = process.argv.includes('--remote'), replace = process.argv.includes('--replace');
let directory;
try {
  validateCredentials(username, password);
  if (remote) {
    const config = JSON.parse(await readFile(join(projectDir, 'wrangler.jsonc'), 'utf8'));
    if (!config.d1_databases?.find((item) => item.binding === 'DB')?.database_id) throw new Error('Jalankan npm run cloudflare:deploy terlebih dahulu agar D1 produksi terhubung.');
  } else await runWrangler(['d1', 'migrations', 'apply', 'DB', '--local'], { env: { CI: 'true' } });
  const { hash, salt } = await hashPassword(password);
  const sqlString = (value) => `'${value.replaceAll("'", "''")}'`;
  const insert = `INSERT INTO admins(username,password_hash,salt) VALUES (${sqlString(username)},${sqlString(hash)},${sqlString(salt)})${replace ? ' ON CONFLICT(username) DO UPDATE SET password_hash=excluded.password_hash,salt=excluded.salt' : ''};`;
  directory = await mkdtemp(join(tmpdir(), 'yearbook-cloudflare-admin-'));
  const path = join(directory, 'admin.sql');
  await writeFile(path, `${insert}\nDELETE FROM sessions WHERE username=${sqlString(username)};\n`, { mode: 0o600 });
  await runWrangler(['d1', 'execute', 'DB', remote ? '--remote' : '--local', '--file', path], { capture: true });
  console.log(`Admin berhasil disimpan pada D1 ${remote ? 'PRODUKSI' : 'lokal'}. Password tidak ditampilkan.`);
} catch (error) {
  console.error(error.message.includes('UNIQUE constraint') ? 'Admin sudah ada. Gunakan --replace untuk menggantinya secara sadar.' : error.message);
  process.exitCode = 1;
} finally {
  delete process.env.ADMIN_PASSWORD;
  if (directory && dirname(resolve(directory)) === resolve(tmpdir()) && directory.includes('yearbook-cloudflare-admin-')) await rm(directory, { recursive: true, force: true });
}
