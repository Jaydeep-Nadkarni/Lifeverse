import { formatClock } from './time.js';
import { Briefcase, Flower2, HeartPulse, PiggyBank } from 'lucide-react';

export const PILLARS = [
  { id: 'health', name: 'Health', icon: HeartPulse },
  { id: 'wealth', name: 'Wealth', icon: PiggyBank },
  { id: 'career', name: 'Career', icon: Briefcase },
  { id: 'wellness', name: 'Wellness', icon: Flower2 },
];

// The bars on the Today page. The user wants tasks there instead of wealth.
export const DAY_BARS = ['health', 'tasks', 'career', 'wellness'].map(
  (id) => PILLARS.find((pillar) => pillar.id === id) ?? { id: 'tasks', name: 'Tasks' },
);

export const DAYS = [
  { id: 1, short: 'Mon', name: 'Monday' },
  { id: 2, short: 'Tue', name: 'Tuesday' },
  { id: 3, short: 'Wed', name: 'Wednesday' },
  { id: 4, short: 'Thu', name: 'Thursday' },
  { id: 5, short: 'Fri', name: 'Friday' },
  { id: 6, short: 'Sat', name: 'Saturday' },
  { id: 7, short: 'Sun', name: 'Sunday' },
];

export function describeDays({ daysOfWeek, timesPerWeek }) {
  if (timesPerWeek) return timesPerWeek === 1 ? 'Once a week' : `${timesPerWeek} times a week`;
  if (daysOfWeek.length === DAYS.length) return 'Every day';
  return DAYS.filter((day) => daysOfWeek.includes(day.id))
    .map((day) => day.short)
    .join(', ');
}

export const pillarName = (id) => PILLARS.find((pillar) => pillar.id === id)?.name;
export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

// Rupees are grouped the way they are written in India: 1,00,000.
export const formatNumber = (value, unit) =>
  new Intl.NumberFormat(unit === '₹' ? 'en-IN' : undefined, { maximumFractionDigits: 2 }).format(
    value,
  );
const SINGULAR = { times: 'time', problems: 'problem', pages: 'page', minutes: 'minute' };
// A sign for money goes in front, and a word goes behind.
export function formatAmount(value, unit) {
  if (unit === 'clock') return formatClock(value);
  const number = formatNumber(value, unit);
  if (/^\p{Sc}$/u.test(unit)) return `${unit}${number}`;
  return `${number} ${(value === 1 && SINGULAR[unit]) || unit}`;
}
