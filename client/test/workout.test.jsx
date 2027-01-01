import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { setTime } from './fields.js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GymScreen } from '../src/gym/GymScreen.jsx';
import { GymControl } from '../src/today/GymControl.jsx';
import { HomeWorkout } from '../src/today/HomeWorkout.jsx';
import { WakeControl } from '../src/today/WakeControl.jsx';

let actions;
beforeEach(() => {
  actions = { save: vi.fn(async () => {}), clear: vi.fn(async () => {}) };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const gym = (record, recent = []) =>
  render(
    <MemoryRouter>
      <GymControl goal={{ id: 'g', title: 'Workout', record, recent }} actions={actions} />
    </MemoryRouter>,
  );

it('asks gym or home first, and nothing else', () => {
  gym(null);
  expect(screen.queryByLabelText('Exercise')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'I went to the gym' }));
  expect(actions.save).toHaveBeenCalledWith('g', { place: 'gym' });
});

it('starts blank at the gym, and keeps exercise, quantity with unit and notes', async () => {
  const row = { name: 'Rowing', quantity: 10, unit: 'min', notes: 'Easy pace' };
  gym({ status: 'completed', exercises: [row] }, [{ name: 'Leg press', unit: 'reps' }]);
  for (const field of ['Exercise', 'Quantity', 'Notes']) {
    expect(screen.getByLabelText(field).value).toBe('');
  }
  expect(screen.getByText('Easy pace')).toBeTruthy();
  const type = (label, value) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  type('Exercise', ' Bench press ');
  type('Quantity', '30');
  type('Notes', 'I lifted 50 kg today');
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(actions.save).toHaveBeenCalledWith('g', {
    place: 'gym',
    exercises: [
      row,
      { name: 'Bench press', quantity: 30, unit: 'reps', notes: 'I lifted 50 kg today' },
    ],
  });
  await waitFor(() => expect(screen.getByLabelText('Exercise').value).toBe(''));
  fireEvent.click(screen.getByRole('button', { name: 'Remove Rowing' }));
  expect(actions.save).toHaveBeenLastCalledWith('g', { place: 'gym', exercises: [] });
});

const lunges = { name: 'Lunges', sets: 3, amount: 10, unit: 'reps', how: '', done: 0 };
const plank = { name: 'Plank', sets: 3, amount: 20, unit: 'sec', how: '', done: 0 };
const home = (workout, isToday = true) =>
  render(<HomeWorkout workout={workout} isToday={isToday} actions={actions} />);

it('offers a home workout, and takes how many of each were done', async () => {
  Object.assign(actions, {
    planWorkout: vi.fn(async () => {}),
    saveWorkout: vi.fn(async () => {}),
  });
  home(null);
  expect(screen.getByText('Want a dedicated home workout today?')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Yes, make me one' }));
  expect(actions.planWorkout).toHaveBeenCalled();
  cleanup();

  home({ status: null, exercises: [lunges, plank] });
  expect(screen.getByText('10 reps × 3')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Lunges: how many reps you did'), {
    target: { value: '25' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Plank: did all 60' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save what I did' }));
  await waitFor(() => expect(actions.saveWorkout).toHaveBeenCalledWith([25, 60]));
  cleanup();

  home(null, false);
  expect(screen.queryByText(/home workout/i)).toBeNull();
});

it('lists the days at the gym with their notes', async () => {
  const day = (id, localDate, exercises) => ({ id, localDate, exercises });
  const press = { name: 'Bench press', quantity: 30, unit: 'reps', notes: 'I lifted 50 kg today' };
  const pages = {
    '/workouts/gym': { total: 2, days: [day('a', '2027-01-04', [press])], nextSkip: 1 },
    '/workouts/gym?skip=1': { total: 2, days: [day('b', '2027-01-02', [press])], nextSkip: null },
  };
  render(
    <MemoryRouter>
      <GymScreen request={async (path) => pages[path]} />
    </MemoryRouter>,
  );
  expect(await screen.findByText('Monday, 04-01-2027')).toBeTruthy();
  expect(screen.getByText('I lifted 50 kg today')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Earlier days' }));
  expect(await screen.findByText('Saturday, 02-01-2027')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Earlier days' })).toBeNull();
});

it('can change from home to the gym after all', () => {
  gym({ status: 'replaced' });
  fireEvent.click(screen.getByRole('button', { name: 'I went to the gym after all' }));
  expect(actions.clear).toHaveBeenCalledWith('g');
});

const wake = (record, isToday = true) =>
  render(
    <MemoryRouter>
      <WakeControl
        goal={{ id: 'w', target: { value: 660, unit: 'clock' }, record }}
        isToday={isToday}
        timezone="Asia/Kolkata"
        actions={actions}
      />
    </MemoryRouter>,
  );

it('notes the time on the clocks of the user when they are awake', () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-04T05:10:00Z') });
  wake(null);
  fireEvent.click(screen.getByRole('button', { name: 'I’m awake' }));
  expect(actions.save).toHaveBeenCalledWith('w', { value: 640 });
});

it('compares with the plan without blame', () => {
  wake({ status: 'completed', value: 640 });
  expect(screen.getByText('20 min earlier than planned. Well done.')).toBeTruthy();
  cleanup();
  wake({ status: 'partial', value: 690 });
  expect(screen.getByText(/30 min after the plan/)).toBeTruthy();
  cleanup();
  wake(null, false);
  expect(screen.queryByRole('button', { name: 'I’m awake' })).toBeNull();
  setTime('When I got up', { hour: 9, minute: 5, half: 'AM' });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(actions.save).toHaveBeenCalledWith('w', { value: 545 });
});
