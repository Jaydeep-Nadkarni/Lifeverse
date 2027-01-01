import { addDays } from '../lib/dates.js';

export const LEVELS = 4;
const TOP = 0.9; // One very good day must not make all others look pale.

// Weeks as columns, each from Monday. Days to come are left out.
export function buildHeat({ from, to, days }) {
  const byDate = new Map(days.map(({ localDate, points }) => [localDate, points]));
  const sorted = days.map(({ points }) => points).toSorted((a, b) => a - b);
  const top = sorted[Math.floor((sorted.length - 1) * TOP)] ?? 1;
  const weeks = [];
  for (let day = from; day <= to; day = addDays(day, 7)) {
    weeks.push(
      Array.from({ length: 7 }, (_, index) => addDays(day, index))
        .filter((localDate) => localDate <= to)
        .map((localDate) => {
          const points = byDate.get(localDate) ?? 0;
          return { localDate, points, level: Math.min(LEVELS, Math.ceil((points / top) * LEVELS)) };
        }),
    );
  }
  return weeks;
}

// Points of each month that has any, newest first.
export function byMonth(days) {
  const months = new Map();
  for (const { localDate, points } of days) {
    const month = localDate.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + points);
  }
  return [...months].reverse();
}
