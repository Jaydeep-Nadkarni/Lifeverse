// Achievements count what was done in total. None depends on an unbroken streak, so a day off
// never costs anything.
export const ACHIEVEMENTS = Object.freeze(
  [
    ['first-step', 'Lift-off', 'Complete a daily goal', 'habitsCompleted', 1, 5],
    ['regular', 'In orbit', 'Complete daily goals 50 times', 'habitsCompleted', 50, 25],
    ['deep-space', 'Deep space', 'Complete daily goals 250 times', 'habitsCompleted', 250, 75],
    ['strong', 'Gravity defier', 'Do 500 push-ups and squats', 'reps', 500, 40],
    ['solver', 'Solver', 'Solve 10 coding problems', 'problems', 10, 20],
    ['problem-hunter', 'Problem hunter', 'Solve 100 coding problems', 'problems', 100, 100],
    ['first-focus', 'First light', 'Finish a full focus session', 'fullSessions', 1, 5],
    ['deep-focus', 'Steady beam', 'Focus for 10 hours in total', 'focusMinutes', 600, 25],
    ['seven-days', 'Seven good days', 'Show up on 7 days, in any order', 'activeDays', 7, 10],
    ['thirty-days', 'Thirty good days', 'Show up on 30 days, in any order', 'activeDays', 30, 35],
    ['hundred-days', 'A hundred good days', 'Show up on 100 days', 'activeDays', 100, 100],
    ['balanced', 'In balance', 'Work on all four areas in one day', 'balancedDays', 1, 15],
    ['tidy', 'Tidy path', 'Complete 10 tasks', 'tasksCompleted', 10, 10],
    ['trailblazer', 'Trailblazer', 'Complete 100 tasks', 'tasksCompleted', 100, 50],
    ['summit', 'Treasure found', 'Reach a whole amount, such as savings', 'amountsReached', 1, 50],
    ['town-planner', 'Town planner', 'Grow a city district to level 5', 'districtLevel', 5, 30],
  ].map(([code, title, description, measure, goal, coins]) =>
    Object.freeze({ code, title, description, measure, goal, coins }),
  ),
);
