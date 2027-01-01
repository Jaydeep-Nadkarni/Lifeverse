import { addDays, formatClock } from '../../shared/local-date.js';
import { getFocusMinutes } from '../focus/service.js';
import { getPointsByDay } from '../rewards/service.js';
import { countCompletedTasks } from '../tasks/service.js';
import { readWeights } from '../weight/service.js';

const WEEK = 7;
const round = (value) => (value === null ? null : Math.round(value * 10) / 10);
const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);
const average = (numbers) => (numbers.length === 0 ? null : sum(numbers) / numbers.length);

// The last seven days beside the seven before them. null is unknown.
export async function readFacts(userId, { progress, both, timezone }) {
  const { from, to, pillars } = progress;
  const spans = [
    [from, to],
    [addDays(from, -WEEK), addDays(from, -1)],
  ];
  const inBoth = (read) =>
    Promise.all(spans.map(([first, last]) => read(userId, first, last, timezone)));
  const [points, focus, tasks, weights] = await Promise.all([
    inBoth(getPointsByDay),
    inBoth(getFocusMinutes),
    inBoth(countCompletedTasks),
    inBoth(readWeights),
  ]);
  const pair = ([now, before]) => ({ now, before });
  const areas = pillars.map(({ pillar, score, previousScore }) => ({
    pillar,
    now: score,
    before: previousScore,
  }));
  // Compared only over areas that are known in both weeks.
  const known = areas.filter(({ now, before }) => now !== null && before !== null);
  const wakeTimes = both.pillars
    .flatMap(({ goals }) => goals)
    .filter(({ kind }) => kind === 'wake')
    .flatMap(({ days }) => days)
    .filter(({ value }) => value !== null);
  const meanWake = (isNow) =>
    round(
      average(wakeTimes.filter((day) => day.localDate >= from === isNow).map((day) => day.value)),
    );
  const now = average(areas.map((area) => area.now).filter((score) => score !== null));
  return {
    overall: {
      now: round(known.length > 0 ? average(known.map((area) => area.now)) : now),
      before: round(average(known.map(({ before }) => before))),
    },
    areas,
    points: pair(points.map((days) => sum(days.map((day) => day.points)))),
    goalsDone: {
      now: progress.totals.completed,
      before: both.totals.completed - progress.totals.completed,
    },
    focusMinutes: pair(focus),
    tasksDone: pair(tasks),
    weightKg: pair(weights.map((days) => days.at(-1)?.kg ?? null)),
    wakeMinutes: pair([meanWake(true), meanWake(false)]),
  };
}

const signed = (change) => `${change > 0 ? 'up' : 'down'} ${Math.abs(round(change))}`;
const name = (pillar) => pillar[0].toUpperCase() + pillar.slice(1);

// The report in plain sentences, for when no model writes it.
export function describeFacts(facts) {
  const { overall, areas, points, goalsDone, focusMinutes, tasksDone, wakeMinutes } = facts;
  const lines = [];
  if (overall.before === null) {
    lines.push('There is no earlier week to compare with yet. From next week on, you will see it.');
  } else {
    const change = overall.now - overall.before;
    lines.push(
      change === 0
        ? `Your overall score stayed at **${overall.now}**.`
        : `Your overall score went **${signed(change)}**, from ${overall.before} to ${overall.now}.`,
    );
  }
  const moved = areas
    .filter(({ now, before }) => now !== null && before !== null && now !== before)
    .toSorted((a, b) => b.now - b.before - (a.now - a.before));
  const best = moved[0];
  const least = moved.at(-1);
  if (best && best.now > best.before) {
    lines.push(`- ${name(best.pillar)} improved the most: ${signed(best.now - best.before)}.`);
  }
  if (least && least.now < least.before) {
    lines.push(`- ${name(least.pillar)} has the most room: ${signed(least.now - least.before)}.`);
  }
  lines.push(
    `- ${goalsDone.now} goals and ${tasksDone.now} tasks done, for ${points.now} points.`,
    `- ${focusMinutes.now} minutes focused, after ${focusMinutes.before} the week before.`,
  );
  if (wakeMinutes.now !== null) {
    const before = wakeMinutes.before === null ? '' : `, after ${formatClock(wakeMinutes.before)}`;
    lines.push(`- You got up at ${formatClock(wakeMinutes.now)} on average${before}.`);
  }
  return lines.join('\n');
}
