import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createLogger } from '../src/logger.js';
import { signInWithGoogle } from '../src/modules/auth/service.js';
import { Habit } from '../src/modules/habits/model.js';

const walk = {
  pillar: 'health',
  title: 'Walk',
  schedule: { daysOfWeek: [5, 1, 3] },
  target: { value: 30, unit: 'minutes' },
  startDate: '2027-01-01',
};
let app;
let asha;
let ben;

const as = (token, method, path) =>
  request(app)[method](`/api/v1${path}`).set('Authorization', `Bearer ${token}`);
const create = async (token, body = walk) => (await as(token, 'post', '/habits').send(body)).body.data;

beforeAll(async () => {
  await mongoose.connect(inject('mongoUri'), { dbName: 'habits-test' });
  asha = (await signInWithGoogle({ googleSub: 'a', name: 'Asha' })).token;
  ben = (await signInWithGoogle({ googleSub: 'b', name: 'Ben' })).token;
});
beforeEach(async () => {
  await Habit.deleteMany();
  app = createApp({
    logger: createLogger('silent'),
    isDatabaseReady: () => true,
    corsOrigins: [],
  });
});
afterAll(() => mongoose.disconnect());

describe('habits', () => {
  it('requires sign-in on every route', async () => {
    const responses = await Promise.all([
      request(app).get('/api/v1/habits'),
      request(app).post('/api/v1/habits').send(walk),
      request(app).patch(`/api/v1/habits/${new mongoose.Types.ObjectId()}`).send({ title: 'x' }),
    ]);
    expect(responses.map((res) => res.status)).toEqual([401, 401, 401]);
  });

  it('creates a habit with ordered days and lists it', async () => {
    const res = await as(asha, 'post', '/habits').send(walk);
    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({
      ...walk,
      id: expect.any(String),
      kind: 'check',
      exercise: null,
      schedule: { daysOfWeek: [1, 3, 5], timesPerWeek: null },
      grows: false,
      growthLimit: null,
      private: false,
      archived: false,
    });
    expect((await as(asha, 'get', '/habits')).body.data).toEqual([res.body.data]);
  });

  it('defaults the target to once', async () => {
    const { target, ...rest } = walk;
    expect(target).toBeDefined();
    expect((await create(asha, rest)).target).toEqual({ value: 1, unit: 'times' });
  });

  it.each([
    ['unknown pillar', { pillar: 'fame' }],
    ['blank title', { title: '  ' }],
    ['no days', { schedule: { daysOfWeek: [] } }],
    ['repeated days', { schedule: { daysOfWeek: [1, 1] } }],
    ['a day outside the week', { schedule: { daysOfWeek: [0] } }],
    ['a zero target', { target: { value: 0, unit: 'km' } }],
    ['an impossible start date', { startDate: '2027-02-30' }],
    ['another owner', { userId: '64b000000000000000000000' }],
  ])('rejects %s on create and update', async (_, change) => {
    const { id } = await create(asha);
    const created = await as(asha, 'post', '/habits').send({ ...walk, ...change });
    const updated = await as(asha, 'patch', `/habits/${id}`).send(change);
    expect([created.status, updated.status]).toEqual([400, 400]);
    expect(await Habit.countDocuments()).toBe(1);
  });

  it('changes only the fields that were sent', async () => {
    const habit = await create(asha);
    const res = await as(asha, 'patch', `/habits/${habit.id}`).send({ title: 'Long walk' });
    expect(res.body.data).toEqual({ ...habit, title: 'Long walk' });
  });

  it('archives without losing the habit, keeps the first date, and restores', async () => {
    const { id } = await create(asha);
    await as(asha, 'patch', `/habits/${id}`).send({ archived: true });
    const { archivedAt } = await Habit.findById(id);
    await as(asha, 'patch', `/habits/${id}`).send({ archived: true });
    expect((await Habit.findById(id)).archivedAt).toEqual(archivedAt);

    expect((await as(asha, 'get', '/habits')).body.data).toEqual([]);
    const all = await as(asha, 'get', '/habits?includeArchived=true');
    expect(all.body.data).toMatchObject([{ id, archived: true }]);

    await as(asha, 'patch', `/habits/${id}`).send({ archived: false });
    expect((await as(asha, 'get', '/habits')).body.data).toHaveLength(1);
  });

  it('hides one user’s habits from another', async () => {
    const { id } = await create(asha);
    expect((await as(ben, 'get', '/habits?includeArchived=true')).body.data).toEqual([]);
    expect((await as(ben, 'patch', `/habits/${id}`).send({ title: 'Mine' })).status).toBe(404);
    expect((await Habit.findById(id)).title).toBe('Walk');
  });

  it('answers 404 for an ID that is not one', async () => {
    expect((await as(asha, 'patch', '/habits/nope').send({ title: 'x' })).status).toBe(404);
  });

  it('caps active habits when creating and restoring', async () => {
    const { id } = await create(asha);
    const { userId } = await Habit.findById(id);
    await as(asha, 'patch', `/habits/${id}`).send({ archived: true });
    await Habit.insertMany(Array.from({ length: 100 }, () => ({ ...walk, userId })));

    expect((await as(asha, 'post', '/habits').send(walk)).status).toBe(409);
    expect((await as(asha, 'patch', `/habits/${id}`).send({ archived: false })).status).toBe(409);
    expect((await as(ben, 'post', '/habits').send(walk)).status).toBe(201);
  });
});
