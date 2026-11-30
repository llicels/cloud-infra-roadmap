import { guarded, json, randomSecret, digest, pkceChallenge, nowSeconds,
  cookie, STATE_COOKIE, HttpError } from '../_shared/backend.js';

export const onRequestGet = guarded(async ({ request, env }) => {
  const required = ['DB', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'OWNER_GITHUB_ID'];
  const missing = required.filter(name => !env[name] || (typeof env[name] === 'string' && !env[name].trim()));
  if (missing.length) return json({ error: 'configuration_required', missing }, 503);
  if (request.headers.get('Sec-Fetch-Site') === 'cross-site') throw new HttpError(403, 'invalid_origin');

  const state = randomSecret();
  const verifier = randomSecret();
  const now = nowSeconds();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM roadmap_oauth_states WHERE expires_at <= ?').bind(now),
    env.DB.prepare('DELETE FROM roadmap_sessions WHERE expires_at <= ?').bind(now),
    env.DB.prepare('INSERT INTO roadmap_oauth_states (id, verifier, expires_at) VALUES (?, ?, ?)')
      .bind(await digest(state), verifier, now + 600)
  ]);

  const url = new URL('https://github.com/login/oauth/authorize');
  url.search = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: new URL('/auth/callback', request.url).href,
    state,
    code_challenge: await pkceChallenge(verifier),
    code_challenge_method: 'S256',
    allow_signup: 'false'
  }).toString();
  return new Response(null, { status: 302, headers: {
    Location: url.href, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
    'Set-Cookie': cookie(STATE_COOKIE, state, 600)
  } });
});

export { methodNotAllowed as onRequest } from '../_shared/backend.js';
