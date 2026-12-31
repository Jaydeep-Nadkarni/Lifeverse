import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { createApp } from '../src/app.js';
import { AppError } from '../src/http/errors.js';
import { createLogger } from '../src/logger.js';
import { Session } from '../src/modules/auth/model.js';
import { User } from '../src/modules/users/model.js';

const people = {
  'asha-credential': { googleSub: 'google-asha', name: 'Asha Rao' },
  'ben-credential': { googleSub: 'google-ben', name: 'Ben' },
  'nameless-credential': { googleSub: 'google-nameless' },
};

async function fakeVerifier(credential) {
  if (!people[credential]) throw new AppError(401, 'UNAUTHENTICATED', 'Not verified.');
  return people[credential];
}

function buildApp(overrides) {
  return createApp({
    logger: createLogger('silent'),
    isDatabaseReady: () => true,
    corsOrigins: [],
    verifyGoogleCredential: fakeVerifier,
    ...overrides,
  });
}

let app;
const signIn = (credential, extra) =>
  request(app)
    .post('/api/v1/auth/google')
    .send({ credential, ...extra });
const as = (token, method, path) =>
  request(app)[method](`/api/v1${path}`).set('Authorization', `Bearer ${token}`);

beforeAll(async () => {
  await mongoose.connect(inject('mongoUri'), { dbName: 'auth-test' });
  await Promise.all([User.init(), Session.init()]);
});
beforeEach(async () => {
  await Promise.all([User.deleteMany(), Session.deleteMany()]);
  app = buildApp(); // Also resets the rate-limit counters.
});
afterAll(() => mongoose.disconnect());

describe('POST /auth/google', () => {
  it('creates a profile on first sign-in', async () => {
    const res = await signIn('asha-credential', { timezone: 'Asia/Kolkata' });
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data.user).toMatchObject({ displayName: 'Asha Rao', timezone: 'Asia/Kolkata' });
    expect(res.text).not.toContain('google-asha');
  });

  it('returns the same profile later and keeps the user’s edits', async () => {
    const first = (await signIn('asha-credential', { timezone: 'Asia/Kolkata' })).body.data;
    await as(first.token, 'patch', '/me').send({ displayName: 'A.' });

    const second = (await signIn('asha-credential', { timezone: 'Europe/Paris' })).body.data;
    expect(second.user).toEqual({ ...first.user, displayName: 'A.' });
    expect(second.token).not.toBe(first.token);
  });

  it('creates one profile when the same person signs in twice at once', async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => signIn('asha-credential')));
    expect(results.map((res) => res.status)).toEqual(Array(8).fill(200));
    expect(await User.countDocuments()).toBe(1);
  });

  it('copes with a missing name and an unusable timezone', async () => {
    const res = await signIn('nameless-credential', { timezone: '+05:30' });
    expect(res.body.data.user).toMatchObject({ displayName: 'New user', timezone: 'UTC' });
  });

  it('rejects an unverified credential without creating anything', async () => {
    const res = await signIn('forged');
    expect(res.status).toBe(401);
    expect(await User.countDocuments()).toBe(0);
    expect(await Session.countDocuments()).toBe(0);
  });

  it.each([[{}], [{ credential: 5 }], [{ credential: 'asha-credential', userId: 'x' }]])(
    'rejects body %j',
    async (body) => {
      const res = await request(app).post('/api/v1/auth/google').send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    },
  );

  it('stores only a hash of the session token', async () => {
    const { token } = (await signIn('asha-credential')).body.data;
    const [session] = await Session.find().lean();
    expect(JSON.stringify(session)).not.toContain(token);
  });

  it('limits repeated attempts', async () => {
    for (let i = 0; i < 30; i += 1) await signIn('forged');
    const res = await signIn('asha-credential');
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });

  it('says when sign-in is not set up or the database is down', async () => {
    app = buildApp({ verifyGoogleCredential: undefined });
    expect((await signIn('asha-credential')).status).toBe(503);
    app = buildApp({ isDatabaseReady: () => false });
    expect((await signIn('asha-credential')).body.error.code).toBe('SERVICE_UNAVAILABLE');
  });
});

describe('sessions', () => {
  it.each([undefined, 'Bearer', 'Bearer short', `Bearer ${'a'.repeat(43)}`, `Basic ${'a'.repeat(43)}`])(
    'rejects Authorization %j',
    async (header) => {
      const req = request(app).get('/api/v1/me');
      const res = await (header ? req.set('Authorization', header) : req);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    },
  );

  it('rejects an expired session even before MongoDB removes it', async () => {
    const { token } = (await signIn('asha-credential')).body.data;
    await Session.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    expect((await as(token, 'get', '/me')).status).toBe(401);
  });

  it('signs out one device and leaves the others alone', async () => {
    const phone = (await signIn('asha-credential')).body.data.token;
    const laptop = (await signIn('asha-credential')).body.data.token;

    expect((await as(phone, 'delete', '/auth/session')).status).toBe(204);
    expect((await as(phone, 'get', '/me')).status).toBe(401);
    expect((await as(laptop, 'get', '/me')).status).toBe(200);
  });
});

describe('/me', () => {
  it('keeps two users apart', async () => {
    const asha = (await signIn('asha-credential')).body.data;
    const ben = (await signIn('ben-credential')).body.data;
    await as(asha.token, 'patch', '/me').send({ displayName: 'Changed' });

    const res = await as(ben.token, 'get', '/me');
    expect(res.body.data).toEqual(ben.user);
  });

  it('saves a trimmed name and a timezone', async () => {
    const { token } = (await signIn('asha-credential')).body.data;
    const changes = { displayName: '  Asha  ', timezone: 'America/New_York' };
    const res = await as(token, 'patch', '/me').send(changes);
    expect(res.status).toBe(200);
    expect((await as(token, 'get', '/me')).body.data).toMatchObject({
      displayName: 'Asha',
      timezone: 'America/New_York',
    });
  });

  it.each([
    [{}],
    [{ displayName: '   ' }],
    [{ displayName: 'x'.repeat(81) }],
    [{ timezone: 'Mars/Olympus' }],
    [{ timezone: '+05:30' }],
    [{ googleSub: 'google-ben' }],
  ])('rejects %j', async (changes) => {
    const { token } = (await signIn('asha-credential')).body.data;
    const res = await as(token, 'patch', '/me').send(changes);
    expect(res.status).toBe(400);
    expect(res.body.error.details.length).toBeGreaterThan(0);
  });
});
