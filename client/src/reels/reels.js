import { addDays } from '../lib/dates.js';
import { plural } from '../lib/options.js';
import { formatMinutes } from '../lib/time.js';

export const APPS = [
  { id: 'instagram', name: 'Instagram Reels' },
  { id: 'youtube', name: 'YouTube Shorts' },
];
const NOTHING = { reels: 0, ms: 0 };
const WEEK = 7;

// `days` holds the totals of each app for every day something was counted.
const totalsOn = (days, localDate) => APPS.map(({ id }) => days[localDate]?.[id] ?? NOTHING);

export function addUp(days, localDate) {
  return totalsOn(days, localDate).reduce((sum, { reels, ms }) => ({
    reels: sum.reels + reels,
    ms: sum.ms + ms,
  }));
}

// The last seven days, today first. `total` is null for a day before the first one counted.
export function lastDays(days, today) {
  const first = Object.keys(days).sort()[0] ?? today;
  return Array.from({ length: WEEK }, (_, ago) => {
    const localDate = addDays(today, -ago);
    return { localDate, total: localDate < first ? null : addUp(days, localDate) };
  });
}

export function formatTime(ms) {
  if (ms === 0) return '0 min';
  return ms < 60_000 ? 'under 1 min' : formatMinutes(Math.floor(ms / 60_000));
}

export const describe = ({ reels, ms } = NOTHING) =>
  `${plural(reels, 'video')} · ${formatTime(ms)}`;
