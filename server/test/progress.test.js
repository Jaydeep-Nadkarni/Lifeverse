import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { pillarScore } from '../src/modules/life/score.js';
import { EVERY_DAY, clearData, data, openTestApp, passMinutes } from './helpers.js';

const START = new Date('2027-01-10T06:00:00Z');
let t;

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: START });
  t = await openTestApp('progress-test');
});
beforeEach(async () => {
  vi.setSystemTime(START);
  await clearData();
});
afterAll(async () => {
  vi.useRealTimers();
  await mongoose.disconnect();
});

const addHabit = (pillar, more) =>
  data(t.asAsha('post', '/habits', { pillar, title: pillar, schedule: EVERY_DAY, ...more }));
const record = (id, day, status) =>
  t.asAsha('put', `/habits/${id}/records/2027-01-${day}`, { status });
const focus = async (minutes) => {
  await t.asAsha('post', '/focus/sessions', { plannedMinutes: minutes });
  passMinutes(minutes);
  await t.asAsha('get', '/focus');
};

describe('area score', () => {
  it.each([
    ['too little is recorded', [1, 1], null],
    ['everything is done', [1, 1, 1], 100],
    ['a part counts as that part', [1, 1, 0.3, 0.7], 75],
    ['all is skipped', [0, 0, 0], 0],
  ])('%s', (_, shares, score) => {
    expect(pillarScore(shares)).toBe(score);
  });
});

describe('progress', () => {
  it('shows each area and goal, and leaves the unknown unknown', async () => {
    const { id } = await addHabit('health', { startDate: '2027-01-01' });
    for (const [day, status] of [
      ['03', 'completed'],
      ['08', 'completed'],
      ['09', 'partial'],
      ['10', 'skipped'],
    ]) {
      await record(id, day, status);
    }
    await focus(30);
    const { from, to, pillars, totals } = await data(t.asAsha('get', '/progress'));
    expect([from, to]).toEqual(['2027-01-04', '2027-01-10']);
    // The timer is its own thing and changes no area.
    expect(totals).toEqual({ scheduled: 7, completed: 1, partial: 1, skipped: 1 });
    expect(pillars[0]).toMatchObject({ completed: 1, partial: 1, score: 50, previousScore: null });
    expect(pillars.slice(1).every(({ score, goals }) => !score && !goals.length)).toBe(true);
    const [{ days }] = pillars[0].goals;
    expect(days.map(({ status }) => status)).toEqual([
      ...[null, null, null, null],
      ...['completed', 'partial', 'skipped'],
    ]);
    expect((await data(t.asBen('get', '/progress'))).totals.completed).toBe(0);
  });

  it('shows how the amount of a goal grew', async () => {
    const reading = { kind: 'count', target: { value: 10, unit: 'pages' }, startDate: '2027-01-01' };
    const { id } = await addHabit('wellness', reading);
    for (const [index, value] of [4, 5, 6, 10, 11, 12].entries()) {
      await t.asAsha('put', `/habits/${id}/records/2027-01-0${index + 4}`, { value });
    }
    const { pillars } = await data(t.asAsha('get', '/progress'));
    expect(pillars[3].goals[0]).toMatchObject({ unit: 'pages', first: 5, last: 11 });
    expect(pillars[3].score).toBe(75);
  });

  it('accepts only the offered periods and needs sign-in', async () => {
    await addHabit('health');
    const { pillars } = await data(t.asAsha('get', '/progress?days=30'));
    expect(pillars[0].goals[0].days).toHaveLength(30);
    expect((await t.asAsha('get', '/progress?days=8')).status).toBe(400);
    expect((await t.anyone('get', '/progress')).status).toBe(401);
  });
});

describe('timer history', () => {
  it('adds up each day for its owner, without any area', async () => {
    await focus(25);
    await focus(50);
    const days = await data(t.asAsha('get', '/focus/history?days=7'));
    expect(days).toHaveLength(7);
    expect(days.at(-1)).toEqual({ localDate: '2027-01-10', minutes: 75, sessions: 2 });
    expect((await data(t.asBen('get', '/focus/history'))).at(-1).minutes).toBe(0);
    expect((await t.asAsha('get', '/focus/history?days=0')).status).toBe(400);
    expect((await t.anyone('get', '/focus/history')).status).toBe(401);
  });
});

describe('achievements', () => {
  const earned = async (as = t.asAsha) => {
    const { achievements } = await data(as('get', '/achievements'));
    return achievements.filter(({ earnedAt }) => earnedAt).map(({ code }) => code);
  };

  it('awards once, keeps it, and pays coins but no XP', async () => {
    await focus(25);
    const before = await data(t.asAsha('get', '/rewards'));
    const all = await Promise.all([1, 2, 3].map(() => t.asAsha('get', '/achievements')));
    expect(all.map(({ status }) => status)).toEqual([200, 200, 200]);
    expect(await earned()).toEqual(['first-focus']);
    const after = await data(t.asAsha('get', '/rewards'));
    expect([after.coins - before.coins, after.xp - before.xp]).toEqual([5, 0]);
    expect((await data(t.asAsha('get', '/achievements'))).newlyEarned).toEqual([]);
    expect(await earned(t.asBen)).toEqual([]);
  });

  it('does not take back what was earned', async () => {
    const { id } = await addHabit('health');
    await record(id, '10', 'completed');
    expect(await earned()).toEqual(['first-step']);
    await t.asAsha('delete', `/habits/${id}/records/2027-01-10`);
    expect(await earned()).toEqual(['first-step']);
  });

  it('sees a day on which all four pillars were tended', async () => {
    for (const pillar of ['health', 'wealth', 'career', 'wellness']) {
      const { id } = await addHabit(pillar);
      await record(id, '10', 'partial');
    }
    expect(await earned()).toEqual(['balanced']);
  });

  it('needs sign-in', async () => {
    expect((await t.anyone('get', '/achievements')).status).toBe(401);
  });
});
