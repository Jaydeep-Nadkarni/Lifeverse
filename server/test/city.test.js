import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { describeDistrict } from '../src/modules/city/rules.js';
import { getPillarXp, withRewards } from '../src/modules/rewards/service.js';
import { clearData, data, openTestApp } from './helpers.js';

let t;
beforeAll(async () => {
  t = await openTestApp('city-test');
});
beforeEach(clearData);
afterAll(() => mongoose.disconnect());

const give = (coins, xp, pillar, sourceId = 'gift') =>
  withRewards(t.asha.user.id, ({ setReward }) =>
    setReward({ sourceType: 'task', sourceId, title: 'Gift', coins, xp, pillar }),
  );
const buy = (body, as = t.asAsha) =>
  as('post', '/city/decorations', {
    clientId: crypto.randomUUID(),
    district: 'health',
    type: 'bench',
    ...body,
  });

describe('districts', () => {
  it.each([
    [0, 1, 1],
    [19, 1, 1],
    [20, 2, 2],
    [60, 3, 3],
    [100_000, 100, 9],
  ])('%i XP is level %i with %i buildings', (points, level, count) => {
    const district = describeDistrict(points);
    expect(district.level).toBe(level);
    expect(district.buildings).toHaveLength(count);
    expect(district.levelStartsAt).toBeLessThanOrEqual(points);
    expect(district.nextLevelAt).toBeGreaterThan(points);
  });

  it('grow with the XP of their own pillar', async () => {
    await give(0, 25, 'career');
    await give(0, 7, null, 'other');
    const { districts, square } = await data(t.asAsha('get', '/city'));
    expect(districts.map(({ level }) => level)).toEqual([1, 1, 2, 1]);
    expect(square.points).toBe(7);
  });

  it('keep a reward with its first pillar when the source moves', async () => {
    await give(1, 5, 'health');
    await give(0, 0, 'career');
    expect(await getPillarXp(t.asha.user.id)).toMatchObject({ health: 0, career: 0, none: 0 });
  });
});

describe('decorations', () => {
  it('cost coins, and never more than there are', async () => {
    await give(25, 0, null);
    const results = await Promise.all([buy(), buy(), buy()]);
    expect(results.map(({ status }) => status).sort()).toEqual([201, 201, 409]);
    const city = await data(t.asAsha('get', '/city'));
    expect(city.coins).toBe(5);
    expect(city.districts[0].decorations).toHaveLength(2);
    expect((await data(t.asBen('get', '/city'))).districts[0].decorations).toEqual([]);
  });

  it('are bought once when a request is repeated', async () => {
    await give(50, 0, null);
    const body = { clientId: crypto.randomUUID() };
    await Promise.all([buy(body), buy(body)]);
    expect((await data(buy(body))).coins).toBe(40);
  });

  it('fit ten to a district', async () => {
    await give(200, 0, null);
    for (let i = 0; i < 10; i += 1) expect((await buy({ type: 'flowers' })).status).toBe(201);
    expect((await buy({ type: 'flowers' })).status).toBe(409);
    expect((await buy({ type: 'flowers', district: 'career' })).status).toBe(201);
  });

  it('reject unknown things and visitors', async () => {
    expect((await buy({ type: 'castle' })).status).toBe(400);
    expect((await buy({ price: 0 })).status).toBe(400);
    expect((await buy({}, t.anyone)).status).toBe(401);
    expect((await t.anyone('get', '/city')).status).toBe(401);
  });
});
