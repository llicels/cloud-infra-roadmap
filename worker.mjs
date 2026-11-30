import schema from './migrations/0001_roadmap.sql';
import { passkey } from './functions/_shared/passkey.js';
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

const routes = new Map([
  ['/auth/login', { GET: login }],
  ['/auth/passkey', { POST: passkey }],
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
