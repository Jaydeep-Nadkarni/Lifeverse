import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { createLogger } from '../src/logger.js';
import { signInWithGoogle } from '../src/modules/auth/service.js';
import { FocusSession } from '../src/modules/focus/model.js';
import { RewardEntry, Wallet } from '../src/modules/rewards/model.js';
import { describeLevel, focusReward } from '../src/modules/rewards/rules.js';
import { withRewards } from '../src/modules/rewards/service.js';

const START = new Date('2027-01-04T06:00:00Z'); // 11:30 in Kolkata
const app = createApp({
  logger: createLogger('silent'),
  isDatabaseReady: () => true,
  corsOrigins: [],
});
let asha;
let ben;

const as = (token, method, path) =>
  request(app)[method](`/api/v1${path}`).set('Authorization', `Bearer ${token}`);
const data = async (pending) => (await pending).body.data;
const balance = async (token = asha.token) => {
  const { coins, xp } = await data(as(token, 'get', '/rewards'));
  return [coins, xp];
};
const start = (plannedMinutes = 25, token = asha.token) =>
  as(token, 'post', '/focus/sessions').send({ pillar: 'career', plannedMinutes });
const finish = (id, token = asha.token) => as(token, 'post', `/focus/sessions/${id}/finish`);
const passMinutes = (minutes) => vi.setSystemTime(Date.now() + minutes * 60_000);

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: START });
  await mongoose.connect(inject('mongoUri'), { dbName: 'rewards-test' });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  asha = await signInWithGoogle({ googleSub: 'a', timezone: 'Asia/Kolkata' });
  ben = await signInWithGoogle({ googleSub: 'b', timezone: 'UTC' });
});
beforeEach(async () => {
  vi.setSystemTime(START);
  await Promise.all([FocusSession.deleteMany(), RewardEntry.deleteMany(), Wallet.deleteMany()]);
});
afterAll(async () => {
  vi.useRealTimers();
  await mongoose.disconnect();
});

describe('rules', () => {
  it.each([
    [5, 0, 5, 2],
    [25, 0, 25, 10],
    [30, 0, 36, 12],
    [45, 0, 68, 18],
    [60, 0, 120, 24],
    [75, 0, 188, 30],
    [90, 0, 270, 36],
    [95, 0, 285, 38],
    [100, 0, 350, 40],
    [120, 0, 600, 48],
    [60, 230, 20, 4],
    [60, 240, 0, 0],
    [60, 500, 0, 0],
  ])('%i minutes after %i earlier earn %i coins and %i XP', (minutes, earlier, coins, xp) => {
    const timer = { minutes, earlierThatDay: earlier };
    expect(focusReward({ ...timer, completed: true })).toEqual({ coins, xp });
    expect(focusReward({ ...timer, completed: false })).toEqual({ coins: 0, xp });
  });

  it.each([
    [0, 1, 100],
    [99, 1, 100],
    [100, 2, 300],
    [299, 2, 300],
    [300, 3, 600],
  ])('%i XP is level %i', (xp, level, nextLevelAt) => {
    expect(describeLevel(xp)).toMatchObject({ level, nextLevelAt });
  });
});

describe('focus sessions', () => {
  it('requires sign-in', async () => {
    const paths = [
      ['get', '/focus'],
      ['post', '/focus/sessions'],
      ['post', '/focus/sessions/x/finish'],
      ['get', '/rewards'],
      ['get', '/rewards/history'],
    ];
    for (const [method, path] of paths) {
      expect((await request(app)[method](`/api/v1${path}`)).status).toBe(401);
    }
  });

  it('rewards a full session, and closes it even if nobody finished it', async () => {
    expect((await start(25)).status).toBe(201);
    passMinutes(10);
    expect((await data(as(asha.token, 'get', '/focus'))).active.remainingMs).toBe(15 * 60_000);

    passMinutes(600); // The browser was closed all day.
    const focus = await data(as(asha.token, 'get', '/focus'));
    expect(focus.active).toBeNull();
    expect(focus.recent).toMatchObject([
      {
        status: 'completed',
        minutes: 25,
        coins: 25,
        xp: 10,
        finishedAt: '2027-01-04T06:25:00.000Z',
      },
    ]);
    expect(await balance()).toEqual([25, 10]);
  });

  it('gives XP but no coins when stopped early', async () => {
    const { id } = await data(start(60));
    passMinutes(12);
    expect(await data(finish(id))).toMatchObject({ status: 'ended', minutes: 12, coins: 0, xp: 4 });
    expect(await balance()).toEqual([0, 4]);
  });

  it('pays once, however often and quickly it is finished', async () => {
    const { id } = await data(start(25));
    passMinutes(30);
    const results = await Promise.all([
      ...Array.from({ length: 5 }, () => finish(id)),
      as(asha.token, 'get', '/focus'),
    ]);
    expect(results.map((res) => res.status)).toEqual(Array(6).fill(200));
    expect(await balance()).toEqual([25, 10]);
    expect(await RewardEntry.countDocuments()).toBe(1);
  });

  it('allows one running session, also when started twice at once', async () => {
    const results = await Promise.all([start(), start(), start()]);
    expect(results.map((res) => res.status).sort()).toEqual([201, 409, 409]);
    expect((await start(25, ben.token)).status).toBe(201);
  });

  it('starts a new session once the old one has run out', async () => {
    await start(25);
    passMinutes(26);
    expect((await start(25)).status).toBe(201);
    expect(await balance()).toEqual([25, 10]);
  });

  it('stops paying after the daily limit and starts again the next day', async () => {
    for (let i = 0; i < 3; i += 1) {
      await start(120);
      passMinutes(120);
      await as(asha.token, 'get', '/focus');
    }
    expect(await balance()).toEqual([1200, 96]); // Four hours, not six.
    expect((await data(as(asha.token, 'get', '/focus'))).minutesToday).toBe(360);

    vi.setSystemTime(new Date('2027-01-05T06:00:00Z'));
    await start(25);
    passMinutes(25);
    await as(asha.token, 'get', '/focus');
    expect(await balance()).toEqual([1225, 106]);
  });

  it('adds up all focused time, also for each label', async () => {
    const focusOn = async (label, minutes) => {
      await as(asha.token, 'post', '/focus/sessions').send({ label, plannedMinutes: minutes });
      passMinutes(minutes);
      await as(asha.token, 'get', '/focus');
    };
    const empty = await data(as(asha.token, 'get', '/focus/stats'));
    expect(empty).toMatchObject({ today: 0, total: 0, sessions: 0, days: 0, labels: [] });

    await focusOn(' Study ', 60);
    vi.setSystemTime(new Date('2027-01-20T06:00:00Z'));
    await focusOn('Study', 25);
    await focusOn(null, 30);
    vi.setSystemTime(new Date('2027-01-28T06:00:00Z'));
    await focusOn('Reading', 15);

    expect(await data(as(asha.token, 'get', '/focus/stats'))).toEqual({
      today: 15,
      last7Days: 15,
      last30Days: 130,
      total: 130,
      sessions: 4,
      days: 3,
      labels: [
        { label: 'Study', minutes: 85 },
        { label: null, minutes: 30 },
        { label: 'Reading', minutes: 15 },
      ],
    });
    expect((await data(as(asha.token, 'get', '/dashboard'))).focus).toEqual({
      minutes: 15,
      totalMinutes: 130,
    });
    expect((await data(as(ben.token, 'get', '/focus/stats'))).total).toBe(0);
    const long = { label: 'x'.repeat(41), plannedMinutes: 25 };
    expect((await as(asha.token, 'post', '/focus/sessions').send(long)).status).toBe(400);
  });

  it('builds a city from the sessions, oldest first, that gains landmarks', async () => {
    const built = ({ landmarks }) => landmarks.filter((item) => item.built).map(({ id }) => id);
    const city = async (token) => data(as(token, 'get', '/focus/city'));
    expect(await city(asha.token)).toMatchObject({ totalMinutes: 0, buildings: [] });

    await start(50);
    passMinutes(50);
    expect(built(await city(asha.token))).toEqual([]);
    const { id } = await data(start(25));
    passMinutes(10); // Stopped early, which still builds.
    await finish(id);

    expect((await data(as(asha.token, 'get', '/focus'))).buildings).toBe(2);
    const now = await city(asha.token);
    expect(now.totalMinutes).toBe(60);
    expect(now.buildings.map(({ minutes }) => minutes)).toEqual([50, 10]);
    expect(built(now)).toEqual(['beacon']);
    expect((await city(ben.token)).buildings).toEqual([]);
    expect((await request(app).get('/api/v1/focus/city')).status).toBe(401);
  });

  it('keeps sessions private and rejects bad input', async () => {
    const { id } = await data(start());
    expect((await finish(id, ben.token)).status).toBe(404);
    expect((await finish('nope')).status).toBe(404);
    for (const plannedMinutes of [4, 121, 7.5, '25']) {
      expect((await start(plannedMinutes, ben.token)).status).toBe(400);
    }
  });
});

describe('habit and task rewards', () => {
  const everyDay = { daysOfWeek: [1, 2, 3, 4, 5, 6, 7] };

  it('follows the current state of a habit record', async () => {
    const habit = { pillar: 'health', title: 'Walk', schedule: everyDay };
    const { id } = await data(as(asha.token, 'post', '/habits').send(habit));
    const path = `/habits/${id}/records/2027-01-04`;
    const put = (status) => as(asha.token, 'put', path).send({ status });

    await Promise.all([put('completed'), put('completed'), put('completed')]);
    expect(await balance()).toEqual([2, 10]);
    await put('partial');
    expect(await balance()).toEqual([1, 5]);
    await put('skipped');
    expect(await balance()).toEqual([0, 0]);
    await put('completed');
    await as(asha.token, 'delete', path);
    await as(asha.token, 'delete', path);
    expect(await balance()).toEqual([0, 0]);
  });

  it('pays for a completed task, takes it back on reopen, and keeps it after deletion', async () => {
    const { id } = await data(as(asha.token, 'post', '/tasks').send({ title: 'Read' }));
    const patch = (body) => as(asha.token, 'patch', `/tasks/${id}`).send(body);

    await Promise.all([patch({ status: 'completed' }), patch({ status: 'completed' })]);
    expect(await balance()).toEqual([2, 5]);
    await patch({ status: 'open' });
    expect(await balance()).toEqual([0, 0]);
    await patch({ status: 'completed' });
    await as(asha.token, 'delete', `/tasks/${id}`);
    expect(await balance()).toEqual([2, 5]);
  });
});

describe('ledger', () => {
  const reward = { sourceType: 'task', sourceId: 't', title: 'T', coins: 3, xp: 7 };

  it('saves nothing when the change itself fails', async () => {
    const failing = withRewards(asha.user.id, async ({ setReward }) => {
      await setReward(reward);
      throw new Error('change failed');
    });
    await expect(failing).rejects.toThrow('change failed');
    expect(await RewardEntry.countDocuments()).toBe(0);
    expect(await balance()).toEqual([0, 0]);
  });

  it('keeps the wallet equal to the ledger under simultaneous changes', async () => {
    await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        withRewards(asha.user.id, ({ setReward }) =>
          setReward({ ...reward, sourceId: `t${i % 4}` }),
        ),
      ),
    );
    const entries = await RewardEntry.find();
    expect(entries).toHaveLength(4);
    expect(await balance()).toEqual([12, 28]);
  });

  it('lists history newest first, in pages, for its owner only', async () => {
    for (const sourceId of ['a', 'b', 'c']) {
      await withRewards(asha.user.id, ({ setReward }) =>
        setReward({ ...reward, sourceId, title: sourceId }),
      );
    }
    const first = await data(as(asha.token, 'get', '/rewards/history?limit=2'));
    expect(first.entries.map(({ title }) => title)).toEqual(['c', 'b']);
    const next = `/rewards/history?limit=2&cursor=${first.nextCursor}`;
    expect(await data(as(asha.token, 'get', next))).toMatchObject({
      entries: [{ title: 'a', coins: 3, xp: 7 }],
      nextCursor: null,
    });
    expect((await data(as(ben.token, 'get', '/rewards/history'))).entries).toEqual([]);
  });
});
