import { methodNotAllowed } from './functions/_shared/backend.js';
import { onRequestGet as login } from './functions/auth/login.js';
import { onRequestGet as callback } from './functions/auth/callback.js';
import { onRequestPost as logout } from './functions/auth/logout.js';
import { onRequestGet as session } from './functions/api/session.js';
import { onRequestGet as readProgress, onRequestPatch as saveProgress, onRequestPost as acknowledgeProgress } from './functions/api/progress.js';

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
