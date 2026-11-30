import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse
} from '@simplewebauthn/server';
import {
  cookie, digest, guarded, HttpError, json, limitedJson, nowSeconds, randomSecret,
  readCookie, requireConfig, sameOrigin, SESSION_COOKIE, SESSION_SECONDS
} from './backend.js';
import { enrollmentExpires, enrollmentHash } from './passkey-enrollment.js';

const RP_ID = 'cloud-infra-roadmap.alicelsdev.workers.dev';
const ORIGIN = 'https://' + RP_ID;
const CHALLENGE_COOKIE = '__Host-roadmap_passkey';
const CHALLENGE_SECONDS = 300;
const schemas = [
  'CREATE TABLE IF NOT EXISTS roadmap_passkey (owner_id INTEGER PRIMARY KEY CHECK (owner_id = 1), credential TEXT NOT NULL, counter INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS roadmap_passkey_challenges (id TEXT PRIMARY KEY, operation TEXT NOT NULL, challenge TEXT NOT NULL, expires_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS roadmap_passkey_expiry ON roadmap_passkey_challenges (expires_at)'
];
const select = 'SELECT credential, counter FROM roadmap_passkey WHERE owner_id = 1';

async function currentCredential(db) {
  try {
    return await db.prepare(select).first();
  } catch {
    await db.batch(schemas.map(sql => db.prepare(sql)));
    return db.prepare(select).first();
  }
}

async function checkEnrollment(token, existing) {
  if (existing) throw new HttpError(409, 'passkey_already_registered');
  if (Date.now() >= enrollmentExpires || typeof token !== 'string' ||
      !/^[a-f0-9]{64}$/.test(token) || await digest(token) !== enrollmentHash) {
    throw new HttpError(403, 'passkey_enrollment_invalid');
  }
}

async function beginChallenge(db, operation, options) {
  const nonce = randomSecret();
  const now = nowSeconds();
  await db.batch([
    db.prepare('DELETE FROM roadmap_passkey_challenges WHERE expires_at <= ?').bind(now),
    db.prepare('INSERT INTO roadmap_passkey_challenges (id, operation, challenge, expires_at) VALUES (?, ?, ?, ?)')
      .bind(await digest(nonce), operation, options.challenge, now + CHALLENGE_SECONDS)
  ]);
  return json(options, 200, { 'Set-Cookie': cookie(CHALLENGE_COOKIE, nonce, CHALLENGE_SECONDS) });
}

async function consumeChallenge(request, db, operation) {
  const nonce = readCookie(request, CHALLENGE_COOKIE);
  if (!nonce) throw new HttpError(400, 'passkey_challenge_expired');
  const row = await db.prepare(
    'DELETE FROM roadmap_passkey_challenges WHERE id = ? AND operation = ? AND expires_at > ? RETURNING challenge'
  ).bind(await digest(nonce), operation, nowSeconds()).first();
  if (!row) throw new HttpError(400, 'passkey_challenge_expired');
  return row.challenge;
}

async function sessionResponse(request, env) {
  const id = randomSecret();
  const previous = readCookie(request, SESSION_COOKIE);
  const writes = [env.DB.prepare(
    'INSERT INTO roadmap_sessions (id, github_id, login, expires_at) VALUES (?, ?, ?, ?)'
  ).bind(await digest(id), String(env.OWNER_GITHUB_ID), 'llicels', nowSeconds() + SESSION_SECONDS)];
  if (previous) writes.push(env.DB.prepare('DELETE FROM roadmap_sessions WHERE id = ?').bind(await digest(previous)));
  await env.DB.batch(writes);
  const response = json({ ok: true });
  response.headers.append('Set-Cookie', cookie(SESSION_COOKIE, id, SESSION_SECONDS));
  response.headers.append('Set-Cookie', cookie(CHALLENGE_COOKIE, '', 0));
  return response;
}

export const passkey = guarded(async ({ request, env }) => {
  sameOrigin(request);
  if (new URL(request.url).origin !== ORIGIN) throw new HttpError(403, 'invalid_origin');
  requireConfig(env, 'DB', 'OWNER_GITHUB_ID');
  const input = await limitedJson(request);
  const action = input?.action;
  const db = env.DB;
  const saved = await currentCredential(db);

  if (action === 'register-options') {
    await checkEnrollment(input.enrollment, saved);
    const options = await generateRegistrationOptions({
      rpName: 'Cloud & Infra Roadmap', rpID: RP_ID,
      userName: 'llicels', userDisplayName: 'Alice', userID: new TextEncoder().encode('roadmap-owner'),
      attestationType: 'none',
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' }
    });
    return beginChallenge(db, 'register', options);
  }

  if (action === 'register-verify') {
    await checkEnrollment(input.enrollment, saved);
    const challenge = await consumeChallenge(request, db, 'register');
    const registration = await verifyRegistrationResponse({
      response: input.credential, expectedChallenge: challenge, expectedOrigin: ORIGIN,
      expectedRPID: RP_ID, requireUserVerification: true
    }).catch(() => null);
    if (!registration?.verified || !registration.registrationInfo) {
      throw new HttpError(403, 'passkey_not_verified');
    }
    const { id, publicKey, counter, transports } = registration.registrationInfo.credential;
    const record = JSON.stringify({ id, publicKey: Array.from(publicKey), transports });
    const created = await db.prepare(
      'INSERT INTO roadmap_passkey (owner_id, credential, counter) VALUES (1, ?, ?) ON CONFLICT(owner_id) DO NOTHING'
    ).bind(record, counter).run();
    if (created.meta.changes !== 1) throw new HttpError(409, 'passkey_already_registered');
    return sessionResponse(request, env);
  }

  if (action !== 'login-options' && action !== 'login-verify') throw new HttpError(400, 'invalid_passkey_action');
  if (!saved) throw new HttpError(404, 'passkey_not_registered');
  const credential = JSON.parse(saved.credential);
  if (action === 'login-options') {
    const options = await generateAuthenticationOptions({
      rpID: RP_ID, userVerification: 'required',
      allowCredentials: [{ id: credential.id, transports: credential.transports }]
    });
    return beginChallenge(db, 'login', options);
  }

  const challenge = await consumeChallenge(request, db, 'login');
  const authentication = await verifyAuthenticationResponse({
    response: input.credential, expectedChallenge: challenge, expectedOrigin: ORIGIN, expectedRPID: RP_ID,
    requireUserVerification: true,
    credential: { ...credential, publicKey: Uint8Array.from(credential.publicKey), counter: saved.counter }
  }).catch(() => null);
  if (!authentication?.verified) throw new HttpError(403, 'passkey_not_verified');
  const updated = await db.prepare(
    'UPDATE roadmap_passkey SET counter = ? WHERE owner_id = 1 AND counter = ?'
  ).bind(authentication.authenticationInfo.newCounter, saved.counter).run();
  if (updated.meta.changes !== 1) throw new HttpError(409, 'passkey_challenge_expired');
  return sessionResponse(request, env);
});
