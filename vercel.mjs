import { DEFAULT_BACKEND_ORIGIN, backendOrigin } from './server/origins.js';

const origin = backendOrigin(process.env.YEARBOOK_API_URL ?? DEFAULT_BACKEND_ORIGIN);

// External rewrites keep cookies, API calls, and 3D texture URLs on one origin.
// D1 and R2 stay on Cloudflare Workers, never a temporary function disk.
export const config = {
  framework: 'vite',
  buildCommand: 'npm run build',
  outputDirectory: 'dist',
  routes: [
    { src: '/(.*)', headers: { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY' }, continue: true },
    {
      src: '/api/(.*)', dest: `${origin}/api/$1`,
      headers: { 'Cache-Control': 'no-store' },
      transforms: [{ type: 'request.headers', op: 'set', target: { key: 'x-yearbook-proxy-token' }, args: '$YEARBOOK_PROXY_SECRET', env: ['YEARBOOK_PROXY_SECRET'] }],
    },
    { src: '/uploads/(.*)', dest: `${origin}/uploads/$1` },
    { handle: 'filesystem' },
  ],
};
