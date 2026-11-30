import { guarded, validateProgress, limitedJson, sameOrigin, readSession,
  requireConfig, json, HttpError } from '../_shared/backend.js';

export const onRequestGet = guarded(async ({ env }) => {
  requireConfig(env, 'DB');
  const row = await env.DB.prepare('SELECT payload FROM roadmap_progress WHERE id = 1').first();
  return json(row ? JSON.parse(row.payload) : { version: 1, tasks: {}, checkpoint: {}, updated: null });
});

export const onRequestPatch = guarded(async ({ request, env }) => {
  sameOrigin(request);
  if (!(await readSession(request, env))) throw new HttpError(403, 'owner_required');
  const payload = validateProgress(await limitedJson(request));
  payload.updated = new Date().toISOString();
  await env.DB.prepare(
    'INSERT INTO roadmap_progress (id, payload) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload'
  ).bind(JSON.stringify(payload)).run();
  return json({ ok: true });
});

export const onRequestPost = () => json({ ok: true });

export { methodNotAllowed as onRequest } from '../_shared/backend.js';
