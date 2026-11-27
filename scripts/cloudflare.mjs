import '../server/environment.js';
import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';

export const projectDir = fileURLToPath(new URL('../', import.meta.url));
const wrangler = join(projectDir, 'node_modules/wrangler/bin/wrangler.js');
const configPath = join(projectDir, 'wrangler.jsonc');

export function runNode(args, { capture = false, env = {} } = {}) {
  return new Promise((resolve, reject) => {
    const childEnv = { ...process.env, WRANGLER_SEND_METRICS: 'false', ...env };
    delete childEnv.ADMIN_PASSWORD;
    delete childEnv.ADMIN_USERNAME;
    const child = spawn(process.execPath, args, { cwd: projectDir, env: childEnv, windowsHide: true, stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit' });
    let stdout = '', stderr = '';
    if (capture) { child.stdout.on('data', (part) => stdout += part); child.stderr.on('data', (part) => stderr += part); }
    child.on('error', reject);
    child.on('exit', (code) => code === 0 ? resolve(stdout) : reject(new Error(capture ? (stderr || stdout || `Perintah gagal (${code}).`).trim() : `Perintah gagal (${code}): node ${args[0]}`)));
  });
}
export const runWrangler = (args, options) => runNode([wrangler, ...args], options);

async function configuration() { return JSON.parse(await readFile(configPath, 'utf8')); }
async function saveConfiguration(value) { await writeFile(configPath, `${JSON.stringify(value, null, 2)}\n`); }

export async function setupCloudflare({ r2 = false } = {}) {
  let identity;
  try { identity = JSON.parse(await runWrangler(['whoami', '--json'], { capture: true })); }
  catch { throw new Error('Cloudflare belum login. Jalankan npm exec wrangler login, selesaikan login di browser, lalu ulangi perintah ini.'); }
  const config = await configuration();
  const accounts = identity.accounts ?? [];
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID || config.account_id || (accounts.length === 1 ? accounts[0].id : '');
  if (!accountId || !accounts.some((account) => account.id === accountId)) throw new Error('Pilih akun yang benar dengan CLOUDFLARE_ACCOUNT_ID. Tidak ada akun tunggal yang bisa dipilih otomatis.');
  if (config.account_id && config.account_id !== accountId) throw new Error('CLOUDFLARE_ACCOUNT_ID berbeda dari wrangler.jsonc. Periksa target akun sebelum deployment.');
  process.env.CLOUDFLARE_ACCOUNT_ID = accountId;
  if (!config.account_id) { config.account_id = accountId; await saveConfiguration(config); }
  const binding = config.d1_databases.find((item) => item.binding === 'DB');
  if (!binding) throw new Error('Binding D1 DB tidak ditemukan di wrangler.jsonc.');
  if (!binding.database_id) {
    let databases = JSON.parse(await runWrangler(['d1', 'list', '--json'], { capture: true }));
    let database = databases.find((item) => item.name === binding.database_name);
    if (!database) {
      await runWrangler(['d1', 'create', binding.database_name]);
      databases = JSON.parse(await runWrangler(['d1', 'list', '--json'], { capture: true }));
      database = databases.find((item) => item.name === binding.database_name);
    }
    if (!database?.uuid) throw new Error('D1 belum teridentifikasi. Periksa daftar database di Cloudflare sebelum mencoba lagi.');
    binding.database_id = database.uuid;
    await saveConfiguration(config);
  }
  if (r2 && !config.r2_buckets?.some((item) => item.binding === 'UPLOADS')) {
    // This never enables an R2 subscription. An already enabled R2 account is required.
    await runWrangler(['r2', 'bucket', 'list'], { capture: true });
    const name = 'xii-ips-uploads';
    try { await runWrangler(['r2', 'bucket', 'info', name], { capture: true }); }
    catch { await runWrangler(['r2', 'bucket', 'create', name]); }
    config.r2_buckets = [...(config.r2_buckets ?? []), { binding: 'UPLOADS', bucket_name: name }];
    await saveConfiguration(config);
  }
  await runWrangler(['d1', 'migrations', 'apply', 'DB', '--remote'], { env: { CI: 'true' } });
  return config;
}

async function main() {
  const command = process.argv[2] || 'check';
  if (command === 'check') {
    const identity = JSON.parse(await runWrangler(['whoami', '--json'], { capture: true }));
    console.log(`Cloudflare terhubung; ${identity.accounts?.length ?? 0} akun tersedia.`);
  } else if (command === 'dev') {
    await runNode([join(projectDir, 'node_modules/vite/bin/vite.js'), 'build']);
    await runWrangler(['d1', 'migrations', 'apply', 'DB', '--local'], { env: { CI: 'true' } });
    await runWrangler(['dev', '--ip', '127.0.0.1', '--port', '8787']);
  } else if (['deploy', 'setup', 'build'].includes(command)) {
    if (command !== 'build') await setupCloudflare({ r2: process.argv.includes('--r2') });
    if (command !== 'setup') {
      await runNode([join(projectDir, 'node_modules/vite/bin/vite.js'), 'build']);
      await runWrangler(command === 'build' ? ['deploy', '--dry-run', '--outdir', '.wrangler/build'] : ['deploy']);
    }
  } else throw new Error('Gunakan check, dev, setup, build, atau deploy.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((error) => { console.error(error.message); process.exitCode = 1; });
