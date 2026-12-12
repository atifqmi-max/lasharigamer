'use strict';
/**
 * Lashari Gamer — tiny dependency-free static web server (for the VPS install).
 * The website is fully static: the private "My Love" page unlocks inside the
 * browser, so no API is needed. On Cloudflare Pages this file is not used.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

/* ---------- tiny .env loader (no packages needed) ---------- */
(function loadEnv() {
  try {
    const raw = fs.readFileSync(path.join(__dirname, '.env'), 'utf8');
    raw.split(/\r?\n/).forEach((line) => {
      if (!line.trim() || line.trim().startsWith('#')) return;
      const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    });
  } catch (_) { /* no .env file: defaults apply */ }
})();

const PORT = parseInt(process.env.PORT, 10) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Length': Buffer.byteLength(body), ...headers });
  res.end(body);
}

const server = http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');

  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed', { Allow: 'GET, HEAD' });

  let route;
  try { route = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch (_) { return send(res, 400, 'Bad request'); }
  if (route.includes('\0')) return send(res, 400, 'Bad request');

  if (route === '/health') return send(res, 200, '{"ok":true}', { 'Content-Type': 'application/json' });

  if (route === '/love') route = '/love.html';          // clean URL, like Cloudflare Pages
  if (route.endsWith('/')) route += 'index.html';

  const file = path.normalize(path.join(PUBLIC_DIR, route));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return send(res, 403, 'Forbidden');

  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' });
    const ext = path.extname(file).toLowerCase();
    const cache = ext === '.html' ? 'no-cache' : (['.webp', '.png', '.jpg'].includes(ext) ? 'public, max-age=604800' : 'public, max-age=300');
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Length': buf.length, 'Cache-Control': cache });
    res.end(req.method === 'HEAD' ? undefined : buf);
  });
});

server.listen(PORT, HOST, () => console.log(`Lashari Gamer is running on http://${HOST}:${PORT}`));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.close(() => process.exit(0)));
