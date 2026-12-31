export const PILLARS = [
  { id: 'health', name: 'Health' },
  { id: 'wealth', name: 'Wealth' },
  { id: 'career', name: 'Career' },
  { id: 'wellness', name: 'Wellness' },
];

export const DAYS = [
  { id: 1, short: 'Mon', name: 'Monday' },
  { id: 2, short: 'Tue', name: 'Tuesday' },
  { id: 3, short: 'Wed', name: 'Wednesday' },
  { id: 4, short: 'Thu', name: 'Thursday' },
  { id: 5, short: 'Fri', name: 'Friday' },
  { id: 6, short: 'Sat', name: 'Saturday' },
  { id: 7, short: 'Sun', name: 'Sunday' },
];

export function describeDays(daysOfWeek) {
  if (daysOfWeek.length === DAYS.length) return 'Every day';
  return DAYS.filter((day) => daysOfWeek.includes(day.id))
    .map((day) => day.short)
    .join(', ');
}

export const pillarName = (id) => PILLARS.find((pillar) => pillar.id === id)?.name;
