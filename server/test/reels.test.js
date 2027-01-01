import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { priceOf } from '../src/modules/reels/rules.js';
import { withRewards } from '../src/modules/rewards/service.js';
import { clearData, data, openTestApp } from './helpers.js';

const TODAY = '2027-01-04';
let t;

const earn = (coins) =>
  withRewards(t.asha.user.id, ({ setReward }) =>
    setReward({ sourceType: 'task', sourceId: 'x', title: 'Work', coins, xp: 0 }),
  );
const shop = (as = t.asAsha, date = TODAY) => data(as('get', `/reels?date=${date}`));
const buy = (input, as = t.asAsha) =>
  as('post', '/reels/purchases', {
    clientId: randomUUID(),
    localDate: TODAY,
    reels: 10,
    ...input,
  });

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-04T06:00:00Z') });
  t = await openTestApp('reels-test');
});
beforeEach(clearData);
afterAll(async () => {
  vi.useRealTimers();
  await mongoose.disconnect();
});

it('takes the coins once, however often a request arrives', async () => {
  await earn(30);
  const clientId = randomUUID();
  const results = await Promise.all([buy({ clientId }), buy({ clientId }), buy({ clientId })]);
  expect(results.map(({ status }) => status)).toEqual([201, 201, 201]);
  expect(await shop()).toMatchObject({ bought: 10, coins: 18 });
  expect((await data(buy({ reels: 5 }))).bought).toBe(15);
  const { entries } = await data(t.asAsha('get', '/rewards/history'));
  expect(entries[0]).toMatchObject({
    coins: -5,
    xp: 0,
    title: '5 more Reels',
    sourceType: 'reels',
  });
});

it('never lets the coins go below zero', async () => {
  await earn(20);
  const results = await Promise.all([buy(), buy(), buy()]);
  expect(results.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
  expect(await shop()).toMatchObject({ bought: 10, coins: 8 });
});

it('counts for one day and one user', async () => {
  await earn(50);
  await buy({ localDate: '2027-01-05' }); // The phone may already be a day ahead.
  expect((await shop()).bought).toBe(0);
  expect((await shop(t.asAsha, '2027-01-05')).bought).toBe(10);
  expect((await shop(t.asBen, '2027-01-05')).bought).toBe(0);
  expect((await buy({ localDate: '2027-01-09' })).status).toBe(409);
});

it.each([
  [1, 1],
  [5, 5],
  [7, 8],
  [10, 12],
  [13, 18],
  [20, 30],
  [100, 174],
])('%i cost %i coins', (reels, price) => {
  expect(priceOf(reels)).toBe(price);
});

it('sells any number', async () => {
  await earn(30);
  expect(await data(buy({ reels: 13 }))).toMatchObject({ bought: 13, coins: 12 });
  expect((await buy({ reels: 11 })).status).toBe(409); // 14 coins, and only 12 are left.
});

it('needs sign-in and a whole number', async () => {
  expect((await t.anyone('get', `/reels?date=${TODAY}`)).status).toBe(401);
  expect((await buy({}, t.anyone)).status).toBe(401);
  for (const bad of [
    { reels: 0 },
    { reels: -5 },
    { reels: 2.5 },
    { reels: 10000 },
    { price: 0 },
    { clientId: 'x' },
    { localDate: 'now' },
  ]) {
    expect((await buy(bad)).status).toBe(400);
  }
});
