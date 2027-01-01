import mongoose from 'mongoose';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { data, openTestApp } from './helpers.js';

let t;
const invite = (as) => data(as('get', '/invites'));
const redeem = (as, code) => as('post', '/invites/redeem', { code });
const coins = async (as) => (await data(as('get', '/rewards'))).coins;

beforeAll(async () => {
  t = await openTestApp('invites-test', {
    corsOrigins: ['http://localhost:5173', 'https://web.test'],
  });
});
afterAll(() => mongoose.disconnect());

it('gives everyone one code of their own, also when asked at once', async () => {
  const all = await Promise.all([invite(t.asAsha), invite(t.asAsha), invite(t.asAsha)]);
  expect(new Set(all.map(({ code }) => code)).size).toBe(1);
  expect(all[0]).toEqual({
    code: expect.stringMatching(/^[2-9A-HJKMNP-Z]{8}$/),
    friends: 0,
    coins: 100,
    hasRedeemed: false,
    link: 'https://web.test',
  });
  expect((await invite(t.asBen)).code).not.toBe(all[0].code);
  expect((await t.anyone('get', '/invites')).status).toBe(401);
});

it('pays the invited friend 100 coins, once', async () => {
  const { code } = await invite(t.asAsha);
  expect((await redeem(t.asAsha, code)).status).toBe(409); // The own code.
  expect((await redeem(t.asBen, 'ZZZZZZZZ')).status).toBe(404);
  expect((await redeem(t.asBen, 'short')).status).toBe(400);
  expect(await coins(t.asBen)).toBe(0);

  const written = ` ${code.slice(0, 4)}-${code.slice(4)} `.toLowerCase();
  const results = await Promise.all([redeem(t.asBen, written), redeem(t.asBen, written)]);
  expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect(await coins(t.asBen)).toBe(100);
  expect((await invite(t.asBen)).hasRedeemed).toBe(true);

  expect((await invite(t.asAsha)).friends).toBe(1);
  expect(await coins(t.asAsha)).toBe(0);
  expect((await t.anyone('post', '/invites/redeem', { code })).status).toBe(401);
});
