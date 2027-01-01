export const HOME_UNITS = Object.freeze(['reps', 'sec']);
// Whatever the model writes, a workout at home stays within these.
export const MIN_EXERCISES = 3;
export const MAX_EXERCISES = 6;
export const MAX_SETS = 5;
export const AMOUNTS = Object.freeze({
  reps: Object.freeze({ min: 3, max: 30 }),
  sec: Object.freeze({ min: 10, max: 90 }),
});
const USUAL_EXERCISES = 5;
const SETS = 3;
// From here on, exercises without jumps are kinder to the joints.
const EASY_ON_JOINTS_FROM = 30;

// The camera counts these already.
export const isCountedAnyway = (name) =>
  /^(push[\s-]?ups?|((air|bodyweight) )?squats?)$/i.test(name);

const LIBRARY = [
  { name: 'Lunges', amount: 10, unit: 'reps', how: 'Step forward and bend both knees.' },
  { name: 'Plank', amount: 20, unit: 'sec', how: 'On your forearms, with a straight back.' },
  { name: 'Glute bridges', amount: 12, unit: 'reps', how: 'On your back, push your hips up.' },
  {
    name: 'Mountain climbers',
    amount: 16,
    unit: 'reps',
    jumps: true,
    how: 'Knees to your chest in turn.',
  },
  {
    name: 'Chair dips',
    amount: 8,
    unit: 'reps',
    how: 'Hands on a steady chair, bend your elbows.',
  },
  {
    name: 'Bicycle crunches',
    amount: 14,
    unit: 'reps',
    how: 'Elbow to the opposite knee, slowly.',
  },
  {
    name: 'Calf raises',
    amount: 15,
    unit: 'reps',
    how: 'Stand up on your toes and come down slowly.',
  },
  { name: 'Wall sit', amount: 25, unit: 'sec', how: 'Back against the wall, knees bent.' },
  { name: 'Jumping jacks', amount: 20, unit: 'reps', jumps: true, how: 'Land softly.' },
  {
    name: 'Bird dogs',
    amount: 10,
    unit: 'reps',
    how: 'On all fours, stretch out an arm and a leg.',
  },
  { name: 'Superman holds', amount: 15, unit: 'sec', how: 'On your belly, lift arms and legs.' },
  { name: 'Step-ups', amount: 10, unit: 'reps', how: 'Up and down one stair, in turn.' },
];

const goalOf = ({ sets, amount }) => sets * amount;
const isSame = (a, b) => a.toLowerCase() === b.toLowerCase();

// One more than last time if that went well, and otherwise what was possible.
function nextAmount({ amount, unit }, last) {
  if (!last || last.done === 0) return amount;
  const { min, max } = AMOUNTS[unit];
  const wanted = last.done >= goalOf(last) ? last.amount + 1 : Math.floor(last.done / last.sets);
  return Math.min(max, Math.max(min, wanted));
}

/**
 * A workout that needs no model. `earlier` are the exercises of the last workouts, latest first,
 * and `latest` the names of the very last ones, which come up again only when nothing else is left.
 */
export function usualWorkout({ earlier, latest, bmi }) {
  const fits = LIBRARY.filter(({ jumps }) => !jumps || bmi === null || bmi < EASY_ON_JOINTS_FROM);
  const wasLatest = ({ name }) => latest.some((other) => isSame(other, name));
  return [...fits.filter((one) => !wasLatest(one)), ...fits.filter(wasLatest)]
    .slice(0, USUAL_EXERCISES)
    .map(({ name, amount, unit, how }) => {
      const last = earlier.find((other) => isSame(other.name, name));
      return { name, sets: SETS, amount: nextAmount({ amount, unit }, last), unit, how };
    });
}

// Null means that nothing was done yet, which is not a failure.
export function workoutStatus(exercises) {
  if (exercises.every(({ done }) => done === 0)) return null;
  return exercises.every((one) => one.done >= goalOf(one)) ? 'completed' : 'partial';
}
