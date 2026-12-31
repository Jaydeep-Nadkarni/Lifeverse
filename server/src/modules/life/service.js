import { PILLARS } from '../../constants.js';
import { getHabitsForDate } from '../habits/service.js';
import { getTasksForDate } from '../tasks/service.js';
import { getToday } from '../users/service.js';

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
  const [habits, tasks] = await Promise.all([
    getHabitsForDate(userId, localDate, timezone),
    getTasksForDate(userId, localDate),
  ]);

  return {
    localDate,
    today,
    timezone,
    pillars: PILLARS.map((pillar) => {
      const own = habits.filter((habit) => habit.pillar === pillar);
      return { pillar, habits: own, summary: summarise(own) };
    }),
    tasks,
  };
}
