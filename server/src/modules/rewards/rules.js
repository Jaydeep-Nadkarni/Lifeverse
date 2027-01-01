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
const FOCUS_BLOCK_REWARD = Object.freeze({ coins: 1, xp: 2 });

// Focus beyond this in one day is still counted, but earns nothing, so overwork never pays.
export const FOCUS_REWARD_LIMIT_MINUTES = 240;

export const habitReward = (status) => HABIT_REWARDS[status] ?? NOTHING;
// Subtasks earn nothing themselves, so splitting a task up does not pay more than doing it.
export const taskWorth = ({ difficulty, parentId }) =>
  parentId ? NOTHING : TASK_REWARDS[difficulty ?? 'easy'];
export const taskReward = (task) => (task.status === 'completed' ? taskWorth(task) : NOTHING);

export function focusReward(minutes, minutesEarlierThatDay) {
  const left = Math.max(0, FOCUS_REWARD_LIMIT_MINUTES - minutesEarlierThatDay);
  const blocks = Math.floor(Math.min(minutes, left) / FOCUS_BLOCK_MINUTES);
  return {
    coins: blocks * FOCUS_BLOCK_REWARD.coins,
    xp: blocks * FOCUS_BLOCK_REWARD.xp,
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
