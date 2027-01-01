import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TodayScreen } from '../src/today/TodayScreen.jsx';

const walk = {
  id: 'h1',
  title: 'Walk',
  kind: 'check',
  target: { value: 30, unit: 'minutes' },
  record: null,
};
const none = { scheduled: 0, completed: 0, partial: 0, skipped: 0, notRecorded: 0 };

function day({ localDate = '2027-01-04', record = null, tasks, goal, journal = null } = {}) {
  return {
    localDate,
    today: '2027-01-04',
    pillars: [
      { pillar: 'health', habits: [{ ...walk, record, ...goal }], summary: { ...none, scheduled: 1 } },
      { pillar: 'wealth', habits: [], summary: none },
      { pillar: 'career', habits: [], summary: none },
      { pillar: 'wellness', habits: [], summary: none },
    ],
    tasks: { due: [], overdue: [], completed: 0, ...tasks },
    focus: { minutes: 45, totalMinutes: 1505 },
    journal,
  };
}
let request;
let send;

beforeEach(() => {
  request = vi.fn();
  // The worlds above the goals are only decoration.
  send = (path, options) =>
    path === '/city' ? Promise.reject(new Error('Not needed')) : request(path, options);
});
afterEach(cleanup);

async function open(first = day()) {
  request.mockResolvedValueOnce(first);
  render(
    <MemoryRouter>
      <TodayScreen request={send} user={{ displayName: 'Asha' }} />
    </MemoryRouter>,
  );
  await screen.findByText('Walk');
}
const choice = (name) => within(screen.getByRole('group', { name: 'Walk' })).getByRole('button', { name });
const pressed = (name) => choice(name).getAttribute('aria-pressed');

describe('TodayScreen', () => {
  it('shows all areas and an unrecorded goal with nothing selected', async () => {
    await open();
    for (const name of ['Health', 'Wealth', 'Career', 'Wellness']) {
      expect(screen.getByRole('region', { name })).toBeTruthy();
    }
    expect(['Done', 'Partly', 'Skipped'].map(pressed)).toEqual(['false', 'false', 'false']);
  });

  it('shows the focused time of the day and in total', async () => {
    await open();
    const link = screen.getByRole('link', { name: /Focused 45 min today/ });
    expect(link.textContent).toContain('25 h 5 min in total');
    expect(link.getAttribute('href')).toBe('/focus');
  });

  it('notes how the day felt, and can remove it again', async () => {
    await open();
    expect(screen.queryByLabelText('Note')).toBeNull();
    const entry = { localDate: '2027-01-04', mood: 4, note: '' };
    request.mockResolvedValueOnce(entry).mockResolvedValueOnce(day({ journal: entry }));
    fireEvent.click(screen.getByRole('button', { name: 'Good' }));
    fireEvent.change(await screen.findByLabelText('Note'), { target: { value: 'Calm' } });
    request
      .mockResolvedValueOnce({ ...entry, note: 'Calm' })
      .mockResolvedValueOnce(day({ journal: { ...entry, note: 'Calm' } }));
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(5));
    expect(request.mock.calls[3]).toEqual([
      '/journal/2027-01-04',
      { method: 'PUT', body: { mood: 4, note: 'Calm' } },
    ]);
    request.mockResolvedValueOnce(null).mockResolvedValueOnce(day());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Remove' }).disabled).toBe(false));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.queryByLabelText('Note')).toBeNull());
    expect(request.mock.calls[5]).toEqual(['/journal/2027-01-04', { method: 'DELETE' }]);
  });

  it('records a goal, then clears it when pressed again', async () => {
    await open();
    request.mockResolvedValueOnce({}).mockResolvedValueOnce(day({ record: { status: 'completed' } }));
    fireEvent.click(choice('Done'));
    await waitFor(() => expect(pressed('Done')).toBe('true'));
    expect(request).toHaveBeenCalledWith('/habits/h1/records/2027-01-04', {
      method: 'PUT',
      body: { status: 'completed' },
    });

    request.mockResolvedValueOnce(null).mockResolvedValueOnce(day());
    await waitFor(() => expect(choice('Done').disabled).toBe(false));
    fireEvent.click(choice('Done'));
    await waitFor(() => expect(pressed('Done')).toBe('false'));
    expect(request).toHaveBeenCalledWith('/habits/h1/records/2027-01-04', { method: 'DELETE' });
  });

  it('does not show a choice as saved when saving fails', async () => {
    await open();
    request.mockRejectedValueOnce(new Error('Cannot reach LIFEVERSE.'));
    fireEvent.click(choice('Done'));
    expect(await screen.findByText('Cannot reach LIFEVERSE.')).toBeTruthy();
    expect(pressed('Done')).toBe('false');
  });

  it('moves to earlier days but never past today', async () => {
    await open();
    expect(screen.getByRole('button', { name: 'Next day' }).disabled).toBe(true);
    request.mockResolvedValueOnce(day({ localDate: '2027-01-03' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous day' }));
    expect(await screen.findByText('Back to today')).toBeTruthy();
    expect(request).toHaveBeenLastCalledWith('/dashboard?date=2027-01-03', undefined);
    expect(screen.getByRole('button', { name: 'Next day' }).disabled).toBe(false);
  });

  it('completes a due task', async () => {
    const task = { id: 't1', title: 'Pay rent', dueDate: '2027-01-04' };
    await open(day({ tasks: { due: [task] } }));
    request.mockResolvedValueOnce({}).mockResolvedValueOnce(day({ tasks: { completed: 1 } }));
    fireEvent.click(screen.getByLabelText('Pay rent'));
    expect(await screen.findByText('1 completed')).toBeTruthy();
    expect(screen.queryByText('Pay rent')).toBeNull();
  });

  it('gives a new user the first goals before showing the day', async () => {
    request.mockResolvedValueOnce({ ...day(), needsStarterGoals: true }).mockResolvedValueOnce([]);
    await open();
    expect(request.mock.calls.map(([path]) => path)).toEqual([
      '/dashboard',
      '/habits/starter',
      '/dashboard',
    ]);
  });

  it('adds money on top of what is there', async () => {
    const goal = { kind: 'amount', total: 2500, target: { value: 100_000, unit: '₹' } };
    await open(day({ goal, record: { status: 'completed', value: 500 } }));
    expect(screen.getByText('₹2,500 of ₹1,00,000')).toBeTruthy();
    const field = screen.getByLabelText('Walk: add ₹');
    fireEvent.click(screen.getByRole('button', { name: '+1,000' }));
    fireEvent.click(screen.getByRole('button', { name: '+500' }));
    expect(field.value).toBe('1500');
    expect(request).toHaveBeenCalledTimes(1);
    fireEvent.change(field, { target: { value: '250.5' } });
    request.mockResolvedValueOnce({}).mockResolvedValueOnce(day({ goal }));
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(3));
    expect(request.mock.calls[1][1].body).toEqual({ value: 750.5 });
  });

  it('has three check-ins a day, none before its time, and nothing to skip', async () => {
    const sessions = [
      { from: '00:00', to: '08:00', checked: true, open: true },
      { from: '08:00', to: '16:00', checked: false, open: true },
      { from: '16:00', to: '24:00', checked: false, open: false },
    ];
    await open(day({ goal: { kind: 'sessions', sessions, target: { value: 3, unit: 'x' } } }));
    expect(screen.queryByText('Skipped')).toBeNull();
    const parts = within(screen.getByRole('group', { name: 'Walk' })).getAllByRole('button');
    expect(parts.map((part) => part.disabled)).toEqual([false, false, true]);
    request.mockResolvedValueOnce({}).mockResolvedValueOnce(day());
    fireEvent.click(parts[1]);
    await waitFor(() => expect(request).toHaveBeenCalledTimes(3));
    expect(request.mock.calls[1][1].body).toEqual({ sessions: [0, 1] });
  });

  it('says why proof was not counted, and keeps the link', async () => {
    await open(day({ goal: { kind: 'proof', proofs: [], target: { value: 1, unit: 'problems' } } }));
    const field = screen.getByLabelText('Walk: GitHub link');
    const url = 'https://github.com/asha/code/blob/main/a.py';
    fireEvent.change(field, { target: { value: url } });
    const verdict = { accepted: false, problem: 'Two Sum', comment: 'The loop is missing.' };
    const goal = { kind: 'proof', proofs: [], target: { value: 1, unit: 'problems' } };
    request.mockResolvedValueOnce(verdict).mockResolvedValueOnce(day({ goal }));
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(await screen.findByText('The loop is missing.')).toBeTruthy();
    expect(field.value).toBe(url);
  });

  it('asks before it uses the camera, and explains when it is blocked', async () => {
    const goal = { kind: 'camera', exercise: 'squat', target: { value: 10, unit: 'squats' } };
    const getUserMedia = vi.fn().mockRejectedValue(
      Object.assign(new Error('no'), { name: 'NotAllowedError' }),
    );
    vi.stubGlobal('navigator', { ...navigator, mediaDevices: { getUserMedia } });
    await open(day({ goal }));
    fireEvent.click(screen.getByRole('button', { name: 'Walk: start the camera' }));
    expect(screen.getByText(/never recorded, stored or sent/)).toBeTruthy();
    expect(getUserMedia).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Turn on the camera'));
    expect(await screen.findByText(/The camera is blocked/)).toBeTruthy();
    expect(request).toHaveBeenCalledTimes(1);
  });
});
