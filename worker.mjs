import schema from './migrations/0001_roadmap.sql';
import { HttpError, guarded, json, limitedJson, methodNotAllowed, requireConfig, validateProgress } from './functions/_shared/backend.js';
import { onRequestGet as login } from './functions/auth/login.js';
import { onRequestGet as callback } from './functions/auth/callback.js';
import { onRequestPost as logout } from './functions/auth/logout.js';
import { onRequestGet as session } from './functions/api/session.js';
import { onRequestPatch as saveProgress, onRequestPost as acknowledgeProgress } from './functions/api/progress.js';

const progressSource = 'https://cloud-infra-study-tracker.alicelsdev.chatgpt.site/api/progress';
const progressQuery = 'SELECT payload FROM roadmap_progress WHERE id = 1';
const initialStatements = schema.split(';').map(sql => sql.trim()).filter(Boolean);

const readProgress = guarded(async ({ env }) => {
  requireConfig(env, 'DB');
  const db = env.DB;
  let row;
  try {
    row = await db.prepare(progressQuery).first();
  } catch {
    try {
      await db.batch(initialStatements.map(sql => db.prepare(sql)));
      row = await db.prepare(progressQuery).first();
    } catch {
      throw new HttpError(503, 'progress_database_unavailable');
    }
  }
  if (row) return json(JSON.parse(row.payload));

  let initial;
  try {
    const response = await fetch(progressSource, { redirect: 'error', signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('Progress source unavailable');
    initial = validateProgress(await limitedJson(response, false));
  } catch {
    throw new HttpError(503, 'progress_source_unavailable');
  }
  try {
    await db.prepare('INSERT INTO roadmap_progress (id, payload) VALUES (1, ?) ON CONFLICT(id) DO NOTHING')
      .bind(JSON.stringify(initial)).run();
    row = await db.prepare(progressQuery).first();
  } catch {
    throw new HttpError(503, 'progress_import_failed');
  }
  return json(JSON.parse(row.payload));
});

const tokenProbeUntil = Date.parse('2026-11-30T13:46:20.944Z');

const tokenProbe = guarded(async ({ request, env }) => {
  if (Date.now() >= tokenProbeUntil) throw new HttpError(404, 'not_found');
  const nonce = request.headers.get('X-Roadmap-Diagnostic') ?? '';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce));
  const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  if (hash !== '267545736dbb8485948e4f873b31837ce20238d98ee45d6b3572cb281e7efb79') throw new HttpError(404, 'not_found');
  requireConfig(env, 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET');
  const clientId = env.GITHUB_CLIENT_ID.trim();
  const clientSecret = env.GITHUB_CLIENT_SECRET.trim();
  const requestJson = async (url, options) => {
    try {
      const r = await fetch(url, { ...options, redirect: 'manual', signal: AbortSignal.timeout(12000) });
      const data = await r.json().catch(() => null);
      return {
        status: r.status,
        code: ['incorrect_client_credentials', 'bad_verification_code', 'redirect_uri_mismatch', 'Not Found', 'Bad credentials'].find(code => code === data?.error || code === data?.message) ?? null,
        githubRequest: r.headers.has('x-github-request-id'),
        json: Boolean(data)
      };
    } catch (error) {
      return { transport: error.name === 'TimeoutError' ? 'timeout' : 'fetch_failed' };
    }
  };
  const headers = { Accept: 'application/json', 'User-Agent': 'cloud-infra-roadmap' };
  const [exchange, app] = await Promise.all([
    requestJson('https://github.com/login/oauth/access_token', {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: clientId, client_secret: 'diagnostic-placeholder', code: '00000000000000000000' }).toString()
    }),
    requestJson('https://api.github.com/applications/' + encodeURIComponent(clientId) + '/token', {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json', Authorization: 'Basic ' + btoa(clientId + ':' + clientSecret) },
      body: JSON.stringify({ access_token: 'diagnostic-placeholder' })
    })
  ]);
  return json({ exchange, app, spaces: env.GITHUB_CLIENT_ID !== clientId || env.GITHUB_CLIENT_SECRET !== clientSecret });
});

const routes = new Map([
  ['/api/oauth-connection-check', { GET: tokenProbe }],
  ['/auth/login', { GET: login }],
  ['/auth/callback', { GET: callback }],
  ['/auth/logout', { POST: logout }],
  ['/api/session', { GET: session }],
  ['/api/progress', { GET: readProgress, PATCH: saveProgress, POST: acknowledgeProgress }]
]);

export default {
  fetch(request, env) {
    const route = routes.get(new URL(request.url).pathname);
    if (!route) return env.ASSETS.fetch(request);

    const handler = Object.hasOwn(route, request.method) ? route[request.method] : methodNotAllowed;
    return handler({ request, env });
  }
};
