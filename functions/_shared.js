// Shared helpers for the Cloudflare Pages Functions (no server memory here,
// so the session lives in a signed cookie that cannot be forged or edited).
import loveData from '../data/love.json';

const enc = new TextEncoder();
const dec = new TextDecoder();
export const TTL = 30 * 60; // session lifetime in seconds
export { loveData };

export const getPassword = (env) => String(env.LOVE_PASSWORD || '1431122');

async function hmacKey(env) {
  // Set SESSION_SECRET in Cloudflare for extra safety; otherwise it is derived from the password.
  const secret = env.SESSION_SECRET || 'lg-session:' + getPassword(env);
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

const toB64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function makeToken(env, confirms) {
  const payload = toB64u(enc.encode(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + TTL, c: confirms })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(payload));
  return payload + '.' + toB64u(sig);
}

export async function readSession(request, env) {
  const m = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)lg_session=([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)/);
  if (!m) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(env), fromB64u(m[2]), enc.encode(m[1]));
    if (!ok) return null;
    const data = JSON.parse(dec.decode(fromB64u(m[1])));
    if (!data.exp || data.exp < Date.now() / 1000) return null;
    return { confirms: Math.min(3, Math.max(0, data.c | 0)) };
  } catch (_) { return null; }
}

export function cookie(request, token, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `lg_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`;
}

export function json(status, obj, extra = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });
}

export async function safeEqual(a, b) {
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

// Optional brute-force limit: bind a KV namespace called LG_KV to enable it.
export async function rateState(request, env) {
  if (!env.LG_KV) return { enabled: false, count: 0 };
  const key = 'fail:' + (request.headers.get('CF-Connecting-IP') || 'unknown');
  const count = parseInt(await env.LG_KV.get(key), 10) || 0;
  return { enabled: true, key, count, limited: count >= 5 };
}
