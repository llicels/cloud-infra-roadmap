import { requireConfig, randomSecret, digest, nowSeconds, cookie, readCookie, STATE_COOKIE,
  SESSION_COOKIE, SESSION_SECONDS, remoteFetch, githubHeaders, HttpError } from '../_shared/backend.js';

export async function onRequestGet({ request, env }) {
  const headers = new Headers({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  headers.append('Set-Cookie', cookie(STATE_COOKIE, '', 0));

  try {
    requireConfig(env, 'DB', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'OWNER_GITHUB_ID');
    const url = new URL(request.url);
    const state = url.searchParams.get('state');
    if (!state || state !== readCookie(request, STATE_COOKIE)) throw new HttpError(400, 'invalid_state');
    const pending = await env.DB.prepare(
      'DELETE FROM roadmap_oauth_states WHERE id = ? AND expires_at > ? RETURNING verifier'
    ).bind(await digest(state), nowSeconds()).first();
    if (!pending) throw new HttpError(400, 'invalid_state');
    if (url.searchParams.has('error')) throw new HttpError(400, 'authorization_denied');
    const code = url.searchParams.get('code');
    if (!code || code.length > 512) throw new HttpError(400, 'invalid_callback');

    const exchange = await remoteFetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'cloud-infra-roadmap' },
      body: new URLSearchParams({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        redirect_uri: new URL('/auth/callback', request.url).href,
        code,
        code_verifier: pending.verifier
      }).toString()
    }, 'github_token_unavailable');
    const exchangeBody = await exchange.json().catch(() => null);
    const oauthErrors = {
      incorrect_client_credentials: 'github_client_rejected',
      redirect_uri_mismatch: 'github_callback_mismatch',
      bad_verification_code: 'github_code_expired',
      unverified_user_email: 'github_email_unverified'
    };
    const githubError = exchangeBody?.error;
    if (Object.hasOwn(oauthErrors, githubError)) {
      throw new HttpError(400, oauthErrors[githubError]);
    }
    if (!exchange.ok || !exchangeBody) throw new HttpError(502, 'github_token_unavailable');
    const token = exchangeBody.access_token;
    if (typeof token !== 'string' || !token) throw new HttpError(401, 'oauth_failed');

    const response = await remoteFetch('https://api.github.com/user', { headers: githubHeaders(token) }, 'github_account_unavailable');
    if (response.status === 401) throw new HttpError(401, 'github_token_rejected');
    if (!response.ok) throw new HttpError(502, 'github_account_unavailable');
    const user = await response.json().catch(() => null);
    if (!user) throw new HttpError(502, 'github_account_unavailable');
    if (String(user.id) !== String(env.OWNER_GITHUB_ID) || typeof user.login !== 'string') {
      throw new HttpError(403, 'owner_required');
    }

    const secret = randomSecret();
    const previous = readCookie(request, SESSION_COOKIE);
    const statements = [env.DB.prepare(
      'INSERT INTO roadmap_sessions (id, github_id, login, expires_at) VALUES (?, ?, ?, ?)'
    ).bind(await digest(secret), String(user.id), user.login, nowSeconds() + SESSION_SECONDS)];
    if (previous) statements.push(env.DB.prepare('DELETE FROM roadmap_sessions WHERE id = ?').bind(await digest(previous)));
    await env.DB.batch(statements);
    headers.append('Set-Cookie', cookie(SESSION_COOKIE, secret, SESSION_SECONDS));
    headers.set('Location', '/tracker/');
  } catch (error) {
    const code = error instanceof HttpError ? error.code : 'service_unavailable';
    headers.set('Location', '/tracker/?auth_error=' + encodeURIComponent(code));
  }
  return new Response(null, { status: 302, headers });
}

export { methodNotAllowed as onRequest } from '../_shared/backend.js';
