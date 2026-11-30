import { sameOrigin, readSession, guarded, json, cookie, SESSION_COOKIE, STATE_COOKIE }
  from '../_shared/backend.js';

export const onRequestPost = guarded(async ({ request, env }) => {
  sameOrigin(request);
  const session = await readSession(request, env);
  if (session) await env.DB.prepare('DELETE FROM roadmap_sessions WHERE id = ?').bind(session.id).run();
  const response = json({ ok: true });
  response.headers.append('Set-Cookie', cookie(SESSION_COOKIE, '', 0));
  response.headers.append('Set-Cookie', cookie(STATE_COOKIE, '', 0));
  return response;
});

export { methodNotAllowed as onRequest } from '../_shared/backend.js';
