// Every reward in LIFEVERSE is decided here.
const NOTHING = Object.freeze({ coins: 0, xp: 0 });

const HABIT_REWARDS = Object.freeze({
  completed: Object.freeze({ coins: 2, xp: 10 }),
  partial: Object.freeze({ coins: 1, xp: 5 }),
  skipped: NOTHING,
});
// By difficulty. The Coach picks one of the three, and what each pays is fixed here.
const TASK_REWARDS = Object.freeze({
  easy: Object.freeze({ coins: 2, xp: 5 }),
  medium: Object.freeze({ coins: 4, xp: 10 }),
  hard: Object.freeze({ coins: 8, xp: 20 }),
});
const FOCUS_BLOCK_MINUTES = 5;
const FOCUS_BLOCK_XP = 2;
// A finished timer pays a coin a minute, and a longer one more for each minute. In tenths, so that
// the sums stay exact. The user asked that no screen mentions this.
const FOCUS_BONUS = Object.freeze(
  [
    [120, 50],
    [100, 35],
    [90, 30],
    [75, 25],
    [60, 20],
    [45, 15],
    [26, 12], // 25 minutes are 25 coins.
    [0, 10],
  ].map(([fromMinutes, tenths]) => Object.freeze({ fromMinutes, tenths })),
);

// Focus beyond this in one day is still counted, but earns nothing, so overwork never pays.
export const FOCUS_REWARD_LIMIT_MINUTES = 240;

export const habitReward = (status) => HABIT_REWARDS[status] ?? NOTHING;
// Subtasks earn nothing themselves, so splitting a task up does not pay more than doing it.
export const taskWorth = ({ difficulty, parentId }) =>
  parentId ? NOTHING : TASK_REWARDS[difficulty ?? 'easy'];
export const taskReward = (task) => (task.status === 'completed' ? taskWorth(task) : NOTHING);

// Coins are only for a timer that ran its full length. One stopped early still earns XP.
export function focusReward({ minutes, earlierThatDay, completed }) {
  const left = Math.max(0, FOCUS_REWARD_LIMIT_MINUTES - earlierThatDay);
  const paid = Math.min(minutes, left);
  const { tenths } = FOCUS_BONUS.find(({ fromMinutes }) => minutes >= fromMinutes);
  return {
    coins: completed ? Math.round((paid * tenths) / 10) : 0,
    xp: Math.floor(paid / FOCUS_BLOCK_MINUTES) * FOCUS_BLOCK_XP,
  };
}

// Level 2 starts at 100 XP, level 3 at 300, level 4 at 600: each step is 100 XP longer.
const levelStart = (level) => 50 * level * (level - 1);

export function describeLevel(xp) {
  let level = 1;
  while (levelStart(level + 1) <= xp) level += 1;
  return {
    level,
    levelStartsAt: levelStart(level),
    nextLevelAt: levelStart(level + 1),
  };
}
