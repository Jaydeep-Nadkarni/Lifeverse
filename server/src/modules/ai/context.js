import { getHabitsForDate, listHabits } from '../habits/service.js';
import { formatClock } from '../../shared/local-date.js';
import { getProgress } from '../life/service.js';
import { listTasks } from '../tasks/service.js';
import { getToday } from '../users/service.js';
import { readBmi } from '../weight/service.js';
import { listMemories } from './memory.js';

const MAX_TASKS = 20;
const MAX_GOALS = 25;
const MAX_TITLE = 80;

const short = (text) => text.slice(0, MAX_TITLE);
const showValue = (kind, value) => (kind === 'wake' && value ? formatClock(value) : value);
const flatten = (tasks) => tasks.flatMap((task) => [task, ...flatten(task.subtasks)]);
// Leaves out what is empty, because every word sent counts towards the provider's limits.
const compact = (object) =>
  Object.fromEntries(
    Object.entries(object).filter(([, value]) => value !== null && value !== false),
  );

// The least the model needs: no name, no notes, no account details, and no private goals.
export async function buildContext(userId) {
  const { today, timezone } = await getToday(userId);
  const [progress, goals, day, open, memories, bmi] = await Promise.all([
    getProgress(userId, 7),
    listHabits(userId),
    getHabitsForDate(userId, today, timezone),
    listTasks(userId, { status: 'open', limit: MAX_TASKS }),
    listMemories(userId),
    readBmi(userId),
  ]);
  const todayOf = new Map(day.map((item) => [item.id, item]));
  const hidden = new Set(goals.filter((goal) => goal.private).map(({ id }) => id));
  return {
    today,
    ...(bmi !== null && { bmi }),
    toRemember: memories.map(({ text }) => text),
    lastSevenDays: progress.pillars.map(({ pillar, score, previousScore, goals: list }) => ({
      area: pillar,
      score,
      previousScore,
      goals: list
        .filter(({ id }) => !hidden.has(id))
        .map(({ title, kind, scheduled, completed, partial, skipped, days }) => ({
          title: short(title),
          due: scheduled,
          done: completed,
          partly: partial,
          skipped,
          ...(kind === 'wake' && {
            gotUpAt: days.filter(({ value }) => value).map(({ value }) => formatClock(value)),
          }),
        })),
    })),
    goals: goals
      .filter((goal) => !goal.private)
      .slice(0, MAX_GOALS)
      .map(({ id, title, pillar, kind, target, grows, schedule }) => {
        const item = todayOf.get(id);
        return compact({
          id,
          title: short(title),
          area: pillar,
          kind,
          target: showValue(kind, item?.target.value ?? target.value),
          unit: target.unit,
          growsOnePercent: grows,
          timesPerWeek: schedule.timesPerWeek,
          today: showValue(kind, item?.record?.value) ?? item?.record?.status ?? 'not recorded',
          soFar: item?.total ?? null,
        });
      }),
    openTasks: flatten(open.tasks)
      .filter(({ status }) => status === 'open')
      .slice(0, MAX_TASKS)
      .map(({ id, title, dueDate, dueTime, parentId, difficulty }) =>
        compact({ id, title: short(title), dueDate, dueTime, parentId, difficulty }),
      ),
  };
}

// The same facts for the user: the scores, and plain sentences that need no model.
export async function describeWeek(userId) {
  const { totals, pillars } = await getProgress(userId, 7);
  const done = totals.completed + totals.partial;
  const lines = [
    done === 0
      ? 'Nothing is recorded for the last seven days yet.'
      : `You worked on your goals ${done} time${done === 1 ? '' : 's'} in the last seven days.`,
  ];
  const scored = pillars.filter(({ score }) => score !== null).sort((a, b) => b.score - a.score);
  const name = ({ pillar }) => pillar[0].toUpperCase() + pillar.slice(1);
  if (scored.length > 0) lines.push(`${name(scored[0])} is your strongest area right now.`);
  if (scored.length > 1) {
    lines.push(`${name(scored.at(-1))} has the most room. One small step there is enough.`);
  }
  const areas = pillars.map(({ pillar, score, previousScore }) => ({
    pillar,
    score,
    previousScore,
  }));
  return { lines, areas };
}
