import { PILLARS } from '../../constants.js';
import { addDays, isoWeekday, listDays } from '../../shared/local-date.js';
import { getHomeWorkout } from '../fitness/service.js';
import { getFocusMinutes, getFocusOn, getFocusTotals } from '../focus/service.js';
import { getHabitTotals, getHabitsForDate, listHabitDays, listHabits } from '../habits/service.js';
import { getEntry } from '../journal/service.js';
import { getPointsByDay, getRewards } from '../rewards/service.js';
import { countDueTasks, getTaskTotal, getTasksForDate } from '../tasks/service.js';
import { STARTER_VERSION } from '../habits/rules.js';
import { getToday, hasStarterGoals } from '../users/service.js';
import { readBmi } from '../weight/service.js';
import { MIN_RECORDED, pillarScore } from './score.js';

function summarise(habits) {
  const count = (status) => habits.filter(({ record }) => record?.status === status).length;
  return {
    scheduled: habits.filter(({ scheduled }) => scheduled).length,
    completed: count('completed'),
    partial: count('partial'),
    skipped: count('skipped'),
    notRecorded: habits.filter(({ record }) => !record).length,
  };
}

export async function getDashboard(userId, requestedDate) {
  const { today, timezone } = await getToday(userId);
  const localDate = requestedDate ?? today;
  const [habits, tasks, hasStarter, focus, journal, homeWorkout] = await Promise.all([
    getHabitsForDate(userId, localDate, timezone),
    getTasksForDate(userId, localDate),
    hasStarterGoals(userId, STARTER_VERSION),
    getFocusOn(userId, localDate),
    getEntry(userId, localDate),
    getHomeWorkout(userId, localDate),
  ]);

  return {
    localDate,
    today,
    timezone,
    needsStarterGoals: !hasStarter,
    pillars: PILLARS.map((pillar) => {
      const own = habits.filter((habit) => habit.pillar === pillar);
      return { pillar, habits: own, summary: summarise(own) };
    }),
    tasks,
    focus,
    journal,
    homeWorkout,
  };
}

const FULL_FOCUS_MINUTES = 30;
const MEASURED = new Set(['count', 'amount', 'camera', 'proof', 'wake']);

// How the numbers of one goal moved: the average of its first and of its last few records.
function describeTrend(goal, rows) {
  const recorded = rows.filter(({ value }) => value !== null);
  if (!MEASURED.has(goal.kind) || goal.kind === 'amount' || recorded.length < MIN_RECORDED * 2) {
    return { first: null, last: null };
  }
  const average = (part) =>
    Math.round((10 * part.reduce((sum, { value }) => sum + value, 0)) / part.length) / 10;
  return {
    first: average(recorded.slice(0, 3)),
    last: average(recorded.slice(-3)),
  };
}

// Half an hour a day is full. No time at all is unknown, because not everyone uses the timer.
const focusScore = (minutes, days) =>
  minutes === 0 ? null : Math.min(100, Math.round((100 * minutes) / (days * FULL_FOCUS_MINUTES)));
const taskScore = ({ all, done }) => (all < MIN_RECORDED ? null : Math.round((100 * done) / all));

// The last days, today included, compared with the same number of days before them.
export async function getProgress(userId, days) {
  const { today, timezone } = await getToday(userId);
  const from = addDays(today, 1 - days);
  const before = [addDays(from, -days), addDays(from, -1)];
  const [goals, current, previous, focusNow, focusBefore, tasksNow, tasksBefore] =
    await Promise.all([
      listHabits(userId, { includeArchived: true }),
      listHabitDays(userId, from, today, timezone),
      listHabitDays(userId, ...before, timezone),
      getFocusMinutes(userId, from, today),
      getFocusMinutes(userId, ...before),
      countDueTasks(userId, from, today),
      countDueTasks(userId, ...before),
    ]);
  const scoreOf = (rows) =>
    pillarScore(rows.filter(({ share }) => share !== null).map(({ share }) => share));
  const count = (rows, status) => rows.filter((row) => row.status === status).length;
  const countAll = (rows) => ({
    scheduled: rows.length,
    completed: count(rows, 'completed'),
    partial: count(rows, 'partial'),
    skipped: count(rows, 'skipped'),
  });

  return {
    from,
    to: today,
    minRecorded: MIN_RECORDED,
    totals: countAll(current),
    extras: [
      {
        id: 'focus',
        score: focusScore(focusNow, days),
        previousScore: focusScore(focusBefore, days),
      },
      { id: 'tasks', score: taskScore(tasksNow), previousScore: taskScore(tasksBefore) },
    ],
    pillars: PILLARS.map((pillar) => {
      const own = current.filter((row) => row.pillar === pillar);
      return {
        pillar,
        ...countAll(own),
        score: scoreOf(own),
        previousScore: scoreOf(previous.filter((row) => row.pillar === pillar)),
        goals: goals
          .filter((goal) => goal.pillar === pillar)
          .map((goal) => {
            const rows = own.filter(({ habitId }) => habitId === goal.id);
            const values = new Map(rows.map((row) => [row.localDate, row]));
            return {
              id: goal.id,
              title: goal.title,
              kind: goal.kind,
              unit: goal.target.unit,
              private: goal.private,
              ...countAll(rows),
              ...describeTrend(goal, rows),
              days: listDays(from, today).map((localDate) => {
                const { status = null, value = null } = values.get(localDate) ?? {};
                return { localDate, status, value };
              }),
            };
          })
          .filter(({ scheduled }) => scheduled > 0),
      };
    }),
  };
}

const YEAR_DAYS = 53 * 7;

// Days in a row with points. Today may still be empty.
function countRuns(points, today) {
  const active = new Set(points.map(({ localDate }) => localDate));
  let longest = 0;
  let run = 0;
  for (const localDate of listDays(points[0]?.localDate ?? today, today)) {
    run = active.has(localDate) ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  let current = 0;
  for (let day = active.has(today) ? today : addDays(today, -1); active.has(day);) {
    current += 1;
    day = addDays(day, -1);
  }
  return { current, longest };
}

// The points of each day of the last year, for the heat map. It starts on a Monday.
export async function getYear(userId) {
  const { today, timezone } = await getToday(userId);
  const from = addDays(today, 1 - isoWeekday(today) - (YEAR_DAYS - 7));
  const days = await getPointsByDay(userId, from, today, timezone);
  return { from, to: today, days, runs: countRuns(days, today) };
}

// Everything so far in a few numbers, for the profile.
export async function getStats(userId) {
  const [rewards, habits, focus, tasks, year, bmi] = await Promise.all([
    getRewards(userId),
    getHabitTotals(userId),
    getFocusTotals(userId),
    getTaskTotal(userId),
    getYear(userId),
    readBmi(userId),
  ]);
  return {
    ...rewards,
    goalsDone: habits.completed,
    activeDays: habits.activeDays,
    focusMinutes: focus.minutes,
    tasksDone: tasks,
    runs: year.runs,
    bmi,
  };
}
