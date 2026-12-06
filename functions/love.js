import loveHtml from '../views/love.html';
import { cookie, makeToken, readSession, TTL } from './_shared.js';

// The private page is bundled inside the function, so it is never a public file.
export async function onRequestGet({ request, env }) {
  const s = await readSession(request, env);
  if (!s) return new Response(null, { status: 302, headers: { Location: '/#love', 'Cache-Control': 'no-store' } });
  return new Response(loveHtml, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; script-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      'Set-Cookie': cookie(request, await makeToken(env, 0), TTL), // every visit restarts the 3 confirmations
    },
  });
}
