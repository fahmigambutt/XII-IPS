import test from 'node:test';
import assert from 'node:assert/strict';
import { getVisitorIP } from '../workers/security.js';

const secret = 'proxy-token-fixture-with-enough-random-looking-content';
const egress = '198.51.100.18';
const visitor = '203.0.113.32';
const request = headers => new Request('https://yearbook.workers.dev/api/messages', { headers: { 'CF-Connecting-IP': egress, ...headers } });

test('Proxy IP: an authenticated Vercel proxy separates visitors sharing an egress IP', async () => {
  assert.equal(await getVisitorIP(request({ 'x-yearbook-proxy-token': secret, 'x-vercel-forwarded-for': visitor }), secret), visitor);
  assert.equal(await getVisitorIP(request({ 'x-yearbook-proxy-token': secret, 'x-vercel-forwarded-for': '203.0.113.33' }), secret), '203.0.113.33');
  assert.equal(await getVisitorIP(request({ 'x-yearbook-proxy-token': secret, 'x-vercel-forwarded-for': '2001:db8::32' }), secret), '2001:db8::32');
});

test('Proxy IP: unsigned, incorrect and disabled proxy tokens cannot spoof a visitor', async () => {
  const forged = { Origin: 'https://kelasips.vercel.app', 'x-vercel-forwarded-for': visitor };
  assert.equal(await getVisitorIP(request(forged), secret), egress);
  for (const token of ['wrong', `${secret}x`, secret.slice(0, -1)]) {
    assert.equal(await getVisitorIP(request({ ...forged, 'x-yearbook-proxy-token': token }), secret), egress);
  }
  for (const disabled of [undefined, '', null]) {
    assert.equal(await getVisitorIP(request({ ...forged, 'x-yearbook-proxy-token': secret }), disabled), egress);
  }
});

test('Proxy IP: valid tokens still require one valid immutable Vercel IP header', async () => {
  for (const forwarded of ['', 'invalid', '203.0.113.32, 203.0.113.33', '203.0.113.32:443', '[2001:db8::32]', '999.1.2.3', '203.0.113.32/24']) {
    assert.equal(await getVisitorIP(request({ 'x-yearbook-proxy-token': secret, 'x-vercel-forwarded-for': forwarded }), secret), egress);
  }
  assert.equal(await getVisitorIP(request({ 'x-yearbook-proxy-token': secret, 'x-forwarded-for': visitor }), secret), egress);
  assert.equal(await getVisitorIP(new Request('https://yearbook.workers.dev/api/messages'), secret), 'unknown');
});

test('Proxy IP: visitor lookup leaves origin, cookies and the submitted body intact', async () => {
  const body = JSON.stringify({ recipientId: 1, body: 'Terima kasih sudah menjadi teman.' });
  const original = new Request('https://yearbook.workers.dev/api/messages', { method: 'POST', headers: { Origin: 'https://kelasips.vercel.app', Cookie: 'yearbook_session=fixture', 'Content-Type': 'application/json', 'CF-Connecting-IP': egress, 'x-yearbook-proxy-token': secret, 'x-vercel-forwarded-for': visitor }, body });
  assert.equal(await getVisitorIP(original, secret), visitor);
  assert.equal(original.headers.get('Origin'), 'https://kelasips.vercel.app');
  assert.equal(original.headers.get('Cookie'), 'yearbook_session=fixture');
  assert.equal(original.headers.get('CF-Connecting-IP'), egress);
  assert.equal(await original.text(), body);
});
