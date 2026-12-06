import { json, cookie, makeToken, getPassword, safeEqual, rateState, TTL } from '../_shared.js';

export async function onRequestPost({ request, env }) {
  const rl = await rateState(request, env);
  if (rl.limited) return json(429, { ok: false, error: 'too_many_attempts', retryAfter: 600 });

  let body = {};
  try { body = await request.json(); } catch (_) {}

  if (typeof body.password === 'string' && body.password.length <= 64 &&
      await safeEqual(body.password.trim(), getPassword(env))) {
    return json(200, { ok: true, redirect: '/love' }, { 'Set-Cookie': cookie(request, await makeToken(env, 0), TTL) });
  }

  if (rl.enabled) await env.LG_KV.put(rl.key, String(rl.count + 1), { expirationTtl: 600 });
  const extra = rl.enabled ? { attemptsLeft: Math.max(0, 4 - rl.count) } : {};
  return json(401, { ok: false, error: 'wrong_password', ...extra });
}
