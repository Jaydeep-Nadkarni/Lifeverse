import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App.jsx';
import { loadGoogle } from '../src/lib/google.js';

vi.mock('../src/lib/google.js', () => ({ loadGoogle: vi.fn() }));

const KEY = 'lifeverse.session';
const user = { id: 'u1', displayName: 'Asha', timezone: 'Asia/Kolkata' };
const emptyDay = {
  localDate: '2027-01-04',
  today: '2027-01-04',
  pillars: [],
  tasks: { due: [], overdue: [], completed: 0 },
};
const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });
const failure = (status, code, message) => reply(status, { error: { code, message } });

let fetchMock;
let chooseAccount;

beforeEach(() => {
  localStorage.clear();
  fetchMock = vi.fn(async () => reply(200, { data: emptyDay }));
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
  await screen.findByText('Hello, Asha');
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
    fetchMock.mockResolvedValueOnce(failure(503, 'SERVICE_UNAVAILABLE', 'The service is unavailable.'));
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

describe('profile', () => {
  it('saves changes', async () => {
    await openSignedIn();
    const button = screen.getByRole('button', { name: 'Save changes' });
    expect(button.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Asha R' } });
    fetchMock.mockResolvedValueOnce(reply(200, { data: { ...user, displayName: 'Asha R' } }));
    fireEvent.click(button);
    expect(await screen.findByText('Saved')).toBeTruthy();
    expect(screen.getByText('Hello, Asha R')).toBeTruthy();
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
