/**
 * check     a yes: done, partly or skipped
 * count     how much was done that day, such as pages read
 * amount    money or anything else added up day by day until the whole amount is reached
 * camera    repetitions of an exercise, counted by the camera
 * proof     a link that is checked before it counts, such as a solved problem on GitHub
 * sessions  the day in three parts of eight hours, each confirmed by itself. It cannot be skipped.
 */
export const KINDS = Object.freeze(['check', 'count', 'amount', 'camera', 'proof', 'sessions']);
export const EXERCISES = Object.freeze(['push_up', 'squat']);
export const GROWING_KINDS = Object.freeze(['check', 'count', 'camera']);
export const SESSIONS = Object.freeze([
  Object.freeze({ from: '00:00', to: '08:00' }),
  Object.freeze({ from: '08:00', to: '16:00' }),
  Object.freeze({ from: '16:00', to: '24:00' }),
]);

const GROWTH = 1.01;
// A target never grows past three times its start, unless the user sets another limit.
const DEFAULT_LIMIT = 3;
const WHOLE_KINDS = new Set(['count', 'camera', 'proof', 'sessions']);

export const growthLimitOf = ({ target, growthLimit }) =>
  growthLimit ?? target.value * DEFAULT_LIMIT;

// `completedDays` is how often the target was met before the day in question.
export function targetFor(habit, completedDays) {
  const { kind, target, grows } = habit;
  if (!grows || !GROWING_KINDS.includes(kind)) return target.value;
  const limit = Math.max(target.value, growthLimitOf(habit));
  const grown = Math.min(limit, target.value * GROWTH ** completedDays);
  return WHOLE_KINDS.has(kind) ? Math.round(grown) : Math.round(grown * 10) / 10;
}

// Null means that nothing is recorded, which is unknown and not a failure.
export function statusFor(kind, value, target) {
  if (value <= 0) return null;
  if (kind === 'amount') return 'completed';
  return value >= target ? 'completed' : 'partial';
}

const EVERY_DAY = { daysOfWeek: [1, 2, 3, 4, 5, 6, 7] };

// What a new user starts with. Everything can be changed or archived.
export const STARTER_GOALS = Object.freeze(
  [
    {
      pillar: 'health',
      title: 'Push-ups',
      kind: 'camera',
      exercise: 'push_up',
      target: { value: 10, unit: 'push-ups' },
      grows: true,
    },
    {
      pillar: 'health',
      title: 'Squats',
      kind: 'camera',
      exercise: 'squat',
      target: { value: 10, unit: 'squats' },
      grows: true,
    },
    {
      pillar: 'wealth',
      title: 'Earn ₹1,00,000',
      kind: 'amount',
      target: { value: 100_000, unit: '₹' },
    },
    {
      pillar: 'career',
      title: 'Solve LeetCode',
      kind: 'proof',
      target: { value: 1, unit: 'problems' },
    },
    {
      pillar: 'wellness',
      title: 'No porn',
      kind: 'sessions',
      target: { value: SESSIONS.length, unit: 'check-ins' },
      private: true,
    },
    {
      pillar: 'wellness',
      title: 'Read a book',
      kind: 'count',
      target: { value: 10, unit: 'pages' },
      grows: true,
    },
    {
      pillar: 'wellness',
      title: 'Skin care',
      kind: 'check',
      target: { value: 1, unit: 'time' },
      schedule: { ...EVERY_DAY, timesPerWeek: 3 },
    },
  ].map((goal) => Object.freeze({ schedule: EVERY_DAY, ...goal })),
);
