import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { toInstant } from '../src/shared/local-date.js';
import { clearData, data, openTestApp } from './helpers.js';

const START = new Date('2027-01-04T06:00:00Z'); // 11:30 in Kolkata
let t;

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: START });
  t = await openTestApp('tasks-tree-test');
});
beforeEach(async () => {
  vi.setSystemTime(START);
  await clearData();
});
afterAll(async () => {
  vi.useRealTimers();
  await mongoose.disconnect();
});

const add = (body, as = t.asAsha) => data(as('post', '/tasks', body));
const list = (status = 'open') => data(t.asAsha('get', `/tasks?status=${status}`));

describe('subtasks', () => {
  it('nests two levels deep and takes the pillar of the task above', async () => {
    const top = await add({ title: 'Move house', pillar: 'wellness' });
    const pack = await add({ title: 'Pack', parentId: top.id });
    const books = await add({ title: 'Books', parentId: pack.id });
    expect(books).toMatchObject({ pillar: 'wellness', parentId: pack.id, subtasks: [] });
    expect((await t.asAsha('post', '/tasks', { title: 'X', parentId: books.id })).status).toBe(409);

    const { tasks } = await list();
    expect(tasks).toHaveLength(1);
    expect(tasks[0].subtasks[0].subtasks[0].title).toBe('Books');
  });

  it('pays for the task but not for its subtasks', async () => {
    const top = await add({ title: 'Move house' });
    const { id } = await add({ title: 'Pack', parentId: top.id });
    await t.asAsha('patch', `/tasks/${id}`, { status: 'completed' });
    expect(await data(t.asAsha('get', '/rewards'))).toMatchObject({ coins: 0, xp: 0 });
    const done = await data(t.asAsha('patch', `/tasks/${top.id}`, { status: 'completed' }));
    expect(done.subtasks).toMatchObject([{ status: 'completed' }]);
    expect(await data(t.asAsha('get', '/rewards'))).toMatchObject({ coins: 2, xp: 5 });
  });

  it('deletes everything below a task and nothing else', async () => {
    const top = await add({ title: 'A' });
    const middle = await add({ title: 'B', parentId: top.id });
    await add({ title: 'C', parentId: middle.id });
    await add({ title: 'Sibling', parentId: top.id });
    await t.asAsha('delete', `/tasks/${middle.id}`);
    expect((await list()).tasks[0].subtasks.map(({ title }) => title)).toEqual(['Sibling']);
    await t.asAsha('delete', `/tasks/${top.id}`);
    expect(await mongoose.models.Task.countDocuments()).toBe(0);
  });

  it('cannot hang a task under somebody else’s', async () => {
    const mine = await add({ title: 'Mine' });
    const res = await t.asBen('post', '/tasks', { title: 'Sneaky', parentId: mine.id });
    expect(res.status).toBe(404);
    expect((await t.asBen('delete', `/tasks/${mine.id}`)).status).toBe(404);
    expect((await list()).tasks[0].subtasks).toEqual([]);
  });

  it('does not copy a subtask that is sent twice', async () => {
    const { id: parentId } = await add({ title: 'A' });
    const body = { title: 'B', parentId, clientId: crypto.randomUUID() };
    const first = await t.asAsha('post', '/tasks', body);
    const second = await t.asAsha('post', '/tasks', body);
    expect([first.status, second.status]).toEqual([201, 200]);
    expect(second.body.data.id).toBe(first.body.data.id);
  });
});

describe('times and reminders', () => {
  it('needs a date for a time, and clears the time with the date', async () => {
    expect((await t.asAsha('post', '/tasks', { title: 'A', dueTime: '09:30' })).status).toBe(400);
    const bad = { title: 'A', dueDate: '2027-01-04', dueTime: '24:00' };
    expect((await t.asAsha('post', '/tasks', bad)).status).toBe(400);
    const { id } = await add({ title: 'A', dueDate: '2027-01-04', dueTime: '09:30' });
    const changed = await data(t.asAsha('patch', `/tasks/${id}`, { dueDate: null }));
    expect(changed).toMatchObject({ dueDate: null, dueTime: null });
    expect((await t.asAsha('patch', `/tasks/${id}`, { dueTime: '09:30' })).status).toBe(400);
  });

  it('lists what is still to come today, soonest first', async () => {
    const dueDate = '2027-01-04';
    await add({ title: 'Evening', dueDate, dueTime: '18:00' });
    await add({ title: 'Soon', dueDate, dueTime: '11:45' });
    await add({ title: 'Passed', dueDate, dueTime: '11:00' });
    await add({ title: 'Tomorrow', dueDate: '2027-01-05', dueTime: '12:00' });
    await add({ title: 'No time', dueDate });
    const found = await data(t.asAsha('get', '/tasks/reminders'));
    expect(found.map(({ title }) => title)).toEqual(['Soon', 'Evening']);
    expect(found[0].inMs).toBe(15 * 60_000);
    // The phone also plans for the days after.
    const week = await data(t.asAsha('get', '/tasks/reminders?days=7'));
    expect(week.map(({ title }) => title)).toEqual(['Soon', 'Evening', 'Tomorrow']);
    expect(week[2].inMs).toBe((24 * 60 + 30) * 60_000);
    expect((await t.asAsha('get', '/tasks/reminders?days=30')).status).toBe(400);
    expect(await data(t.asBen('get', '/tasks/reminders'))).toEqual([]);
    expect((await t.anyone('get', '/tasks/reminders')).status).toBe(401);

    const { tasks } = await data(t.asAsha('get', '/dashboard'));
    const order = ['Passed', 'Soon', 'Evening', 'No time'];
    expect(tasks.due.map(({ title }) => title)).toEqual(order);
  });

  it.each([
    ['2027-01-04', '09:30', 'Asia/Kolkata', '2027-01-04T04:00:00.000Z'],
    ['2027-07-01', '09:30', 'America/New_York', '2027-07-01T13:30:00.000Z'],
    ['2027-03-14', '12:00', 'America/New_York', '2027-03-14T16:00:00.000Z'],
    ['2027-11-07', '00:30', 'America/New_York', '2027-11-07T04:30:00.000Z'],
    ['2027-01-01', '00:00', 'Pacific/Auckland', '2026-12-31T11:00:00.000Z'],
  ])('reads %s %s in %s', (date, time, zone, instant) => {
    expect(toInstant(date, time, zone).toISOString()).toBe(instant);
  });
});
