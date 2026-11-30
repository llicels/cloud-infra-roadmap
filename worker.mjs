import schema from './migrations/0001_roadmap.sql';
import { guarded, json, limitedJson, methodNotAllowed, requireConfig, validateProgress } from './functions/_shared/backend.js';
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
  try {
    const row = await db.prepare(progressQuery).first();
    if (row) return json(JSON.parse(row.payload));
  } catch (error) {
    if (!/no such table: (?:main\.)?roadmap_progress\b/i.test(error.message)) throw error;
    await db.batch(initialStatements.map(sql => db.prepare(sql)));
  }

  const response = await fetch(progressSource, { redirect: 'error', signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error('Progress source unavailable');
  const initial = validateProgress(await limitedJson(response, false));
  await db.prepare('INSERT INTO roadmap_progress (id, payload) VALUES (1, ?) ON CONFLICT(id) DO NOTHING')
    .bind(JSON.stringify(initial)).run();
  const row = await db.prepare(progressQuery).first();
  return json(JSON.parse(row.payload));
});

const routes = new Map([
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
