// 95 becomes "1 h 35 min".
export function formatMinutes(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  const text = `${hours.toLocaleString()} h`;
  return rest === 0 ? text : `${text} ${rest} min`;
}

// 90 000 becomes "1:30".
export function formatCountdown(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// 660 minutes after midnight becomes "11:00", written the way the user's country does it.
export const formatClock = (minutes) =>
  new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: 'UTC' }).format(
    new Date(Math.round(minutes) * 60_000),
  );

// For a time field: "11:00" and back.
export const toTimeText = (minutes) =>
  [Math.floor(minutes / 60), minutes % 60].map((part) => String(part).padStart(2, '0')).join(':');
export const fromTimeText = (text) => Number(text.slice(0, 2)) * 60 + Number(text.slice(3, 5));

// Minutes after midnight on the clocks of that timezone.
export function minutesNow(timezone) {
  const text = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
  return fromTimeText(text);
}
