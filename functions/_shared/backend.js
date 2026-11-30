// Pages Functions: no GitHub credential is ever returned to the browser.
export const SESSION_COOKIE = '__Host-roadmap_session';
export const STATE_COOKIE = '__Host-roadmap_oauth';
export const SESSION_SECONDS = 30 * 24 * 60 * 60;
export const MAX_BODY_BYTES = 32 * 1024;
const encoder = new TextEncoder();

export class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

export function json(value, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(value), { status, headers: {
    'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', ...extraHeaders
  } });
}

export function errorResponse(error) {
  // Never disclose upstream bodies, OAuth codes, tokens, or database errors.
  return json({ error: error instanceof HttpError ? error.code : 'service_unavailable' },
    error instanceof HttpError ? error.status : 503);
}

export function guarded(handler) {
  return async (context) => {
    try { return await handler(context); } catch (error) { return errorResponse(error); }
  };
}

export function cookie(name, value, age) {
  return `${name}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${age}`;
}

export function readCookie(request, name) {
  const values = (request.headers.get('Cookie') || '').split(';')
    .map(part => part.trim()).filter(part => part.startsWith(`${name}=`));
  if (values.length !== 1) return null;
  const value = values[0].slice(name.length + 1);
  return /^[a-f0-9]{64}$/.test(value) ? value : null;
}

export function randomSecret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
}

export async function digest(value) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

export const nowSeconds = () => Math.floor(Date.now() / 1000);

export function requireConfig(env, ...names) {
  if (names.some(name => !env[name])) throw new HttpError(503, 'configuration_required');
}

export function sameOrigin(request) {
  if (request.headers.get('Origin') !== new URL(request.url).origin ||
      request.headers.get('Sec-Fetch-Site') === 'cross-site') {
    throw new HttpError(403, 'invalid_origin');
  }
}

export function githubHeaders(token) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'cloud-infra-roadmap',
    'X-GitHub-Api-Version': '2022-11-28' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function remoteFetch(url, options = {}) {
  try { return await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(10000) }); }
  catch (_) { throw new HttpError(502, 'github_unavailable'); }
}

export async function pkceChallenge(verifier) {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(verifier));
  return btoa(String.fromCharCode(...new Uint8Array(hash)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function readSession(request, env) {
  const cookieValue = readCookie(request, SESSION_COOKIE);
  if (!cookieValue) return null;
  requireConfig(env, 'DB', 'OWNER_GITHUB_ID');
  const row = await env.DB.prepare(
    'SELECT id, github_id, login FROM roadmap_sessions WHERE id = ? AND expires_at > ?'
  ).bind(await digest(cookieValue), nowSeconds()).first();
  return row?.github_id === String(env.OWNER_GITHUB_ID) ? row : null;
}

export function validateProgress(value) {
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  if (!object(value) || value.version !== 1 || !object(value.tasks) || !object(value.checkpoint) ||
      typeof value.updated !== 'string' || value.updated.length > 40 || !Number.isFinite(Date.parse(value.updated)) ||
      Object.keys(value).some(key => !['version', 'tasks', 'checkpoint', 'updated'].includes(key))) {
    throw new HttpError(400, 'invalid_progress');
  }
  for (const entries of [value.tasks, value.checkpoint]) {
    if (Object.keys(entries).length > 1000 || Object.entries(entries).some(([key, checked]) =>
      !/^[a-zA-Z0-9_-]{1,100}$/.test(key) || ['__proto__', 'prototype', 'constructor'].includes(key) || typeof checked !== 'boolean')) {
      throw new HttpError(400, 'invalid_progress');
    }
  }
  return value;
}

export async function limitedJson(request, requireJsonType = true) {
  if (requireJsonType && !(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) {
    throw new HttpError(415, 'json_required');
  }
  if (Number(request.headers.get('Content-Length')) > MAX_BODY_BYTES) throw new HttpError(413, 'payload_too_large');
  if (!request.body) throw new HttpError(400, 'invalid_json');
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) { await reader.cancel(); throw new HttpError(413, 'payload_too_large'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); }
  catch (_) { throw new HttpError(400, 'invalid_json'); }
}

export const methodNotAllowed = () => json({ error: 'method_not_allowed' }, 405);
