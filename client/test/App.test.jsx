import { cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App.jsx';
import { loadGoogle } from '../src/lib/google.js';

// The whole app takes longer to draw than one screen.
configure({ asyncUtilTimeout: 4000 });

vi.mock('../src/lib/google.js', () => ({ loadGoogle: vi.fn() }));

const KEY = 'lifeverse.session';
const user = { id: 'u1', displayName: 'Asha', timezone: 'Asia/Kolkata' };
const emptyDay = {
  localDate: '2027-01-04',
  today: '2027-01-04',
  pillars: ['health', 'wealth', 'career', 'wellness'].map((pillar) => ({
    pillar,
    habits: [],
    summary: { scheduled: 0, completed: 0, partial: 0, skipped: 0 },
  })),
  tasks: { due: [], overdue: [], completed: 0 },
  focus: { minutes: 0, totalMinutes: 0 },
  journal: null,
};
const wallet = { coins: 7, xp: 150, level: 2, levelStartsAt: 100, nextLevelAt: 300 };
const ANSWERS = {
  '/weather': { place: null, now: null },
  '/rewards': wallet,
  '/focus': { active: null, minutesToday: 0, rewardLimitMinutes: 240, recent: [] },
  '/tasks/reminders': [],
  '/focus/history': [],
  '/city': { districts: [] },
  '/weight': { current: null, days: [] },
  '/reports': { isDue: false },
  '/achievements': { achievements: [], newlyEarned: [] },
  '/me/stats': {
    ...wallet,
    goalsDone: 12,
    activeDays: 5,
    focusMinutes: 90,
    tasksDone: 3,
    runs: { current: 2, longest: 4 },
  },
};
const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });
const failure = (status, code, message) => reply(status, { error: { code, message } });

let fetchMock;
let chooseAccount;

beforeEach(() => {
  localStorage.clear();
  fetchMock = vi.fn(async (url) =>
    reply(200, { data: ANSWERS[url.split('/api/v1')[1].split('?')[0]] ?? emptyDay }),
  );
  vi.stubGlobal('fetch', fetchMock);
  loadGoogle.mockResolvedValue({
    initialize: ({ callback }) => {
      chooseAccount = () => callback({ credential: 'google-token' });
    },
    renderButton: vi.fn(),
  });
});
afterEach(cleanup);

async function openSignedIn() {
  localStorage.setItem(KEY, 'session-token');
  fetchMock.mockResolvedValueOnce(reply(200, { data: user }));
  renderApp('/profile');
  await screen.findByRole('heading', { name: 'Profile' });
}

const renderApp = (path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

describe('signing in', () => {
  it('exchanges the Google credential for a session', async () => {
    renderApp();
    await waitFor(() => expect(chooseAccount).toBeTypeOf('function'));
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce(reply(200, { data: { token: 'session-token', user } }));
    chooseAccount();
    expect(await screen.findByText('Hello, Asha')).toBeTruthy();
    expect(localStorage.getItem(KEY)).toBe('session-token');

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('http://api.test/api/v1/auth/google');
    expect(JSON.parse(options.body)).toMatchObject({ credential: 'google-token' });
  });

  it('shows why sign-in failed and stays on the sign-in screen', async () => {
    renderApp();
    await waitFor(() => expect(loadGoogle).toHaveBeenCalled());
    await Promise.resolve();
    fetchMock.mockResolvedValueOnce(
      failure(503, 'SERVICE_UNAVAILABLE', 'The service is unavailable.'),
    );
    chooseAccount();
    expect((await screen.findByRole('alert')).textContent).toBe('The service is unavailable.');
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('explains when Google’s script is blocked', async () => {
    loadGoogle.mockRejectedValue(new Error('blocked'));
    renderApp();
    expect((await screen.findByRole('alert')).textContent).toContain('could not load');
  });
});

describe('returning with a saved session', () => {
  it('opens the profile', async () => {
    await openSignedIn();
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer session-token');
  });

  it('asks for sign-in again when the session was rejected', async () => {
    localStorage.setItem(KEY, 'old');
    fetchMock.mockResolvedValueOnce(failure(401, 'UNAUTHENTICATED', 'Sign in to continue.'));
    renderApp();
    expect(await screen.findByText('LIFEVERSE')).toBeTruthy();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('keeps the session during an outage and can retry', async () => {
    localStorage.setItem(KEY, 'session-token');
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    renderApp();
    expect(await screen.findByText(/Cannot reach LIFEVERSE/)).toBeTruthy();
    expect(localStorage.getItem(KEY)).toBe('session-token');

    fetchMock.mockResolvedValueOnce(reply(200, { data: user }));
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Hello, Asha')).toBeTruthy();
  });
});

describe('header', () => {
  it('shows coins and level, and reads them again after a change', async () => {
    await openSignedIn();
    expect(await screen.findByRole('link', { name: '7 coins, level 2' })).toBeTruthy();
    const reads = () => fetchMock.mock.calls.filter(([url]) => url.endsWith('/rewards')).length;
    // Once at the start, and once because the badges may have paid something.
    await waitFor(() => expect(reads()).toBe(2));
    fireEvent.click(screen.getByRole('link', { name: 'Timer' }));
    await waitFor(() => expect(reads()).toBe(3));
  });
});

describe('profile', () => {
  it('saves changes', async () => {
    await openSignedIn();
    const button = screen.getByRole('button', { name: 'Save changes' });
    expect(button.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Asha R' } });
    fetchMock.mockResolvedValueOnce(reply(200, { data: { ...user, displayName: 'Asha R' } }));
    fireEvent.click(button);
    expect(await screen.findByText('Saved')).toBeTruthy();
    expect(button.disabled).toBe(true);
  });

  it('keeps what was typed when saving fails', async () => {
    await openSignedIn();
    const input = screen.getByLabelText('Display name');
    fireEvent.change(input, { target: { value: 'Asha R' } });
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText(/Cannot reach LIFEVERSE/)).toBeTruthy();
    expect(input.value).toBe('Asha R');
  });

  it('signs out on this device even when the server cannot be reached', async () => {
    await openSignedIn();
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByText('LIFEVERSE')).toBeTruthy();
    expect(localStorage.getItem(KEY)).toBeNull();
  });
});

describe('while loading', () => {
  const never = () => new Promise(() => {});

  it.each([
    '/',
    '/goals',
    '/focus',
    '/coach',
    '/progress',
    '/tasks',
    '/city',
    '/rewards',
    '/profile',
  ])('shows the shape of %s without anything to press in it', (path) => {
    localStorage.setItem(KEY, 'session-token');
    fetchMock.mockImplementation(never);
    renderApp(path);
    expect(screen.getByRole('status').textContent).toBe('Loading your profile…');
    const page = document.querySelector('#content');
    expect(page.querySelector('.animate-pulse')).toBeTruthy();
    expect(page.querySelector('button, a, input')).toBeNull();
  });

  it('does not keep a shape for coins that could not be read', async () => {
    fetchMock.mockImplementation(async (url) =>
      url.endsWith('/me') ? reply(200, { data: user }) : failure(503, 'DOWN', 'Not available.'),
    );
    localStorage.setItem(KEY, 'session-token');
    renderApp('/profile');
    await screen.findByRole('heading', { name: 'Profile' });
    await waitFor(() => expect(document.querySelector('.animate-pulse')).toBeNull());
  });
});

describe('when something does not fit', () => {
  beforeEach(() => localStorage.setItem(KEY, 'token'));
  const open = (path, answers) => {
    fetchMock.mockImplementation(async (url) => {
      const asked = url.split('/api/v1')[1].split('?')[0];
      return reply(200, { data: { '/me': user, ...ANSWERS, ...answers }[asked] ?? emptyDay });
    });
    render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    );
  };

  it('shows a goal of a kind that it does not know yet', async () => {
    const goal = { id: 'g1', kind: 'later', title: 'New thing', target: { value: 1, unit: 'x' } };
    const pillars = emptyDay.pillars.map((area) =>
      area.pillar === 'health'
        ? { ...area, habits: [{ ...goal, scheduled: true, record: null }] }
        : area,
    );
    open('/', { '/dashboard': { ...emptyDay, pillars } });
    expect(await screen.findByText('New thing')).toBeTruthy();
    expect(screen.getByText('Update LIFEVERSE to use this goal.')).toBeTruthy();
  });

  it('keeps the menu when one page fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    open('/city', { '/city': { districts: [null] } });
    expect(await screen.findByText('This page could not be shown')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('link', { name: 'Today' })[0]);
    expect(await screen.findByRole('heading', { name: /Asha/ })).toBeTruthy();
    expect(screen.queryByText('This page could not be shown')).toBeNull();
    log.mockRestore();
  });
});
