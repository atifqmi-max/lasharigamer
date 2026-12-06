import { json, cookie, makeToken, readSession, TTL } from '../_shared.js';

export async function onRequestPost({ request, env }) {
  const s = await readSession(request, env);
  if (!s) return json(401, { ok: false, error: 'no_session' });
  const confirms = Math.min(3, s.confirms + 1);
  return json(200, { ok: true, confirms }, { 'Set-Cookie': cookie(request, await makeToken(env, confirms), TTL) });
}
