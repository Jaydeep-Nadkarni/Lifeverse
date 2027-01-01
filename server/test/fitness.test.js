import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ModelError } from '../src/modules/ai/providers.js';
import { EVERY_DAY, clearData, data, openTestApp } from './helpers.js';

const TODAY = '2027-01-17';
const START = new Date('2027-01-17T06:00:00Z');
const model = { complete: vi.fn() };
let t;

const plan = (as = t.asAsha) => as('post', '/workouts/home');
const enter = (done, day = TODAY, as = t.asAsha) => as('put', `/workouts/home/${day}`, { done });
const coins = async () => (await data(t.asAsha('get', '/rewards'))).coins;
const shown = async (day = TODAY) =>
  (await data(t.asAsha('get', `/dashboard?date=${day}`))).homeWorkout;
const turnOnCoach = () => t.asAsha('patch', '/coach/settings', { enabled: true });
const answer = (exercises) =>
  model.complete.mockResolvedValue({
    text: '',
    toolCalls: [{ name: 'plan_workout', arguments: JSON.stringify({ exercises }) }],
  });
const lunges = { name: 'Lunges', sets: 3, amount: 10, unit: 'reps', how: 'Step forward.' };
const plank = { name: 'Plank', sets: 3, amount: 20, unit: 'sec', how: 'Straight back.' };
const bridges = { name: 'Glute bridges', sets: 2, amount: 12, unit: 'reps', how: 'Hips up.' };
const sentData = () => {
  const { content } = model.complete.mock.calls.at(-1)[0].messages[1];
  return JSON.parse(content.replace(/^<data>\n|\n<\/data>$/g, ''));
};
const measure = async (kg, heightCm) => {
  await t.asAsha('put', '/weight/2027-01-10', { kg });
  await t.asAsha('patch', '/me', { heightCm });
};

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: START });
  t = await openTestApp('fitness-test', { coachModel: model });
}, 30_000);
beforeEach(async () => {
  vi.setSystemTime(Date.now() + 61_000);
  model.complete.mockReset();
  await clearData();
});
afterAll(async () => {
  vi.useRealTimers();
  await mongoose.disconnect();
});

describe('workout at home', () => {
  it('works without the Coach, and pays once for what was done', async () => {
    expect(await shown()).toBeNull();
    const workout = await data(plan());
    expect(workout).toMatchObject({ localDate: TODAY, status: null, madeBy: 'lifeverse' });
    expect(workout.exercises[0]).toMatchObject({ name: 'Lunges', sets: 3, amount: 10, done: 0 });
    expect(model.complete).not.toHaveBeenCalled();
    expect(await shown()).toEqual(workout);

    const goals = workout.exercises.map(({ sets, amount }) => sets * amount);
    expect(await data(enter([30, 0, 0, 0, 0]))).toMatchObject({ status: 'partial' });
    expect(await coins()).toBe(1);
    expect(await data(enter(goals))).toMatchObject({ status: 'completed' });
    await enter(goals);
    expect(await coins()).toBe(2);
    expect((await plan()).status).toBe(409); // Already started.

    await t.asAsha('delete', `/workouts/home/${TODAY}`);
    expect(await shown()).toBeNull();
    expect(await coins()).toBe(0);
  });

  it('asks for a little more where the goal was reached, and for less where it was not', async () => {
    const first = await data(plan());
    await enter([30, 30, 0, 0, 0]);
    vi.setSystemTime(Date.now() + 24 * 3600_000);
    const second = await data(plan());
    expect(second.localDate).toBe('2027-01-18');
    const names = second.exercises.map(({ name }) => name);
    expect(names.filter((name) => name === 'Lunges')).toEqual([]); // Something else first.
    await enter([0, 0, 0, 0, 0], '2027-01-18');
    vi.setSystemTime(Date.now() + 24 * 3600_000);
    const third = await data(plan());
    const amountOf = (wanted) => third.exercises.find(({ name }) => name === wanted)?.amount;
    expect(amountOf('Lunges')).toBe(11);
    expect(amountOf(first.exercises[1].name)).toBe(10);
    vi.setSystemTime(Date.now() - 2 * 24 * 3600_000);
  });

  it('is made by the model from the last workouts and the BMI, never from the weight', async () => {
    await turnOnCoach();
    await measure(70, 175);
    answer([lunges, plank, bridges, { ...lunges, name: 'Push-ups' }, { ...plank, sets: 50 }]);
    const workout = await data(plan());
    expect(workout.madeBy).toBe('coach');
    expect(workout.exercises).toEqual([lunges, plank, bridges].map((one) => ({ ...one, done: 0 })));
    expect(sentData().bmi).toBe(22.9);
    expect(JSON.stringify(sentData())).not.toMatch(/175|"70|weight/i);

    await data(plan()); // Another one, because nothing was done yet.
    expect(sentData().lastWorkouts[0].exercises[0]).toEqual({
      name: 'Lunges',
      goal: '3 x 10 reps',
      doneInTotal: 0,
    });
  });

  it('falls back to the usual exercises when the model gives nothing usable', async () => {
    await turnOnCoach();
    answer([lunges, { ...plank, amount: 9000 }]);
    expect((await data(plan())).madeBy).toBe('lifeverse');
    model.complete.mockRejectedValue(new ModelError('busy'));
    expect((await data(plan())).madeBy).toBe('lifeverse');
  });

  it('leaves out jumps when that is kinder to the joints', async () => {
    const names = async () => (await data(plan())).exercises.map(({ name }) => name);
    expect(await names()).toContain('Mountain climbers');
    await t.asAsha('delete', `/workouts/home/${TODAY}`);
    await measure(110, 170);
    expect(await names()).not.toContain('Mountain climbers');
  });

  it('belongs to its user, and rejects what makes no sense', async () => {
    await plan();
    expect((await enter([1, 1, 1, 1, 1], TODAY, t.asBen)).status).toBe(404);
    expect((await plan(t.anyone)).status).toBe(401);
    expect((await enter([1])).status).toBe(409);
    for (const bad of [[], [-1], [1.5], ['1']]) expect((await enter(bad)).status).toBe(400);
  });
});

describe('BMI', () => {
  const stats = async () => (await data(t.asAsha('get', '/me/stats'))).bmi;

  it('needs both the height and the weight', async () => {
    expect(await stats()).toBeNull();
    await t.asAsha('patch', '/me', { heightCm: 180 });
    expect(await stats()).toBeNull();
    await measure(81, 180);
    expect(await stats()).toBe(25);
  });

  it('is given to the Coach, without the weight and the height', async () => {
    await turnOnCoach();
    model.complete.mockResolvedValue({ text: 'Hello', toolCalls: [] });
    await t.asAsha('post', '/coach/messages', { text: 'Hi' });
    expect(sentData()).not.toHaveProperty('bmi');
    await measure(81, 180);
    await t.asAsha('post', '/coach/messages', { text: 'Hi' });
    expect(sentData().bmi).toBe(25);
    expect(JSON.stringify(sentData())).not.toMatch(/180|81/);
  });
});

describe('gym history', () => {
  it('lists the days at the gym with notes, and nothing that was done at home', async () => {
    const { id } = await data(
      t.asAsha('post', '/habits', {
        pillar: 'health',
        title: 'Workout',
        kind: 'gym',
        target: { value: 1, unit: 'workout' },
        schedule: EVERY_DAY,
        startDate: '2027-01-01',
      }),
    );
    const save = (day, body) => t.asAsha('put', `/habits/${id}/records/2027-01-${day}`, body);
    const press = { name: 'Bench press', quantity: 50, unit: 'kg', notes: 'Lifted 50 kg today' };
    await save('12', { place: 'gym', exercises: [{ name: 'Rowing', quantity: 10, unit: 'min' }] });
    await save('14', { place: 'gym', exercises: [press] });
    await save('15', { place: 'home' });
    await save('16', { place: 'gym' });
    await plan();

    const history = await data(t.asAsha('get', '/workouts/gym'));
    expect(history).toMatchObject({ total: 2, nextSkip: null });
    expect(history.days.map(({ localDate }) => localDate)).toEqual(['2027-01-14', '2027-01-12']);
    expect(history.days[0].exercises).toEqual([press]);
    expect((await data(t.asAsha('get', '/workouts/gym?skip=1'))).days).toHaveLength(1);
    expect((await data(t.asBen('get', '/workouts/gym'))).total).toBe(0);
    expect((await t.anyone('get', '/workouts/gym')).status).toBe(401);
    const tooLong = { ...press, notes: 'x'.repeat(201) };
    expect((await save('14', { place: 'gym', exercises: [tooLong] })).status).toBe(400);
  });
});
