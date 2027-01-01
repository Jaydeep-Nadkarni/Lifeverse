import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { GoalsScreen } from '../src/goals/GoalsScreen.jsx';

const walk = {
  id: 'h1',
  pillar: 'health',
  title: 'Walk',
  kind: 'check',
  exercise: null,
  schedule: { daysOfWeek: [1, 3], timesPerWeek: null },
  target: { value: 30, unit: 'minutes' },
  grows: false,
  private: false,
  archived: false,
};
let request;

beforeEach(() => {
  request = vi.fn();
});
afterEach(cleanup);

const renderScreen = () =>
  render(
    <MemoryRouter>
      <GoalsScreen request={request} />
    </MemoryRouter>,
  );
async function open(goals) {
  request.mockResolvedValueOnce(goals);
  renderScreen();
  await screen.findByText('Goals');
}
const section = (name) => within(screen.getByRole('region', { name }));

describe('GoalsScreen', () => {
  it('always shows all four areas', async () => {
    await open([walk]);
    expect(section('Health').getByText('30 minutes · Mon, Wed · Yes or no')).toBeTruthy();
    for (const name of ['Wealth', 'Career', 'Wellness']) {
      expect(section(name).getByText('No goals yet.')).toBeTruthy();
    }
  });

  it('can retry after a failed load', async () => {
    request.mockRejectedValueOnce(new Error('Cannot reach LIFEVERSE.'));
    renderScreen();
    expect(await screen.findByText('Cannot reach LIFEVERSE.')).toBeTruthy();
    request.mockResolvedValueOnce([walk]);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Walk')).toBeTruthy();
  });

  it('adds a goal to its area', async () => {
    await open([]);
    fireEvent.click(screen.getByRole('button', { name: 'Add goal' }));
    fireEvent.change(screen.getByLabelText('Goal'), { target: { value: 'Read' } });
    fireEvent.change(screen.getByLabelText('Area'), { target: { value: 'career' } });
    fireEvent.click(screen.getByLabelText('Sunday'));
    request.mockImplementationOnce(async (_, { body }) => ({ ...body, id: 'h2', archived: false }));
    fireEvent.click(screen.getByRole('button', { name: 'Save goal' }));

    expect(await section('Career').findByText('Read')).toBeTruthy();
    expect(request).toHaveBeenLastCalledWith('/habits', {
      method: 'POST',
      body: {
        title: 'Read',
        pillar: 'career',
        kind: 'check',
        schedule: { daysOfWeek: [1, 2, 3, 4, 5, 6], timesPerWeek: null },
        target: { value: 1, unit: 'times' },
        grows: false,
        private: false,
      },
    });
  });

  it('adds a growing goal that the camera counts', async () => {
    await open([]);
    fireEvent.click(screen.getByRole('button', { name: 'Add goal' }));
    fireEvent.change(screen.getByLabelText('Goal'), { target: { value: 'Legs' } });
    fireEvent.change(screen.getByLabelText('How it is measured'), { target: { value: 'camera' } });
    fireEvent.change(screen.getByLabelText('Exercise'), { target: { value: 'squat' } });
    fireEvent.change(screen.getByLabelText('How often'), { target: { value: '3' } });
    fireEvent.click(screen.getByLabelText(/Grow by 1%/));
    request.mockImplementationOnce(async (_, { body }) => ({ ...body, id: 'h3', archived: false }));
    fireEvent.click(screen.getByRole('button', { name: 'Save goal' }));
    expect(await section('Health').findByText('Legs')).toBeTruthy();
    expect(request.mock.lastCall[1].body).toMatchObject({
      kind: 'camera',
      exercise: 'squat',
      target: { value: 10, unit: 'squats' },
      schedule: { timesPerWeek: 3 },
      grows: true,
    });
  });

  it('keeps the form and its text when saving fails', async () => {
    await open([walk]);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Walk' }));
    fireEvent.change(screen.getByLabelText('Goal'), { target: { value: 'Run' } });
    request.mockRejectedValueOnce(new Error('Something went wrong.'));
    fireEvent.click(screen.getByRole('button', { name: 'Save goal' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Something went wrong.');
    expect(screen.getByLabelText('Goal').value).toBe('Run');
  });

  it('does not send a goal without days', async () => {
    await open([{ ...walk, schedule: { daysOfWeek: [1], timesPerWeek: null } }]);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Walk' }));
    fireEvent.click(screen.getByLabelText('Monday'));
    fireEvent.click(screen.getByRole('button', { name: 'Save goal' }));
    expect(screen.getByRole('alert').textContent).toBe('Choose at least one day.');
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('archives and restores', async () => {
    await open([walk]);
    request.mockResolvedValueOnce({ ...walk, archived: true });
    fireEvent.click(screen.getByRole('button', { name: 'Archive Walk' }));
    expect(await screen.findByText('Archived (1)')).toBeTruthy();
    expect(section('Health').getByText('No goals yet.')).toBeTruthy();

    request.mockResolvedValueOnce(walk);
    fireEvent.click(await screen.findByRole('button', { name: 'Restore Walk' }));
    expect(await section('Health').findByText('Walk')).toBeTruthy();
  });
});
