import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { createLogger } from '../src/logger.js';
import { signInWithGoogle } from '../src/modules/auth/service.js';
import { Habit } from '../src/modules/habits/model.js';
import { HabitRecord } from '../src/modules/habits/record-model.js';
import { Task } from '../src/modules/tasks/model.js';

const app = createApp({
  logger: createLogger('silent'),
  isDatabaseReady: () => true,
  corsOrigins: [],
});
let asha; // Asia/Kolkata
let ben; // America/Los_Angeles

const as = (token, method, path) =>
  request(app)[method](`/api/v1${path}`).set('Authorization', `Bearer ${token}`);
const post = async (token, path, body) => (await as(token, 'post', path).send(body)).body.data;
const dashboard = async (token, query = '') =>
  (await as(token, 'get', `/dashboard${query}`)).body.data;
const daily = { pillar: 'health', title: 'Walk', schedule: { daysOfWeek: [1, 2, 3, 4, 5, 6, 7] } };

beforeAll(async () => {
  // Monday 4 January 2027, 01:30 in Kolkata. Still Sunday the 3rd in Los Angeles.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-03T20:00:00Z') });
  await mongoose.connect(inject('mongoUri'), { dbName: 'daily-test' });
  await Promise.all([Habit.init(), HabitRecord.init(), Task.init()]);
  const signIn = async (googleSub, timezone) => (await signInWithGoogle({ googleSub, timezone })).token;
  asha = await signIn('a', 'Asia/Kolkata');
  ben = await signIn('b', 'America/Los_Angeles');
});
beforeEach(async () => {
  vi.setSystemTime(new Date('2027-01-03T20:00:00Z'));
  await Promise.all([Habit.deleteMany(), HabitRecord.deleteMany(), Task.deleteMany()]);
});
afterAll(async () => {
  vi.useRealTimers();
  await mongoose.disconnect();
});

describe('habit records', () => {
  it('saves one record per day however often and however quickly it is sent', async () => {
    const { id } = await post(asha, '/habits', daily);
    const send = () =>
      as(asha, 'put', `/habits/${id}/records/2027-01-04`).send({ status: 'completed', value: 30 });
    const results = await Promise.all(Array.from({ length: 6 }, send));
    expect(results.map((res) => res.status)).toEqual(Array(6).fill(200));
    expect(await HabitRecord.countDocuments()).toBe(1);
  });

  it('replaces the whole record and can clear it', async () => {
    const { id } = await post(asha, '/habits', daily);
    const path = `/habits/${id}/records/2027-01-04`;
    await as(asha, 'put', path).send({ status: 'completed', value: 30 });
    const res = await as(asha, 'put', path).send({ status: 'skipped' });
    expect(res.body.data).toEqual({ localDate: '2027-01-04', status: 'skipped', value: null });

    expect((await as(asha, 'delete', path)).status).toBe(204);
    expect((await as(asha, 'delete', path)).status).toBe(204);
    expect(await HabitRecord.countDocuments()).toBe(0);
  });

  it('decides what is a future day by the user’s own timezone', async () => {
    const hers = await post(asha, '/habits', daily);
    const his = await post(ben, '/habits', daily);
    expect([hers.startDate, his.startDate]).toEqual(['2027-01-04', '2027-01-03']);

    const save = async (token, id) =>
      (await as(token, 'put', `/habits/${id}/records/2027-01-04`).send({ status: 'completed' }))
        .status;
    expect(await save(asha, hers.id)).toBe(200);
    expect(await save(ben, his.id)).toBe(400);
  });

  it('rejects bad input and other people’s habits', async () => {
    const { id } = await post(asha, '/habits', daily);
    const put = async (token, date, body) =>
      (await as(token, 'put', `/habits/${id}/records/${date}`).send(body)).status;
    expect(await put(asha, '2027-02-30', { status: 'completed' })).toBe(400);
    expect(await put(asha, '2027-01-04', { status: 'missed' })).toBe(400);
    expect(await put(asha, '2027-01-04', { status: 'partial', value: -1 })).toBe(400);
    expect(await put(ben, '2027-01-03', { status: 'completed' })).toBe(404);
    expect((await as(ben, 'delete', `/habits/${id}/records/2027-01-04`)).status).toBe(404);
  });
});

describe('tasks', () => {
  it('requires sign-in', async () => {
    const id = new mongoose.Types.ObjectId();
    const responses = await Promise.all([
      request(app).get('/api/v1/tasks'),
      request(app).post('/api/v1/tasks').send({ title: 'x' }),
      request(app).patch(`/api/v1/tasks/${id}`).send({ title: 'x' }),
      request(app).delete(`/api/v1/tasks/${id}`),
      request(app).get('/api/v1/dashboard'),
      request(app).put(`/api/v1/habits/${id}/records/2027-01-01`).send({ status: 'partial' }),
    ]);
    expect(responses.map((res) => res.status)).toEqual(Array(6).fill(401));
  });

  it('creates a task once for repeated and simultaneous sends', async () => {
    const body = { title: 'Pay rent', clientId: '7f0c2a4e-8a51-4e0f-9a43-0c1d2e3f4a5b' };
    const results = await Promise.all(
      Array.from({ length: 5 }, () => as(asha, 'post', '/tasks').send(body)),
    );
    expect(results.filter((res) => res.status === 201)).toHaveLength(1);
    expect(new Set(results.map((res) => res.body.data.id)).size).toBe(1);

    expect((await as(ben, 'post', '/tasks').send(body)).status).toBe(201);
    await post(asha, '/tasks', { title: 'No client ID' });
    await post(asha, '/tasks', { title: 'No client ID' });
    expect(await Task.countDocuments()).toBe(4);
  });

  it('completes, keeps the first completion time, and reopens', async () => {
    const { id } = await post(asha, '/tasks', { title: 'Read' });
    const patch = async (body) => (await as(asha, 'patch', `/tasks/${id}`).send(body)).body.data;

    expect((await patch({ status: 'completed' })).completedAt).toBe('2027-01-03T20:00:00.000Z');
    vi.setSystemTime(new Date('2027-01-05T00:00:00Z'));
    expect((await patch({ status: 'completed' })).completedAt).toBe('2027-01-03T20:00:00.000Z');
    expect(await patch({ status: 'open' })).toMatchObject({ status: 'open', completedAt: null });
  });

  it('edits and clears optional fields', async () => {
    const body = { title: 'Read', pillar: 'career', dueDate: '2027-01-10', notes: 'Ch. 1' };
    const task = await post(asha, '/tasks', body);
    const res = await as(asha, 'patch', `/tasks/${task.id}`).send({ pillar: null, dueDate: null });
    expect(res.body.data).toEqual({ ...task, pillar: null, dueDate: null });
  });

  it.each([
    [{ title: ' ' }],
    [{ title: 'x', pillar: 'fame' }],
    [{ title: 'x', dueDate: '2027-02-30' }],
    [{ title: 'x', clientId: 'abc' }],
    [{ title: 'x', status: 'completed' }],
  ])('rejects %j', async (body) => {
    expect((await as(asha, 'post', '/tasks').send(body)).status).toBe(400);
  });

  it('pages through tasks without gaps or repeats', async () => {
    for (let i = 1; i <= 5; i += 1) await post(asha, '/tasks', { title: `T${i}` });
    const titles = [];
    let cursor = '';
    do {
      const { tasks, nextCursor } = (await as(asha, 'get', `/tasks?limit=2${cursor}`)).body.data;
      titles.push(...tasks.map((task) => task.title));
      cursor = nextCursor && `&cursor=${nextCursor}`;
    } while (cursor);
    expect(titles).toEqual(['T5', 'T4', 'T3', 'T2', 'T1']);
  });

  it('hides one user’s tasks from another', async () => {
    const { id } = await post(asha, '/tasks', { title: 'Private', dueDate: '2027-01-03' });
    expect((await as(ben, 'get', '/tasks')).body.data.tasks).toEqual([]);
    expect((await as(ben, 'patch', `/tasks/${id}`).send({ title: 'Mine' })).status).toBe(404);
    expect((await as(ben, 'delete', `/tasks/${id}`)).status).toBe(404);
    expect((await dashboard(ben)).tasks.due).toEqual([]);
    expect((await as(asha, 'delete', `/tasks/${id}`)).status).toBe(204);
    expect((await as(asha, 'delete', `/tasks/${id}`)).status).toBe(404);
  });
});

describe('GET /dashboard', () => {
  it('always has four pillars and follows the user’s day', async () => {
    const hers = await dashboard(asha);
    expect(hers).toMatchObject({ localDate: '2027-01-04', today: '2027-01-04' });
    expect(hers.pillars.map(({ pillar }) => pillar)).toEqual([
      'health',
      'wealth',
      'career',
      'wellness',
    ]);
    expect((await dashboard(ben)).localDate).toBe('2027-01-03');
  });

  it('shows scheduled habits as not recorded until the user says otherwise', async () => {
    const walk = await post(asha, '/habits', daily);
    await post(asha, '/habits', { ...daily, title: 'Stretch' });
    await post(asha, '/habits', { ...daily, title: 'Weekend run', schedule: { daysOfWeek: [6, 7] } });
    await as(asha, 'put', `/habits/${walk.id}/records/2027-01-04`).send({ status: 'completed' });

    const [health] = (await dashboard(asha)).pillars;
    expect(health.habits.map(({ title, record }) => [title, record?.status ?? null])).toEqual([
      ['Walk', 'completed'],
      ['Stretch', null],
    ]);
    expect(health.summary).toEqual({
      scheduled: 2,
      completed: 1,
      partial: 0,
      skipped: 0,
      notRecorded: 1,
    });
  });

  it('includes an unscheduled habit only on days it was recorded', async () => {
    const sunday = await post(asha, '/habits', {
      ...daily,
      schedule: { daysOfWeek: [7] },
      startDate: '2027-01-01',
    });
    expect((await dashboard(asha)).pillars[0].habits).toEqual([]);
    await as(asha, 'put', `/habits/${sunday.id}/records/2027-01-04`).send({ status: 'partial' });
    const { habits, summary } = (await dashboard(asha)).pillars[0];
    expect(habits).toMatchObject([{ scheduled: false, record: { status: 'partial' } }]);
    expect(summary).toMatchObject({ scheduled: 0, partial: 1, notRecorded: 0 });
  });

  it('keeps history: nothing before the start date, still there before archiving', async () => {
    const { id } = await post(asha, '/habits', { ...daily, startDate: '2027-01-02' });
    await as(asha, 'patch', `/habits/${id}`).send({ archived: true });
    const shown = async (date) => (await dashboard(asha, `?date=${date}`)).pillars[0].habits.length;
    expect([
      await shown('2027-01-01'),
      await shown('2027-01-02'),
      await shown('2027-01-03'),
      await shown('2027-01-04'),
    ]).toEqual([0, 1, 1, 0]);
  });

  it('separates due and overdue tasks and counts completed ones', async () => {
    await post(asha, '/tasks', { title: 'Today', dueDate: '2027-01-04' });
    await post(asha, '/tasks', { title: 'Late', dueDate: '2027-01-02' });
    await post(asha, '/tasks', { title: 'Later', dueDate: '2027-01-09' });
    await post(asha, '/tasks', { title: 'Someday' });
    const done = await post(asha, '/tasks', { title: 'Done', dueDate: '2027-01-04' });
    await as(asha, 'patch', `/tasks/${done.id}`).send({ status: 'completed' });

    const { tasks } = await dashboard(asha);
    expect(tasks.due.map(({ title }) => title)).toEqual(['Today']);
    expect(tasks.overdue.map(({ title }) => title)).toEqual(['Late']);
    expect(tasks.completed).toBe(1);
  });

  it('rejects an impossible date', async () => {
    expect((await as(asha, 'get', '/dashboard?date=2027-02-30')).status).toBe(400);
  });
});
