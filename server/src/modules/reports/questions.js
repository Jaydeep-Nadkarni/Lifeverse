// What the report asks when no model writes the questions. Nobody remembers a whole week, so they
// are about last night, yesterday, a usual day or the week to come. Every answer is a number.
const SLEEP = {
  id: 'sleep',
  question: 'How many hours did you sleep last night?',
  options: ['Under 5', '5 to 6', '6 to 7', '7 to 8', 'Over 8'],
};
const ENERGY = {
  id: 'energy',
  question: 'How much energy do you have right now, out of 10?',
  options: ['1 to 2', '3 to 4', '5 to 6', '7 to 8', '9 to 10'],
};
const PHONE = {
  id: 'phone',
  question: 'How long were you on your phone yesterday?',
  options: ['Under 1 hour', '1 to 2 hours', '2 to 4 hours', 'Over 4 hours'],
};
const WATER = {
  id: 'water',
  question: 'How many glasses of water do you drink on a usual day?',
  options: ['0 to 2', '3 to 5', '6 to 8', 'Over 8'],
};
const TIME = {
  id: 'time',
  question: 'How many minutes a day can you give your goals next week?',
  options: ['Under 15', '15 to 30', '30 to 60', 'Over 60'],
};

const MIN_DAYS = 3;
const MAX_OPTIONS = 4;

/** The goals that the questions may be about. A private one never is. */
export const goalsToAskAbout = ({ pillars }) =>
  pillars
    .flatMap((area) => area.goals)
    .filter((goal) => !goal.private && goal.scheduled >= MIN_DAYS)
    .map(({ title, kind, unit, completed, scheduled }) => ({
      title,
      kind,
      unit,
      daysDone: completed,
      daysPlanned: scheduled,
    }));

// The goal with the most room, and on how many days it could be done next.
function askForDays(goals) {
  const share = ({ daysDone, daysPlanned }) => daysDone / daysPlanned;
  const goal = goals.filter((one) => share(one) < 1).toSorted((a, b) => share(a) - share(b))[0];
  if (!goal) return [];
  const { title, daysDone, daysPlanned } = goal;
  const first = Math.max(1, daysDone);
  const days = Array.from({ length: daysPlanned - first + 1 }, (_, index) => first + index);
  if (days.length < 2) return [];
  return [
    {
      id: 'days',
      question: `“${title}” was done on ${daysDone} of ${daysPlanned} days. How many will it be next week?`,
      options: days
        .slice(0, MAX_OPTIONS)
        .map((count) => `${count} ${count === 1 ? 'day' : 'days'}`),
    },
  ];
}

export const buildQuestions = (goals) => [SLEEP, ENERGY, PHONE, WATER, ...askForDays(goals), TIME];
