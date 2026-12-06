import { json, cookie } from '../_shared.js';

export async function onRequestPost({ request }) {
  return json(200, { ok: true }, { 'Set-Cookie': cookie(request, '', 0) });
}
