import { InputError } from '../server/validation.js';
import { isIP } from 'node:net';

const encoder = new TextEncoder();
const iterations = 100000;
const hashPrefix = `pbkdf2-sha256$${iterations}$`;
const hex = value => Array.from(new Uint8Array(value), byte => byte.toString(16).padStart(2, '0')).join('');

export function randomHex(bytes = 32) {
  return hex(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function sha256(value) {
  return hex(await crypto.subtle.digest('SHA-256', typeof value === 'string' ? encoder.encode(value) : value));
}

export async function hmac(secret, value) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}

export async function hashPassword(password, salt = randomHex()) {
  if (typeof password !== 'string' || typeof salt !== 'string' || !/^[a-f0-9]{64}$/.test(salt)) throw new TypeError('Password atau salt tidak valid.');
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations }, key, 256);
  return { salt, hash: hashPrefix + hex(bits) };
}

function equalStrings(left, right) {
  let difference = left.length ^ right.length;
  for (let i = 0; i < Math.max(left.length, right.length); i++) difference |= (left.charCodeAt(i) || 0) ^ (right.charCodeAt(i) || 0);
  return difference === 0;
}

export async function getVisitorIP(request, proxySecret) {
  const direct = request.headers.get('CF-Connecting-IP') || 'unknown';
  const token = request.headers.get('x-yearbook-proxy-token');
  const forwarded = request.headers.get('x-vercel-forwarded-for');
  if (typeof proxySecret !== 'string' || !proxySecret || !token || !forwarded || !isIP(forwarded)) return direct;
  // Compare fixed-length digests so token length/content does not control
  // comparison work. A public Origin or forwarded header alone grants no trust.
  const [provided, expected] = await Promise.all([sha256(token), sha256(proxySecret)]);
  return equalStrings(provided, expected) ? forwarded : direct;
}

export async function checkPassword(password, salt, expected) {
  const supported = typeof salt === 'string' && /^[a-f0-9]{64}$/.test(salt) && typeof expected === 'string' && /^pbkdf2-sha256\$100000\$[a-f0-9]{64}$/.test(expected);
  const actual = await hashPassword(typeof password === 'string' ? password : '', supported ? salt : '0'.repeat(64));
  return supported && equalStrings(actual.hash, expected);
}

export function validateCredentials(username, password) {
  if (typeof username !== 'string' || !/^[a-zA-Z0-9_.@-]{3,80}$/.test(username)) throw new InputError('Username harus 3–80 karakter (huruf, angka, titik, @, garis bawah, tanda hubung).');
  if (typeof password !== 'string' || password.length < 12 || password.length > 256) throw new InputError('Password baru harus 12–256 karakter.');
}

function parseOrigin(value, label) {
  let url;
  try { url = new URL(value); } catch { throw new InputError(`${label} tidak valid.`, 403); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new InputError(`${label} tidak valid.`, 403);
  return url.origin;
}

export function checkOrigin(request, publicOrigins = '') {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
  const origin = request.headers.get('Origin');
  if (!origin) return;
  const normalized = parseOrigin(origin, 'Origin');
  if (normalized === new URL(request.url).origin) return;
  const allowed = String(publicOrigins || '').split(',').map(value => value.trim()).filter(Boolean).map(value => parseOrigin(value, 'PUBLIC_ORIGINS'));
  if (!allowed.includes(normalized)) throw new InputError('Permintaan lintas origin ditolak.', 403);
}

export function sessionCookie(request, value, maxAge) {
  const url = new URL(request.url);
  const localDevelopment = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  return `yearbook_session=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${localDevelopment ? '' : '; Secure'}`;
}
