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
