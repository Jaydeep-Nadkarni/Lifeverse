import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { habitReward } from '../rewards/rules.js';
import { withRewards } from '../rewards/service.js';
import { HomeWorkout } from './model.js';
import { workoutStatus } from './rules.js';

export const toWorkout = (workout) =>
  workout && {
    localDate: workout.localDate,
    status: workout.status,
    madeBy: workout.madeBy,
    exercises: workout.exercises.map(({ name, sets, amount, unit, how, done }) => ({
      name,
      sets,
      amount,
      unit,
      how,
      done,
    })),
  };

const notFound = () =>
  new AppError(404, ERROR_CODES.NOT_FOUND, 'There is no home workout for this day.');

export const getHomeWorkout = async (userId, localDate) =>
  toWorkout(await HomeWorkout.findOne({ userId, localDate }));

const rewardFor = (localDate, status) => ({
  sourceType: 'workout',
  sourceId: `home:${localDate}`,
  title: 'Home workout',
  pillar: 'health',
  ...habitReward(status),
});

// Replaces what was done, one number per exercise, so repeating a request changes nothing.
export async function saveHomeWorkout(userId, localDate, done) {
  return withRewards(userId, async ({ session, setReward }) => {
    const workout = await HomeWorkout.findOne({ userId, localDate }).session(session);
    if (!workout) throw notFound();
    if (done.length !== workout.exercises.length) {
      throw new AppError(409, ERROR_CODES.CONFLICT, 'This workout has changed. Load it again.');
    }
    workout.exercises.forEach((exercise, index) => {
      exercise.done = done[index];
    });
    workout.status = workoutStatus(workout.exercises);
    await workout.save({ session });
    await setReward(rewardFor(localDate, workout.status));
    return toWorkout(workout);
  });
}

export async function removeHomeWorkout(userId, localDate) {
  await withRewards(userId, async ({ session, setReward }) => {
    await HomeWorkout.deleteOne({ userId, localDate }, { session });
    await setReward(rewardFor(localDate, null));
  });
}
