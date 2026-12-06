import { json, readSession, loveData } from '../_shared.js';

export async function onRequestPost({ request, env }) {
  const s = await readSession(request, env);
  if (!s) return json(401, { ok: false, error: 'no_session' });
  if (s.confirms < 3) return json(403, { ok: false, error: 'not_confirmed' });
  return json(200, { ok: true, data: loveData });
}
