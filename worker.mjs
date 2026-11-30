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

const importUntil = Date.parse('2026-11-30T13:18:24.770142+00:00');
const importPublicKey = 'MCowBQYDK2VwAyEAIQ0QbJ+Sjm7RR7K980wgL8c3SkAsJlkyIc1dgZRok6g=';

const receiveProgress = guarded(async ({ request, env }) => {
  if (Date.now() >= importUntil) throw new HttpError(404, 'not_found');
  requireConfig(env, 'DB');
  const signature = request.headers.get('X-Roadmap-Signature') ?? '';
  if (!/^[A-Za-z0-9+/]{86}==$/.test(signature)) throw new HttpError(403, 'invalid_signature');
  const value = validateProgress(await limitedJson(request));
  const payload = JSON.stringify(value);
  const key = await crypto.subtle.importKey('spki', Uint8Array.from(atob(importPublicKey), c => c.charCodeAt(0)), 'Ed25519', false, ['verify']);
  if (!(await crypto.subtle.verify('Ed25519', key, Uint8Array.from(atob(signature), c => c.charCodeAt(0)), new TextEncoder().encode(payload)))) {
    throw new HttpError(403, 'invalid_signature');
  }
  await env.DB.batch([
    ...initialStatements.map(sql => env.DB.prepare(sql)),
    env.DB.prepare('INSERT INTO roadmap_progress (id, payload) VALUES (1, ?) ON CONFLICT(id) DO NOTHING').bind(payload)
  ]);
  return json({ ok: true });
});

const routes = new Map([
  ['/api/import-progress', { POST: receiveProgress }],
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
