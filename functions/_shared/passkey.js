import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse
} from '@simplewebauthn/server';
import {
  cookie, digest, guarded, HttpError, json, limitedJson, nowSeconds, randomSecret,
  readCookie, readSession, requireConfig, sameOrigin, SESSION_COOKIE, SESSION_SECONDS
} from './backend.js';
import { enrollmentExpires, enrollmentHash } from './passkey-enrollment.js';

const RP_ID = 'cloud-infra-roadmap.alicelsdev.workers.dev';
const ORIGIN = 'https://' + RP_ID;
const CHALLENGE_COOKIE = '__Host-roadmap_passkey';
const CHALLENGE_SECONDS = 300;
const PAIRING_SECONDS = 600;
const linkTable = 'CREATE TABLE IF NOT EXISTS roadmap_passkey_links (id TEXT PRIMARY KEY NOT NULL, session_id TEXT NOT NULL, expires_at INTEGER NOT NULL)';
const activeLink = `SELECT 1 FROM roadmap_passkey_links AS link
  JOIN roadmap_sessions AS session ON session.id = link.session_id
  WHERE link.id = ? AND link.expires_at > ? AND session.expires_at > ? AND session.github_id = ?`;
const schemas = [
  'CREATE TABLE IF NOT EXISTS roadmap_passkey (owner_id INTEGER PRIMARY KEY CHECK (owner_id = 1), credential TEXT NOT NULL, counter INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS roadmap_passkey_challenges (id TEXT PRIMARY KEY, operation TEXT NOT NULL, challenge TEXT NOT NULL, expires_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS roadmap_passkey_expiry ON roadmap_passkey_challenges (expires_at)',
  'CREATE TABLE IF NOT EXISTS roadmap_passkeys (id TEXT PRIMARY KEY NOT NULL, credential TEXT NOT NULL, counter INTEGER NOT NULL)',
  "INSERT OR IGNORE INTO roadmap_passkeys (id, credential, counter) SELECT json_extract(credential, '$.id'), credential, counter FROM roadmap_passkey WHERE owner_id = 1"
];
const select = 'SELECT id, credential, counter FROM roadmap_passkeys';

async function currentCredentials(db) {
  try {
    return (await db.prepare(select).all()).results;
  } catch {
    await db.batch(schemas.map(sql => db.prepare(sql)));
    return (await db.prepare(select).all()).results;
  }
}

async function createLink(env, session) {
  const token = randomSecret();
  const id = await digest(token);
  await env.DB.batch([
    env.DB.prepare(linkTable),
    env.DB.prepare('DELETE FROM roadmap_passkey_links'),
    env.DB.prepare('INSERT INTO roadmap_passkey_links (id, session_id, expires_at) VALUES (?, ?, ?)')
      .bind(id, session.id, nowSeconds() + PAIRING_SECONDS)
  ]);
  return json({ url: ORIGIN + '/tracker/#pair-passkey=' + token });
}

async function pairingId(env, token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
    throw new HttpError(403, 'passkey_link_invalid');
  }
  const id = await digest(token);
  const now = nowSeconds();
  await env.DB.prepare(linkTable).run();
  const valid = await env.DB.prepare(activeLink).bind(id, now, now, String(env.OWNER_GITHUB_ID)).first();
  if (!valid) throw new HttpError(403, 'passkey_link_invalid');
  return id;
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
  const adding = action === 'add-options' || action === 'add-verify';
  const registering = action === 'register-options' || action === 'register-verify';
  const pairing = action === 'pair-options' || action === 'pair-verify';
  if (adding || action === 'create-link') {
    const session = await readSession(request, env);
    if (!session) throw new HttpError(403, 'owner_required');
    if (action === 'create-link') return createLink(env, session);
  }
  const linkId = pairing ? await pairingId(env, input.pairing) : null;
  const saved = await currentCredentials(db);
  if (registering) await checkEnrollment(input.enrollment, saved.length > 0);
  const registrationOperation = pairing ? 'pair:' + linkId : adding ? 'add' : 'register';

  if (action === 'register-options' || action === 'add-options' || action === 'pair-options') {
    const options = await generateRegistrationOptions({
      rpName: 'Cloud & Infra Roadmap', rpID: RP_ID,
      userName: 'llicels', userDisplayName: 'Alice', userID: new TextEncoder().encode('roadmap-owner'),
      attestationType: 'none',
      excludeCredentials: saved.map(({ id }) => ({ id })),
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' }
    });
    return beginChallenge(db, registrationOperation, options);
  }

  if (action === 'register-verify' || action === 'add-verify' || action === 'pair-verify') {
    const challenge = await consumeChallenge(request, db, registrationOperation);
    const registration = await verifyRegistrationResponse({
      response: input.credential, expectedChallenge: challenge, expectedOrigin: ORIGIN,
      expectedRPID: RP_ID, requireUserVerification: true
    }).catch(() => null);
    if (!registration?.verified || !registration.registrationInfo) {
      throw new HttpError(403, 'passkey_not_verified');
    }
    const { id, publicKey, counter, transports } = registration.registrationInfo.credential;
    const record = JSON.stringify({ id, publicKey: Array.from(publicKey), transports });
    if (pairing) {
      const now = nowSeconds();
      const [created] = await db.batch([
        db.prepare('INSERT OR IGNORE INTO roadmap_passkeys (id, credential, counter) SELECT ?, ?, ? WHERE EXISTS (' + activeLink + ')')
          .bind(id, record, counter, linkId, now, now, String(env.OWNER_GITHUB_ID)),
        db.prepare('DELETE FROM roadmap_passkey_links WHERE id = ?').bind(linkId)
      ]);
      if (created.meta.changes !== 1) throw new HttpError(403, 'passkey_link_invalid');
      return sessionResponse(request, env);
    }
    const created = adding
      ? await db.prepare('INSERT OR IGNORE INTO roadmap_passkeys (id, credential, counter) VALUES (?, ?, ?)')
        .bind(id, record, counter).run()
      : await db.prepare('INSERT OR IGNORE INTO roadmap_passkeys (id, credential, counter) SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM roadmap_passkeys)')
        .bind(id, record, counter).run();
    if (created.meta.changes !== 1) throw new HttpError(409, 'passkey_already_registered');
    if (adding) return json({ ok: true }, 200, { 'Set-Cookie': cookie(CHALLENGE_COOKIE, '', 0) });
    return sessionResponse(request, env);
  }

  if (action !== 'login-options' && action !== 'login-verify') throw new HttpError(400, 'invalid_passkey_action');
  if (!saved.length) throw new HttpError(404, 'passkey_not_registered');
  if (action === 'login-options') {
    const options = await generateAuthenticationOptions({
      rpID: RP_ID, userVerification: 'required',
      allowCredentials: saved.map(({ id }) => ({ id }))
    });
    return beginChallenge(db, 'login', options);
  }

  const challenge = await consumeChallenge(request, db, 'login');
  const match = saved.find(({ id }) => id === input.credential?.id);
  if (!match) throw new HttpError(403, 'passkey_not_verified');
  const credential = JSON.parse(match.credential);
  const authentication = await verifyAuthenticationResponse({
    response: input.credential, expectedChallenge: challenge, expectedOrigin: ORIGIN, expectedRPID: RP_ID,
    requireUserVerification: true,
    credential: { ...credential, publicKey: Uint8Array.from(credential.publicKey), counter: match.counter }
  }).catch(() => null);
  if (!authentication?.verified) throw new HttpError(403, 'passkey_not_verified');
  const updated = await db.prepare(
    'UPDATE roadmap_passkeys SET counter = ? WHERE id = ? AND counter = ?'
  ).bind(authentication.authenticationInfo.newCounter, match.id, match.counter).run();
  if (updated.meta.changes !== 1) throw new HttpError(409, 'passkey_challenge_expired');
  return sessionResponse(request, env);
});
