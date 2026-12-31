import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { addDays, isValidLocalDate, isValidTimezone, isoWeekday, toLocalDate } from '../src/shared/local-date.js';

describe('local date helpers', () => {
  it('validates named timezones and calendar dates', () => {
    expect(isValidTimezone('Asia/Kolkata')).toBe(true);
    expect(isValidTimezone('America/Los_Angeles')).toBe(true);
    expect(isValidTimezone('+05:30')).toBe(false);
    expect(isValidTimezone('')).toBe(false);
    expect(isValidTimezone(null)).toBe(false);
    expect(isValidTimezone('Not/AZone')).toBe(false);
    expect(isValidLocalDate('2028-02-29')).toBe(true);
    expect(isValidLocalDate('2027-02-29')).toBe(false);
    expect(isValidLocalDate('2027-2-09')).toBe(false);
  });

  it('converts the same instant to dates in distinct zones', () => {
    const instant = new Date('2027-01-01T02:00:00.000Z');
    expect(toLocalDate(instant, 'Asia/Kolkata')).toBe('2027-01-01');
    expect(toLocalDate(instant, 'America/Los_Angeles')).toBe('2026-12-31');
  });

  it('uses calendar arithmetic across month, year and leap-day boundaries', () => {
    expect(addDays('2027-01-31', 1)).toBe('2027-02-01');
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01');
  });

  it('keeps day addition stable across both Los Angeles daylight-saving changes', () => {
    expect(addDays('2027-03-13', 1)).toBe('2027-03-14');
    expect(addDays('2027-11-06', 1)).toBe('2027-11-07');
  });

  it('returns ISO weekdays and rejects invalid inputs', () => {
    expect(isoWeekday('2027-01-04')).toBe(1);
    expect(isoWeekday('2027-01-03')).toBe(7);
    expect(() => addDays('nope', 1)).toThrow(RangeError);
    expect(() => addDays('2027-01-01', 1.5)).toThrow(RangeError);
    expect(() => isoWeekday('2027-02-29')).toThrow(RangeError);
    expect(() => toLocalDate(new Date('invalid'), 'UTC')).toThrow(RangeError);
    expect(() => toLocalDate(new Date(), '+05:30')).toThrow(RangeError);
  });

  it('returns the same results under a different process TZ', () => {
    const script = `import { addDays, isoWeekday, toLocalDate } from './src/shared/local-date.js'; console.log(JSON.stringify([toLocalDate(new Date('2027-01-01T02:00:00Z'), 'America/Los_Angeles'), addDays('2027-03-13', 1), isoWeekday('2027-01-04')]));`;
    const run = (tz) => spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: new URL('..', import.meta.url),
      encoding: 'utf8',
      env: { ...process.env, TZ: tz },
    });
    const utc = run('UTC');
    const tokyo = run('Asia/Tokyo');
    expect(utc.status).toBe(0);
    expect(tokyo.status).toBe(0);
    expect(utc.stdout).toBe(tokyo.stdout);
  });
});
