import { PILLARS } from '../../constants.js';
import { addDays, listDays } from '../../shared/local-date.js';
import { getFocusOn } from '../focus/service.js';
import { getHabitsForDate, listHabitDays, listHabits } from '../habits/service.js';
import { getEntry } from '../journal/service.js';
import { getTasksForDate } from '../tasks/service.js';
import { getToday, hasStarterGoals } from '../users/service.js';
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
  const [habits, tasks, hasStarter, focus, journal] = await Promise.all([
    getHabitsForDate(userId, localDate, timezone),
    getTasksForDate(userId, localDate),
    hasStarterGoals(userId),
    getFocusOn(userId, localDate),
    getEntry(userId, localDate),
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
  };
}

const MEASURED = new Set(['count', 'amount', 'camera', 'proof']);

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

// The last days, today included, compared with the same number of days before them.
export async function getProgress(userId, days) {
  const { today, timezone } = await getToday(userId);
  const from = addDays(today, 1 - days);
  const [goals, current, previous] = await Promise.all([
    listHabits(userId, { includeArchived: true }),
    listHabitDays(userId, from, today, timezone),
    listHabitDays(userId, addDays(from, -days), addDays(from, -1), timezone),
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
