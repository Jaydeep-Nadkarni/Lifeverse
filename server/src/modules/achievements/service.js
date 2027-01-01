import { getHighestDistrictLevel } from '../city/service.js';
import { getFocusTotals } from '../focus/service.js';
import { getHabitTotals } from '../habits/service.js';
import { withRewards } from '../rewards/service.js';
import { getTaskTotal } from '../tasks/service.js';
import { EarnedAchievement } from './model.js';
import { ACHIEVEMENTS } from './rules.js';

async function measure(userId) {
  const [focus, habits, tasksCompleted, districtLevel] = await Promise.all([
    getFocusTotals(userId),
    getHabitTotals(userId),
    getTaskTotal(userId),
    getHighestDistrictLevel(userId),
  ]);
  return {
    focusMinutes: focus.minutes,
    fullSessions: focus.fullSessions,
    habitsCompleted: habits.completed,
    activeDays: habits.activeDays,
    balancedDays: habits.balancedDays,
    tasksCompleted,
    amountsReached: habits.amountsReached,
    reps: habits.reps,
    problems: habits.problems,
    districtLevel,
  };
}

function award(userId, { code, title, coins }) {
  return withRewards(userId, async ({ session, setReward }) => {
    await EarnedAchievement.updateOne(
      { userId, code },
      { $setOnInsert: { userId, code } },
      { upsert: true, session },
    );
    // Paid once, however often this runs.
    await setReward({
      sourceType: 'achievement',
      sourceId: code,
      title,
      coins,
      xp: 0,
    });
  });
}

// Awards whatever has been reached since the last look.
export async function listAchievements(userId) {
  const [values, before] = await Promise.all([measure(userId), EarnedAchievement.find({ userId })]);
  const had = new Set(before.map(({ code }) => code));
  const reached = ACHIEVEMENTS.filter(
    (achievement) => !had.has(achievement.code) && values[achievement.measure] >= achievement.goal,
  );
  for (const achievement of reached) await award(userId, achievement);

  const earned = reached.length > 0 ? await EarnedAchievement.find({ userId }) : before;
  const earnedAt = new Map(earned.map((row) => [row.code, row.earnedAt.toISOString()]));
  return {
    newlyEarned: reached.map(({ code }) => code),
    achievements: ACHIEVEMENTS.map(({ code, title, description, goal, coins, ...rest }) => ({
      code,
      title,
      description,
      goal,
      coins,
      progress: Math.min(goal, values[rest.measure]),
      earnedAt: earnedAt.get(code) ?? null,
    })),
  };
}
