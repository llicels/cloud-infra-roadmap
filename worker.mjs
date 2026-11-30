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

const tokenProbeUntil = Date.parse('2026-11-30T13:57:54.356Z');

const tokenProbe = guarded(async () => {
  if (Date.now() >= tokenProbeUntil) throw new HttpError(404, 'not_found');
  const headers = { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'cloud-infra-roadmap' };
  try {
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST', headers, redirect: 'manual', signal: AbortSignal.timeout(12000),
      body: 'client_id=diagnostic-placeholder&client_secret=diagnostic-placeholder&code=diagnostic-placeholder'
    });
    const type = response.headers.get('content-type') ?? '';
    const parsed = type.includes('application/json') ? await response.json().catch(() => null) : null;
    return json({
      status: response.status,
      json: Boolean(parsed),
      recognizedError: ['incorrect_client_credentials', 'bad_verification_code', 'redirect_uri_mismatch'].includes(parsed?.error),
      redirect: Boolean(response.headers.get('location')),
      challenge: response.headers.get('cf-mitigated') === 'challenge'
    });
  } catch (error) {
    return json({ transport: error.name === 'TimeoutError' ? 'timeout' : 'fetch_failed' });
  }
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
