import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HabitsScreen } from '../src/habits/HabitsScreen.jsx';

const walk = {
  id: 'h1',
  pillar: 'health',
  title: 'Walk',
  schedule: { daysOfWeek: [1, 3] },
  target: { value: 30, unit: 'minutes' },
  archived: false,
};
let request;

beforeEach(() => {
  request = vi.fn();
});
afterEach(cleanup);

async function open(habits) {
  request.mockResolvedValueOnce(habits);
  render(<HabitsScreen request={request} />);
  await screen.findByText('Habits');
}
const section = (name) => within(screen.getByRole('region', { name }));

describe('HabitsScreen', () => {
  it('always shows all four pillars', async () => {
    await open([walk]);
    expect(section('Health').getByText('30 minutes · Mon, Wed')).toBeTruthy();
    for (const name of ['Wealth', 'Career', 'Wellness']) {
      expect(section(name).getByText('No habits yet.')).toBeTruthy();
    }
  });

  it('can retry after a failed load', async () => {
    request.mockRejectedValueOnce(new Error('Cannot reach LIFEVERSE.'));
    render(<HabitsScreen request={request} />);
    expect(await screen.findByText('Cannot reach LIFEVERSE.')).toBeTruthy();
    request.mockResolvedValueOnce([walk]);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Walk')).toBeTruthy();
  });

  it('adds a habit to its pillar', async () => {
    await open([]);
    fireEvent.click(screen.getByRole('button', { name: 'Add habit' }));
    fireEvent.change(screen.getByLabelText('Habit'), { target: { value: 'Read' } });
    fireEvent.change(screen.getByLabelText('Pillar'), { target: { value: 'career' } });
    fireEvent.click(screen.getByLabelText('Sunday'));
    request.mockImplementationOnce(async (_, { body }) => ({ ...body, id: 'h2', archived: false }));
    fireEvent.click(screen.getByRole('button', { name: 'Save habit' }));

    expect(await section('Career').findByText('Read')).toBeTruthy();
    expect(request).toHaveBeenLastCalledWith('/habits', {
      method: 'POST',
      body: {
        title: 'Read',
        pillar: 'career',
        schedule: { daysOfWeek: [1, 2, 3, 4, 5, 6] },
        target: { value: 1, unit: 'times' },
      },
    });
  });

  it('keeps the form and its text when saving fails', async () => {
    await open([walk]);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Walk' }));
    fireEvent.change(screen.getByLabelText('Habit'), { target: { value: 'Run' } });
    request.mockRejectedValueOnce(new Error('Something went wrong.'));
    fireEvent.click(screen.getByRole('button', { name: 'Save habit' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Something went wrong.');
    expect(screen.getByLabelText('Habit').value).toBe('Run');
  });

  it('does not send a habit without days', async () => {
    await open([{ ...walk, schedule: { daysOfWeek: [1] } }]);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Walk' }));
    fireEvent.click(screen.getByLabelText('Monday'));
    fireEvent.click(screen.getByRole('button', { name: 'Save habit' }));
    expect(screen.getByRole('alert').textContent).toBe('Choose at least one day.');
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('archives and restores', async () => {
    await open([walk]);
    request.mockResolvedValueOnce({ ...walk, archived: true });
    fireEvent.click(screen.getByRole('button', { name: 'Archive Walk' }));
    expect(await screen.findByText('Archived (1)')).toBeTruthy();
    expect(section('Health').getByText('No habits yet.')).toBeTruthy();

    request.mockResolvedValueOnce(walk);
    fireEvent.click(await screen.findByRole('button', { name: 'Restore Walk' }));
    expect(await section('Health').findByText('Walk')).toBeTruthy();
  });
});
