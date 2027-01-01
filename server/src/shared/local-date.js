const LOCAL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidTimezone(value) {
  if (typeof value !== 'string' || value.length === 0 || value !== value.trim()) return false;
  // Intl accepts numeric offsets, but profile timezones must be named zones.
  if (/^[+-]\d/.test(value)) return false;

  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function isValidLocalDate(value) {
  if (typeof value !== 'string') return false;
  const match = LOCAL_DATE_PATTERN.exec(value);
  if (!match) return false;

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

function assertLocalDate(value) {
  if (!isValidLocalDate(value)) throw new RangeError('Invalid local date.');
}

export function toLocalDate(instant, timezone) {
  if (!(instant instanceof Date) || Number.isNaN(instant.getTime()) || !isValidTimezone(timezone)) {
    throw new RangeError('Invalid instant or timezone.');
  }

  const parts = new Intl.DateTimeFormat('en', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year.padStart(4, '0')}-${values.month}-${values.day}`;
}

export function addDays(localDate, days) {
  assertLocalDate(localDate);
  if (!Number.isInteger(days)) throw new RangeError('Days must be an integer.');

  const [year, month, day] = localDate.split('-').map(Number);
  const result = new Date(Date.UTC(year, month - 1, day + days));
  return `${String(result.getUTCFullYear()).padStart(4, '0')}-${String(result.getUTCMonth() + 1).padStart(2, '0')}-${String(result.getUTCDate()).padStart(2, '0')}`;
}

// The instant at which clocks in the timezone show that day and time ("09:30").
export function toInstant(localDate, time, timezone) {
  assertLocalDate(localDate);
  const wanted = Date.parse(`${localDate}T${time}:00Z`);
  const shownAt = (instant) => {
    const parts = new Intl.DateTimeFormat('en', {
      timeZone: timezone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).formatToParts(new Date(instant));
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
    return Date.UTC(values.year, values.month - 1, values.day, values.hour, values.minute);
  };
  // The second step corrects the first when the clocks change in between.
  let instant = wanted;
  for (let step = 0; step < 2; step += 1) instant += wanted - shownAt(instant);
  return new Date(instant);
}

// How many minutes after midnight the clocks in the timezone show.
export function minutesOfDay(instant, timezone) {
  const midnight = toInstant(toLocalDate(instant, timezone), '00:00', timezone);
  return Math.floor((instant.getTime() - midnight.getTime()) / 60_000);
}

// 660 is "11:00".
export const formatClock = (minutes) =>
  [Math.floor(minutes / 60), Math.round(minutes) % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');

// Every day from the first to the last, both included.
export function listDays(from, to) {
  const days = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
}

export function isoWeekday(localDate) {
  assertLocalDate(localDate);
  const [year, month, day] = localDate.split('-').map(Number);
  return ((new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7) + 1;
}

// How people see a day in LIFEVERSE: 04-01-2027.
export const formatDate = (localDate) => localDate.split('-').reverse().join('-');
