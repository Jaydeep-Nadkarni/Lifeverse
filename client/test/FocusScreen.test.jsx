import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FocusScreen } from '../src/focus/FocusScreen.jsx';

const session = { id: 'f1', pillar: null, plannedMinutes: 25 };
const running = { ...session, status: 'active', remainingMs: 25 * 60_000 };
const done = { ...session, status: 'completed', minutes: 25, coins: 5, xp: 10 };
const focus = (changes) => ({
  active: null,
  minutesToday: 0,
  rewardLimitMinutes: 240,
  recent: [],
  ...changes,
});
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const history = [
  { localDate: '2027-01-03', minutes: 0, sessions: 0 },
  { localDate: '2027-01-04', minutes: 50, sessions: 2 },
];
let request;
let send;

beforeEach(() => {
  request = vi.fn();
  send = (path, options) =>
    path.startsWith('/focus/history') ? Promise.resolve(history) : request(path, options);
});
afterEach(cleanup);

async function open(first) {
  request.mockResolvedValueOnce(first);
  render(<FocusScreen request={send} />);
  await screen.findByRole('heading', { name: 'Timer' });
}

describe('FocusScreen', () => {
  it('sets the length with a slider, or with one press', async () => {
    await open(focus());
    const slider = screen.getByRole('slider', { name: 'Length' });
    fireEvent.change(slider, { target: { value: '90' } });
    expect(slider.getAttribute('aria-valuetext')).toBe('90 minutes');
    click('45 min');
    expect(slider.value).toBe('45');
    fireEvent.change(slider, { target: { value: '70' } });
    request.mockResolvedValueOnce({}).mockResolvedValueOnce(focus({ active: running }));
    click('Start');
    await screen.findByRole('timer');
    expect(request.mock.calls[1][1].body).toEqual({ plannedMinutes: 70 });
  });

  it('starts a session and shows the time left', async () => {
    await open(focus());
    click('45 min');
    expect(screen.queryByLabelText('Area')).toBeNull();
    request.mockResolvedValueOnce({}).mockResolvedValueOnce(focus({ active: running }));
    click('Start');
    expect((await screen.findByRole('timer')).textContent).toBe('25:00');
    expect(request).toHaveBeenCalledWith('/focus/sessions', {
      method: 'POST',
      body: { plannedMinutes: 45 },
    });
  });

  it('asks the server once when time runs out, then shows the result', async () => {
    await open(focus({ active: { ...running, remainingMs: 300 } }));
    let answer;
    request.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2), { timeout: 2000 });
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(request).toHaveBeenCalledTimes(2);
    answer(focus({ minutesToday: 25, recent: [done] }));
    expect((await screen.findByRole('status')).textContent).toBe(
      '25 minutes done. You earned 5 coins and 10 XP.',
    );
  });

  it('keeps the timer when stopping fails, and shows what was done when it works', async () => {
    await open(focus({ active: running }));
    request.mockRejectedValueOnce(new Error('Cannot reach LIFEVERSE.'));
    click('Stop');
    expect(await screen.findByText('Cannot reach LIFEVERSE.')).toBeTruthy();
    expect(screen.getByRole('timer')).toBeTruthy();

    const short = { ...done, status: 'ended', minutes: 1, coins: 0, xp: 0 };
    request.mockResolvedValueOnce(short).mockResolvedValueOnce(focus({ recent: [short] }));
    click('Stop');
    expect((await screen.findByRole('status')).textContent).toBe('1 minute done.');
  });

  it('shows the last days, also as a table', async () => {
    await open(focus());
    const table = await screen.findByRole('table', { hidden: true });
    expect(table.textContent).toContain('50');
  });

  it('suggests rest at the daily limit', async () => {
    await open(focus({ minutesToday: 240 }));
    expect(screen.getByText(/Time to rest/)).toBeTruthy();
  });
});
