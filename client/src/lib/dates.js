// Works on calendar days ("2027-01-04"), so timezones and daylight saving cannot shift them.
export function addDays(localDate, days) {
  const date = new Date(`${localDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// 04-01-2027
export const formatDate = (localDate) => localDate.split('-').reverse().join('-');

export const todayHere = () => dayOf(Date.now());

// Full years from one day to another.
export function yearsBetween(from, to) {
  const years = Number(to.slice(0, 4)) - Number(from.slice(0, 4));
  return to.slice(5) < from.slice(5) ? years - 1 : years;
}

// Monday, 04-01-2027
export function formatDay(localDate) {
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone: 'UTC' });
  return `${weekday.format(new Date(`${localDate}T00:00:00Z`))}, ${formatDate(localDate)}`;
}

// Monday, 4 January 2027
export function describeDay(localDate) {
  const date = new Date(`${localDate}T00:00:00Z`);
  const write = (options) =>
    new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(date);
  return {
    weekday: write({ weekday: 'long' }),
    date: write({ day: 'numeric', month: 'long', year: 'numeric' }),
  };
}

// The calendar day of a moment, on the clocks of this device.
export const dayOf = (instant) => new Date(instant).toLocaleDateString('en-CA');

// 04-01-2027, 9:30 AM
export function formatMoment(instant) {
  const time = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });
  return `${formatDate(dayOf(instant))}, ${time.format(new Date(instant))}`;
}
