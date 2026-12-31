import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FocusScreen } from '../src/focus/FocusScreen.jsx';

const running = { id: 'f1', pillar: 'career', status: 'active', remainingMs: 25 * 60_000 };
const done = { id: 'f1', pillar: 'career', status: 'completed', minutes: 25, coins: 5, xp: 10 };
const focus = (changes) => ({
  active: null,
  minutesToday: 0,
  rewardLimitMinutes: 240,
  recent: [],
  ...changes,
});
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
let request;

beforeEach(() => {
  request = vi.fn();
});
afterEach(cleanup);

async function open(first) {
  request.mockResolvedValueOnce(first);
  render(<FocusScreen request={request} />);
  await screen.findByRole('heading', { name: 'Focus' });
}

describe('FocusScreen', () => {
  it('starts a session and shows the time left', async () => {
    await open(focus());
    click('45 min');
    fireEvent.change(screen.getByLabelText('Pillar'), { target: { value: 'wellness' } });
    request.mockResolvedValueOnce({}).mockResolvedValueOnce(focus({ active: running }));
    click('Start focus');
    expect((await screen.findByRole('timer')).textContent).toBe('25:00');
    expect(request).toHaveBeenCalledWith('/focus/sessions', {
      method: 'POST',
      body: { pillar: 'wellness', plannedMinutes: 45 },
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
      '25 minutes of focus done. You earned 5 coins and 10 XP.',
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
    expect((await screen.findByRole('status')).textContent).toBe('1 minute of focus done.');
  });

  it('suggests rest at the daily limit', async () => {
    await open(focus({ minutesToday: 240 }));
    expect(screen.getByText(/Time to rest/)).toBeTruthy();
  });
});
