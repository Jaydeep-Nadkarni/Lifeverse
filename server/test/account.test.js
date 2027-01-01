import mongoose from 'mongoose';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { EVERY_DAY, data, openTestApp } from './helpers.js';

let t;
beforeAll(async () => {
  t = await openTestApp('account-test');
  for (const as of [t.asAsha, t.asBen]) {
    await as('post', '/tasks', { title: 'Secret plan' });
    await as('post', '/habits', { pillar: 'health', title: 'Walk', schedule: EVERY_DAY });
  }
});
afterAll(() => mongoose.disconnect());

it('exports everything of one user, without sign-in secrets', async () => {
  const res = await t.asAsha('get', '/me/export');
  expect(res.body.data.tasks).toHaveLength(1);
  expect(res.body.data.habits).toHaveLength(1);
  expect(res.body.data.sessions).toBeUndefined();
  expect(res.text).not.toMatch(/tokenHash|googleSub/);
  expect(res.text).not.toContain(t.ben.user.id);
});

it('deletes one user completely, only when confirmed', async () => {
  expect((await t.anyone('delete', '/me', { confirm: 'DELETE' })).status).toBe(401);
  expect((await t.anyone('get', '/me/export')).status).toBe(401);
  expect((await t.asAsha('delete', '/me', {})).status).toBe(400);
  expect((await t.asAsha('delete', '/me', { confirm: 'DELETE' })).status).toBe(204);
  expect((await t.asAsha('get', '/me')).status).toBe(401);
  for (const model of Object.values(mongoose.models)) {
    const filter = model.modelName === 'User' ? { _id: t.asha.user.id } : { userId: t.asha.user.id };
    expect(await model.countDocuments(filter), model.modelName).toBe(0);
  }
  expect((await data(t.asBen('get', '/tasks?status=open'))).tasks).toHaveLength(1);
});
