import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FocusScreen } from '../src/focus/FocusScreen.jsx';

const session = { id: 'f1', pillar: null, plannedMinutes: 25 };
const running = { ...session, status: 'active', remainingMs: 25 * 60_000 };
const done = { ...session, status: 'completed', minutes: 25, coins: 25, xp: 10 };
const focus = (changes) => ({
  active: null,
  minutesToday: 0,
  rewardLimitMinutes: 240,
  recent: [],
  buildings: 2,
  ...changes,
});
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const history = [
  { localDate: '2027-01-03', minutes: 0, sessions: 0 },
  { localDate: '2027-01-04', minutes: 50, sessions: 2 },
];
const stats = {
  today: 50,
  last7Days: 50,
  last30Days: 400,
  total: 1505,
  sessions: 61,
  days: 20,
  labels: [
    { label: 'Study', minutes: 1500 },
    { label: null, minutes: 5 },
  ],
};
const city = {
  totalMinutes: 75,
  buildings: [
    { id: 'f1', minutes: 50 },
    { id: 'f2', minutes: 25 },
  ],
  landmarks: [
    { id: 'beacon', name: 'Beacon', atMinutes: 60, built: true },
    { id: 'train', name: 'Sky train', atMinutes: 300, built: false },
  ],
};
let request;
let send;

beforeEach(() => {
  request = vi.fn();
  send = (path, options) => {
    if (path.startsWith('/focus/history')) return Promise.resolve(history);
    if (path === '/focus/city') return Promise.resolve(city);
    if (path === '/focus/stats') return Promise.resolve(stats);
    return request(path, options);
  };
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
      '25 minutes done. Your city has a new building. You earned 25 coins and 10 XP.',
    );
  });

  it('keeps the timer when stopping fails, and shows what was done when it works', async () => {
    await open(focus({ active: running }));
    request.mockRejectedValueOnce(new Error('Cannot reach LIFEVERSE.'));
    click('Stop');
    expect(await screen.findByText('Cannot reach LIFEVERSE.')).toBeTruthy();
    expect(screen.getByRole('timer')).toBeTruthy();

    const short = { ...done, status: 'ended', minutes: 12, coins: 0, xp: 4 };
    request.mockResolvedValueOnce(short).mockResolvedValueOnce(focus({ recent: [short] }));
    click('Stop');
    expect((await screen.findByRole('status')).textContent).toBe(
      '12 minutes done. Your city has a new building. You earned 4 XP.',
    );
  });

  it('shows the last days, also as a table', async () => {
    await open(focus());
    const table = await screen.findByRole('table', { hidden: true });
    expect(table.textContent).toContain('50');
  });

  it('shows the total focused time and what it went into', async () => {
    await open(focus());
    const totals = within(await screen.findByRole('region', { name: 'Total focused time' }));
    expect(totals.getByText('25 h 5 min')).toBeTruthy();
    expect(totals.getByText('61 sessions on 20 days')).toBeTruthy();
    expect(totals.getByText('6 h 40 min')).toBeTruthy();
    expect(totals.getByText('Study').nextSibling.textContent).toBe('25 h');
    expect(totals.getByText('No label')).toBeTruthy();
  });

  it('shows the city that the sessions built and what comes next', async () => {
    await open(focus());
    const shown = within(await screen.findByRole('region', { name: 'Focus city' }));
    expect(shown.getByText(/2 buildings from 1 h 15 min of focus/)).toBeTruthy();
    expect(shown.getByText('Sky train in 3 h 45 min of focus')).toBeTruthy();
    const marks = within(shown.getByRole('list', { name: 'Landmarks' })).getAllByRole('listitem');
    expect(marks.map((item) => item.textContent)).toEqual(['Beaconbuilt', 'Sky train5 h']);
  });

  it('says what the chosen length builds', async () => {
    await open(focus());
    const slider = screen.getByRole('slider', { name: 'Length' });
    for (const [minutes, name] of [
      [20, 'a small dome'],
      [25, 'a slim tower'],
      [45, 'a stepped tower'],
      [120, 'a twin tower'],
    ]) {
      fireEvent.change(slider, { target: { value: String(minutes) } });
      expect(screen.getByText(new RegExp(`Builds ${name}`))).toBeTruthy();
    }
  });

  it('starts with a label, also one used before', async () => {
    await open(focus({ recent: [{ ...done, id: 'f0', label: 'Study' }] }));
    click('Study');
    expect(screen.getByLabelText('What for?').value).toBe('Study');
    fireEvent.change(screen.getByLabelText('What for?'), { target: { value: ' Essay ' } });
    const active = { ...running, label: 'Essay' };
    request.mockResolvedValueOnce({}).mockResolvedValueOnce(focus({ active }));
    click('Start');
    await screen.findByRole('timer');
    expect(request.mock.calls[1][1].body).toEqual({ plannedMinutes: 25, label: 'Essay' });
    expect(screen.getByText('Essay')).toBeTruthy();
  });

  it('offers a break after a session, which can be ended early', async () => {
    await open(focus({ active: running }));
    request.mockResolvedValueOnce(done).mockResolvedValueOnce(focus({ recent: [done] }));
    click('Stop');
    await screen.findByRole('status');
    click('Take a 5 minute break');
    expect(screen.getByRole('timer').textContent).toBe('5:00');
    click('End break');
    expect(screen.getByRole('slider', { name: 'Length' })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('fills the page on request, and Escape brings the page back', async () => {
    await open(focus());
    click('Full screen');
    expect(screen.getByRole('button', { name: 'Leave full screen' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Full screen' })).toBeTruthy();
  });

  it('suggests rest at the daily limit', async () => {
    await open(focus({ minutesToday: 240 }));
    expect(screen.getByText(/Time to rest/)).toBeTruthy();
  });
});
