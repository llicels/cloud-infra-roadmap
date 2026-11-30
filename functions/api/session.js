import { guarded, readSession, json } from '../_shared/backend.js';

export const onRequestGet = guarded(async ({ request, env }) => {
  const session = await readSession(request, env);
  return json({ authenticated: Boolean(session), login: session?.login ?? null });
});

export { methodNotAllowed as onRequest } from '../_shared/backend.js';
