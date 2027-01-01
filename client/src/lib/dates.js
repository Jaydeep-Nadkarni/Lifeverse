// Works on calendar days ("2027-01-04"), so timezones and daylight saving cannot shift them.
export function addDays(localDate, days) {
  const date = new Date(`${localDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// 04-01-2027
export const formatDate = (localDate) => localDate.split('-').reverse().join('-');

// Monday, 04-01-2027
export function formatDay(localDate) {
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone: 'UTC' });
  return `${weekday.format(new Date(`${localDate}T00:00:00Z`))}, ${formatDate(localDate)}`;
}

// The calendar day of a moment, on the clocks of this device.
export const dayOf = (instant) => new Date(instant).toLocaleDateString('en-CA');

// 04-01-2027, 9:30 AM
export function formatMoment(instant) {
  const time = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });
  return `${formatDate(dayOf(instant))}, ${time.format(new Date(instant))}`;
}
