import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearData, data, openTestApp } from './helpers.js';

let api;

beforeAll(async () => {
  api = await openTestApp('journal');
});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-04T06:00:00Z') });
});
afterEach(async () => {
  vi.useRealTimers();
  await clearData();
});
afterAll(() => mongoose.disconnect());

describe('journal', () => {
  it('keeps one entry per day, which can be changed and removed', async () => {
    const { asAsha } = api;
    expect((await data(asAsha('get', '/dashboard'))).journal).toBeNull();
    await asAsha('put', '/journal/2027-01-04', { mood: 2, note: ' Long day ' });
    await asAsha('put', '/journal/2027-01-04', { mood: 4, note: 'Better now' });
    await asAsha('put', '/journal/2027-01-02', { mood: 3 });

    const entry = { localDate: '2027-01-04', mood: 4, note: 'Better now' };
    expect((await data(asAsha('get', '/dashboard'))).journal).toEqual(entry);
    expect(await data(asAsha('get', '/journal?days=7'))).toEqual({
      from: '2026-12-29',
      to: '2027-01-04',
      entries: [{ localDate: '2027-01-02', mood: 3, note: '' }, entry],
    });

    expect((await asAsha('delete', '/journal/2027-01-04')).status).toBe(204);
    expect((await data(asAsha('get', '/journal'))).entries).toHaveLength(1);
  });

  it('is private, and part of the export', async () => {
    const { anyone, asAsha, asBen } = api;
    await asAsha('put', '/journal/2027-01-04', { mood: 5, note: 'Mine' });
    expect((await anyone('get', '/journal')).status).toBe(401);
    expect((await data(asBen('get', '/journal'))).entries).toEqual([]);
    await asBen('delete', '/journal/2027-01-04');
    expect((await data(asAsha('get', '/journal'))).entries).toHaveLength(1);
    expect(JSON.stringify((await asAsha('get', '/me/export')).body)).toContain('Mine');
  });

  it.each([
    ['2027-01-05', { mood: 3 }],
    ['nope', { mood: 3 }],
    ['2027-01-04', { mood: 6 }],
    ['2027-01-04', { note: 'No mood' }],
    ['2027-01-04', { mood: 3, note: 'x'.repeat(1001) }],
  ])('rejects %s with %j', async (localDate, body) => {
    expect((await api.asAsha('put', `/journal/${localDate}`, body)).status).toBe(400);
  });
});
