'use strict';
/**
 * Lashari Gamer — tiny dependency-free web server.
 *  - serves the public website from /public
 *  - protects the private "My Love" page behind a password
 *  - releases the private details only after 3 confirmations (checked server-side)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/* ---------- tiny .env loader (no packages needed) ---------- */
(function loadEnv() {
  try {
    const raw = fs.readFileSync(path.join(__dirname, '.env'), 'utf8');
    raw.split(/\r?\n/).forEach((line) => {
      if (!line.trim() || line.trim().startsWith('#')) return;
      const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (!m) return;
      const val = m[2].replace(/^(['"])(.*)\1$/, '$2');
      if (!(m[1] in process.env)) process.env[m[1]] = val;
    });
  } catch (_) { /* no .env file: defaults apply */ }
})();

const PORT = parseInt(process.env.PORT, 10) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const LOVE_PASSWORD = process.env.LOVE_PASSWORD || '1431122';

const PUBLIC_DIR = path.join(__dirname, 'public');
const LOVE_VIEW = path.join(__dirname, 'views', 'love.html');
const SESSION_TTL = 30 * 60 * 1000;          // 30 minutes
const MAX_FAILS = 5;                          // wrong passwords allowed ...
const FAIL_WINDOW = 10 * 60 * 1000;           // ... per 10 minutes per visitor

const loveData = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'love.json'), 'utf8'));

/* ---------- sessions (in memory) ---------- */
const sessions = new Map(); // token -> { expires, confirms }

function createSession() {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { expires: Date.now() + SESSION_TTL, confirms: 0 });
  return token;
}
function getSession(req) {
  const m = (req.headers.cookie || '').match(/(?:^|;\s*)lg_session=([a-f0-9]{64})/);
  if (!m) return null;
  const data = sessions.get(m[1]);
  if (!data) return null;
  if (data.expires < Date.now()) { sessions.delete(m[1]); return null; }
  return { token: m[1], data };
}
function cookieHeader(req, token, maxAgeSec) {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const secure = proto === 'https' ? '; Secure' : '';
  return `lg_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeSec}${secure}`;
}

/* ---------- brute-force protection ---------- */
const fails = new Map(); // ip -> { count, resetAt }

function clientIp(req) {
  const remote = req.socket.remoteAddress || '';
  const fromLocal = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote);
  // trust proxy headers only when the request really comes from the local tunnel
  if (fromLocal) {
    return req.headers['cf-connecting-ip'] ||
      String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || remote;
  }
  return remote;
}
function failState(ip) {
  const now = Date.now();
  let f = fails.get(ip);
  if (!f || f.resetAt < now) { f = { count: 0, resetAt: now + FAIL_WINDOW }; fails.set(ip, f); }
  return f;
}

setInterval(() => {
  const now = Date.now();
  for (const [t, s] of sessions) if (s.expires < now) sessions.delete(t);
  for (const [ip, f] of fails) if (f.resetAt < now) fails.delete(ip);
}, 5 * 60 * 1000).unref();

/* ---------- helpers ---------- */
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
};

function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; img-src 'self' data:; script-src 'self'; connect-src 'self'; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; " +
    "frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
}

function sendJson(res, status, obj, headers = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(body);
}

function sendFile(req, res, file, cache) {
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': buf.length,
      'Cache-Control': cache,
    });
    res.end(req.method === 'HEAD' ? undefined : buf);
  });
}

function readJson(req, limit = 2048) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('Body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
      catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

/* ---------- API ---------- */
async function handleApi(req, res, route) {
  if (route === '/api/unlock') {
    const ip = clientIp(req);
    const f = failState(ip);
    if (f.count >= MAX_FAILS) {
      return sendJson(res, 429, { ok: false, error: 'too_many_attempts',
        retryAfter: Math.ceil((f.resetAt - Date.now()) / 1000) });
    }
    const body = await readJson(req);
    if (typeof body.password === 'string' && safeEqual(body.password.trim(), LOVE_PASSWORD)) {
      fails.delete(ip);
      const token = createSession();
      return sendJson(res, 200, { ok: true, redirect: '/love' },
        { 'Set-Cookie': cookieHeader(req, token, SESSION_TTL / 1000) });
    }
    f.count += 1;
    return sendJson(res, 401, { ok: false, error: 'wrong_password', attemptsLeft: Math.max(0, MAX_FAILS - f.count) });
  }

  const sess = getSession(req);
  if (!sess) return sendJson(res, 401, { ok: false, error: 'no_session' });

  switch (route) {
    case '/api/confirm':
      if (sess.data.confirms < 3) sess.data.confirms += 1;
      return sendJson(res, 200, { ok: true, confirms: sess.data.confirms });
    case '/api/cancel':
    case '/api/logout':
      sessions.delete(sess.token);
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': cookieHeader(req, '', 0) });
    case '/api/reveal':
      if (sess.data.confirms < 3) return sendJson(res, 403, { ok: false, error: 'not_confirmed' });
      return sendJson(res, 200, { ok: true, data: loveData });
    default:
      return sendJson(res, 404, { ok: false, error: 'not_found' });
  }
}

/* ---------- server ---------- */
const server = http.createServer(async (req, res) => {
  try {
    securityHeaders(res);
    const url = new URL(req.url, 'http://localhost');
    const route = url.pathname;

    if (req.method === 'POST' && route.startsWith('/api/')) return await handleApi(req, res, route);
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD, POST' }); return res.end();
    }

    if (route === '/health') return sendJson(res, 200, { ok: true });

    if (route === '/love') {
      const sess = getSession(req);
      if (!sess) { res.writeHead(302, { Location: '/#love', 'Cache-Control': 'no-store' }); return res.end(); }
      sess.data.confirms = 0; // every visit starts the 3-step confirmation from zero
      return sendFile(req, res, LOVE_VIEW, 'no-store');
    }

    // static files from /public only
    let rel;
    try { rel = decodeURIComponent(route); } catch (_) { res.writeHead(400); return res.end(); }
    if (rel.includes('\0')) { res.writeHead(400); return res.end(); }
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.normalize(path.join(PUBLIC_DIR, rel));
    if (!file.startsWith(PUBLIC_DIR + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }

    const ext = path.extname(file).toLowerCase();
    const cache = ext === '.html' ? 'no-cache' : (['.webp', '.png', '.jpg'].includes(ext) ? 'public, max-age=604800' : 'public, max-age=300');
    return sendFile(req, res, file, cache);
  } catch (err) {
    if (!res.headersSent) sendJson(res, 400, { ok: false, error: 'bad_request' });
    else res.end();
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Lashari Gamer is running on http://${HOST}:${PORT}`);
});

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.close(() => process.exit(0)));
