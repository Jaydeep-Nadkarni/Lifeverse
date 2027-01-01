import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GymControl } from '../src/today/GymControl.jsx';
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
  render(<GymControl goal={{ id: 'g', title: 'Workout', record, recent }} actions={actions} />);

it('asks gym or home first, and nothing else', () => {
  gym(null);
  expect(screen.queryByLabelText('Exercise')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'I went to the gym' }));
  expect(actions.save).toHaveBeenCalledWith('g', { place: 'gym' });
});

it('only asks what was done at the gym and how much, and offers the last exercises first', async () => {
  const press = { name: 'Leg press', quantity: 45, unit: 'reps' };
  const row = { name: 'Rowing', quantity: 10, unit: 'min' };
  gym({ status: 'completed', exercises: [row] }, [press, row]);
  const offered = screen.getByRole('group', { name: 'Exercises' }).querySelectorAll('button');
  expect(offered[0].textContent).toBe('Leg press');
  expect([...offered].map(({ textContent }) => textContent)).not.toContain('Rowing');

  fireEvent.click(offered[0]);
  expect(screen.getByLabelText('Quantity').value).toBe('45');
  fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '50' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(actions.save).toHaveBeenCalledWith('g', {
    place: 'gym',
    exercises: [row, { ...press, quantity: 50 }],
  });
  await waitFor(() => expect(screen.getByLabelText('Exercise').value).toBe(''));
  fireEvent.click(screen.getByRole('button', { name: 'Remove Rowing' }));
  expect(actions.save).toHaveBeenLastCalledWith('g', { place: 'gym', exercises: [] });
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
  fireEvent.change(screen.getByLabelText('When I got up'), { target: { value: '09:05' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(actions.save).toHaveBeenCalledWith('w', { value: 545 });
});
