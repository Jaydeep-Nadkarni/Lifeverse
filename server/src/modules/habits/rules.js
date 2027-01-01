/**
 * check     a yes: done, partly or skipped
 * count     how much was done that day, such as pages read
 * amount    money or anything else added up day by day until the whole amount is reached
 * camera    repetitions of an exercise, counted by the camera
 * proof     a link that is checked before it counts, such as a solved problem on GitHub
 * sessions  the day in three parts of eight hours, each confirmed by itself. It cannot be skipped.
 * gym       what was done at the gym, without a target. On days at home, the goals counted by the
 *           camera take its place.
 * wake      the time of getting up, in minutes after midnight. Earlier is better.
 */
export const KINDS = Object.freeze([
  'check',
  'count',
  'amount',
  'camera',
  'proof',
  'sessions',
  'gym',
  'wake',
]);
export const EXERCISES = Object.freeze(['push_up', 'squat']);
export const EXERCISE_UNITS = Object.freeze(['reps', 'sets', 'kg', 'min', 'sec', 'km']);
export const GROWING_KINDS = Object.freeze(['check', 'count', 'camera', 'wake']);
// Before this, someone is more likely still up than up again.
export const WAKE_FROM = 3 * 60;
const EARLIEST_WAKE = 6 * 60;
export const SESSIONS = Object.freeze([
  Object.freeze({ from: '00:00', to: '08:00' }),
  Object.freeze({ from: '08:00', to: '16:00' }),
  Object.freeze({ from: '16:00', to: '24:00' }),
]);

const GROWTH = 1.01;
// A target never grows past three times its start, unless the user sets another limit.
const DEFAULT_LIMIT = 3;
const WHOLE_KINDS = new Set(['count', 'camera', 'proof', 'sessions']);

export const growthLimitOf = ({ kind, target, growthLimit }) =>
  growthLimit ??
  (kind === 'wake' ? Math.min(target.value, EARLIEST_WAKE) : target.value * DEFAULT_LIMIT);

/**
 * `steps` is how often the target was met before the day in question. For getting up, each late
 * day also takes one step back, so the time stays within reach.
 */
export function targetFor(habit, steps) {
  const { kind, target, grows } = habit;
  if (!grows || !GROWING_KINDS.includes(kind)) return target.value;
  if (kind === 'wake') {
    const earliest = Math.min(target.value, growthLimitOf(habit));
    return Math.round(Math.max(earliest, target.value / GROWTH ** steps));
  }
  const limit = Math.max(target.value, growthLimitOf(habit));
  const grown = Math.min(limit, target.value * GROWTH ** steps);
  return WHOLE_KINDS.has(kind) ? Math.round(grown) : Math.round(grown * 10) / 10;
}

// Null means that nothing is recorded, which is unknown and not a failure.
export function statusFor(kind, value, target) {
  if (kind === 'wake') return value <= target ? 'completed' : 'partial';
  if (value <= 0) return null;
  if (kind === 'amount') return 'completed';
  return value >= target ? 'completed' : 'partial';
}
