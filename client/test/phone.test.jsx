import {
  act,
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setTime, shown } from './fields.js';
import { App } from '../src/App.jsx';

// The whole app takes longer to draw than one screen.
configure({ asyncUtilTimeout: 4000 });

vi.mock('../src/scenes/Scene3D.jsx', () => ({ Scene3D: () => null }));

const user = { id: 'u1', displayName: 'Asha', timezone: 'Asia/Kolkata' };
const day = {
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
const off = { agreed: false, running: false, mayBeRestricted: true, blocking: false };
const counter = {
  shown: true,
  planet: true,
  size: 'm',
  color: 'night',
  solid: 100,
  hiddenToday: false,
  moved: false,
};
const noReels = {
  ...off,
  perDay: 20,
  later: null,
  bought: 0,
  today: '2027-01-04',
  days: '{}',
  mood: 'fresh',
  counter,
};

// Stands in for the Android app.
let calls;
let now;
let answers;
const event = (name, data) =>
  act(async () => {
    window.lifeverseApp.onmessage({ data: JSON.stringify({ event: name, data }) });
  });
const named = (name) => calls.filter((call) => call.name === name);

beforeEach(() => {
  // As in newer browsers, where it returns a promise.
  window.scrollTo = async () => {};
  calls = [];
  now = {
    session: { status: 'signedIn', user },
    connection: { isOffline: false, isSlow: false, waiting: 0 },
    space: { top: 30, bottom: 20, keyboard: false },
    path: null,
  };
  answers = {
    start: () => now,
    request: ({ path }) => {
      if (path.startsWith('/dashboard')) return day;
      if (path === '/rewards') throw { code: 'UNREACHABLE', message: 'Cannot reach LIFEVERSE.' };
      if (path === '/weather') return { place: null, now: null };
      if (path.startsWith('/weight')) return { current: null, days: [] };
      if (['/me/stats', '/achievements'].includes(path))
        throw { code: 'UNREACHABLE', message: 'Cannot reach LIFEVERSE.' };
      return path === '/city' ? { districts: [] } : [];
    },
    reels: () => noReels,
  };
  window.lifeverseApp = {
    async postMessage(text) {
      const { id, name, input } = JSON.parse(text);
      calls.push({ name, input });
      let answer;
      try {
        answer = { id, data: (await answers[name]?.(input)) ?? null };
      } catch (error) {
        answer = { id, error };
      }
      this.onmessage({ data: JSON.stringify(answer) });
    },
  };
});
afterEach(() => {
  cleanup();
  delete window.lifeverseApp;
});

const open = (path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

it('shows the same screens, and leaves the session and the network to the app', async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  open();
  expect(await screen.findByText('Hello, Asha')).toBeTruthy();
  expect(fetchMock).not.toHaveBeenCalled();
  expect(named('request').map(({ input }) => input.path)).toContain('/dashboard');
  expect(document.documentElement.style.getPropertyValue('--space-top')).toBe('30px');
  expect(screen.getByRole('link', { name: 'Reels' })).toBeTruthy();
});

it('signs in through the app and shows why it failed', async () => {
  now.session = { status: 'signedOut' };
  answers.signIn = () => {
    throw { code: 'CANCELLED', message: 'Did not finish.' };
  };
  open();
  fireEvent.click(await screen.findByRole('button', { name: 'Continue with Google' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Did not finish.');
  await event('session', { status: 'signedIn', user });
  expect(await screen.findByText('Hello, Asha')).toBeTruthy();
});

it('says when it is offline, and asks before signing out loses changes', async () => {
  open();
  await screen.findByText('Hello, Asha');
  await event('connection', { isOffline: true, isSlow: false, waiting: 2 });
  expect(screen.getByText('You are offline. 2 changes saved on this phone.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Send now' }));
  await waitFor(() => expect(named('sync')).toHaveLength(1));

  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(named('signOut')).toHaveLength(0);
  await event('back');
  expect(screen.queryByRole('button', { name: 'Stay' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sign out anyway' }));
  expect(named('signOut')).toHaveLength(1);
});

it('goes back to Today first, and only then leaves the app', async () => {
  open('/reels');
  await screen.findByRole('button', { name: 'Turn on' });
  await event('back');
  expect(await screen.findByText('Hello, Asha')).toBeTruthy();
  expect(named('exit')).toHaveLength(0);
  await event('back');
  expect(named('exit')).toHaveLength(1);
});

it('reads again when the user comes back or a slow server has answered', async () => {
  open();
  await screen.findByText('Hello, Asha');
  const days = () => named('request').filter(({ input }) => input.path === '/dashboard').length;
  const before = days();
  await event('fresh');
  await waitFor(() => expect(days()).toBe(before + 1));
});

it('turns Reels on only after a clear yes, and says what is left to do', async () => {
  answers.reels = ({ action }) => ({ ...noReels, agreed: action === 'agree' });
  open('/reels');
  fireEvent.click(await screen.findByRole('button', { name: 'Turn on' }));
  expect(screen.getByText(/Nothing is sent to LIFEVERSE/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
  expect(named('reels').map(({ input }) => input.action)).not.toContain('agree');

  fireEvent.click(screen.getByRole('button', { name: 'Turn on' }));
  fireEvent.click(screen.getByRole('button', { name: 'I agree' }));
  expect(await screen.findByText(/One step left/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Open accessibility settings' }));
  expect(named('reels').at(-1).input.action).toBe('openAccessibilitySettings');
});

it('shows the count, and saves any limit once it is typed', async () => {
  const days = {
    '2027-01-03': { youtube: { reels: 1, ms: 20_000 } },
    '2027-01-04': {
      instagram: { reels: 10, ms: 240_000 },
      youtube: { reels: 2, ms: 61_000 },
    },
  };
  answers.reels = () => ({
    ...noReels,
    agreed: true,
    running: true,
    blocking: true,
    days: JSON.stringify(days),
  });
  open('/reels');
  expect(await screen.findByText(/limit today: 20$/)).toBeTruthy();
  expect(screen.getByText('12 videos')).toBeTruthy();
  expect(screen.getAllByText('12 videos · 5 min')).toHaveLength(1);
  expect(screen.getByText('1 video · under 1 min')).toBeTruthy();
  expect(screen.getAllByText('Not counted')).toHaveLength(5);

  const limit = screen.getByLabelText('Videos a day');
  const choices = () => named('reels').filter(({ input }) => input.action === 'setLimit');
  // An empty field is not a choice.
  fireEvent.change(limit, { target: { value: '' } });
  fireEvent.blur(limit);
  expect(limit.value).toBe('20');
  fireEvent.change(limit, { target: { value: '0' } });
  expect(screen.getByText('Always closed')).toBeTruthy();
  expect(choices()).toHaveLength(0);
  fireEvent.blur(limit);
  expect(choices().map(({ input }) => input.options)).toEqual([{ on: true, perDay: 0 }]);
});

it('lets the user change the counter, and bring it back', async () => {
  let status = {
    ...noReels,
    agreed: true,
    running: true,
    counter: { ...counter, hiddenToday: true, moved: true },
  };
  answers.reels = ({ action, options }) => {
    if (action === 'setCounter') {
      status = { ...status, counter: { ...status.counter, ...options } };
    }
    return status;
  };
  open('/reels');
  const card = within(await screen.findByRole('region', { name: 'Counter' }));
  const press = (name) => fireEvent.click(card.getByRole('button', { name }));
  press('Show it again');
  await waitFor(() => expect(card.queryByText('You closed it for today.')).toBeNull());
  press('Put it back at the top');
  press('Rose');
  const slider = card.getByRole('slider', { name: 'See-through' });
  fireEvent.change(slider, { target: { value: '30' } });
  fireEvent.pointerUp(slider);
  fireEvent.click(card.getByRole('switch'));
  await waitFor(() => expect(card.queryByRole('slider')).toBeNull());
  const changes = named('reels').filter(({ input }) => input.action === 'setCounter');
  expect(changes.map(({ input }) => input.options)).toEqual([
    { hiddenToday: false },
    { moved: false },
    { color: 'rose' },
    { solid: 70 },
    { shown: false },
  ]);
});

it('says when a new version is there, and shows it when asked', async () => {
  const changedAt = 1798800000;
  let status = 'latest';
  answers.screens = () => ({ status, changedAt });
  open('/profile');
  const card = within(await screen.findByRole('region', { name: 'Updates' }));
  expect(card.getByText('You have the newest version.')).toBeTruthy();
  const actions = () => named('screens').map(({ input }) => input.action);
  await waitFor(() => expect(actions()).toContain('started'));
  fireEvent.click(card.getByRole('button', { name: 'Look for updates' }));
  expect(actions()).toContain('check');

  status = 'ready';
  await event('screens', { status, changedAt });
  expect(screen.getByText('A new version is ready.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Show it' }));
  expect(actions().at(-1)).toBe('show');
  fireEvent.click(screen.getByRole('button', { name: 'Later' }));
  expect(screen.queryByText('A new version is ready.')).toBeNull();

  await event('screens', { status: 'needsApp', changedAt });
  expect(screen.getAllByText(/Please install it/)).toHaveLength(2);
});

it('tells the app when a page breaks, because its version may be new', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const all = answers.request;
  answers.request = (input) => (input.path === '/city' ? { districts: [null] } : all(input));
  open('/city');
  expect(await screen.findByText('This page could not be shown')).toBeTruthy();
  expect(named('screens').map(({ input }) => input.action)).toContain('broke');
});

it('sells more videos for coins, and tells the phone', async () => {
  let status = { ...noReels, agreed: true, running: true, blocking: true };
  const shop = {
    prices: [
      { upTo: 5, each: 10 },
      { upTo: null, each: 12 },
    ],
    packs: [{ reels: 5 }, { reels: 10 }],
    mostAtOnce: 9999,
  };
  const bodies = [];
  answers.reels = ({ action, options }) => {
    if (action === 'setBought') status = { ...status, bought: options.reels };
    return status;
  };
  const all = answers.request;
  answers.request = (input) => {
    if (input.path === '/reels?date=2027-01-04') return { bought: 0, coins: 9, ...shop };
    if (input.path !== '/reels/purchases') return all(input);
    bodies.push(input.body);
    return { bought: 7, coins: 1, ...shop };
  };
  open('/reels');
  expect(await screen.findByRole('button', { name: 'Get 5 more for 5 coins' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: '10' }));
  expect(screen.getByRole('button', { name: '2 coins missing' }).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('How many more'), { target: { value: '7' } });
  fireEvent.click(screen.getByRole('button', { name: 'Get 7 more for 8 coins' }));
  expect(await screen.findByText(/limit today: 27$/)).toBeTruthy();
  expect(bodies).toMatchObject([{ localDate: '2027-01-04', reels: 7 }]);
  expect(named('reels').at(-1).input.options).toEqual({ localDate: '2027-01-04', reels: 7 });
});

it('says when an easier limit starts', async () => {
  const later = { on: false, perDay: 20 };
  answers.reels = () => ({ ...noReels, agreed: true, running: true, blocking: true, later });
  open('/reels');
  expect(await screen.findByText(/Off from tomorrow on/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Keep it as it is' }));
  const choice = named('reels').find(({ input }) => input.action === 'setLimit').input.options;
  expect(choice).toEqual({ on: true, perDay: 20 });
});

it('offers reminders once, and lets each be changed', async () => {
  localStorage.clear();
  const kinds = { tasks: 0, morning: 480, evening: 1230, wake: 660, report: 1080 };
  const status = {
    allowed: true,
    exact: true,
    kinds: Object.fromEntries(
      Object.entries(kinds).map(([id, minutes]) => [id, { on: false, minutes }]),
    ),
  };
  answers.reminders = ({ action, options }) => {
    if (action === 'set') {
      const { kind, ...choice } = options;
      status.kinds = { ...status.kinds, [kind]: { ...status.kinds[kind], ...choice } };
    }
    return { ...status };
  };
  open();
  const card = within(await screen.findByRole('region', { name: 'Reminders' }));
  fireEvent.click(card.getByRole('button', { name: 'Turn on' }));
  await waitFor(() => expect(Object.values(status.kinds).every(({ on }) => on)).toBe(true));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Reminders' })).toBeNull());
  cleanup();

  open('/profile');
  await screen.findByText('How was your day');
  expect(shown('How was your day: time')).toMatch(/^8:30.pm$/i);
  setTime('How was your day: time', { hour: 9, minute: 15, half: 'PM' });
  await waitFor(() => expect(status.kinds.evening.minutes).toBe(1275));
  fireEvent.click(screen.getByRole('switch', { name: /Plan of the day/ }));
  await waitFor(() => expect(status.kinds.morning.on).toBe(false));
});

it('has the phone give the alert and save the file', async () => {
  answers.alert = () => ({ enabled: true, allowed: true, exact: false });
  const all = answers.request;
  answers.request = (input) =>
    input.path === '/me/export' ? { exportedAt: '2027-01-04T10:00:00Z' } : all(input);
  open('/profile');
  expect(await screen.findByText(/may come late/)).toBeTruthy();
  fireEvent.click(screen.getByRole('switch', { name: /Alert me/ }));
  await waitFor(() => expect(named('alert').at(-1).input.action).toBe('turnOff'));

  fireEvent.click(screen.getByRole('button', { name: 'Download my data' }));
  await waitFor(() => expect(named('saveFile')).toHaveLength(1));
  expect(named('saveFile')[0].input.name).toBe('lifeverse-2027-01-04.json');
});

it('asks the phone where it is, and says when the app is too old for that', async () => {
  open();
  fireEvent.click(await screen.findByRole('button', { name: 'Add your city' }));
  answers.location = () => {
    throw { code: 'NOT_FOUND', message: 'This app does not know "location".' };
  };
  const locate = screen.getByRole('button', { name: 'Use my location' });
  fireEvent.click(locate);
  expect((await screen.findByRole('alert')).textContent).toMatch(/newest LIFEVERSE app/);

  answers.location = () => ({ status: 'found', latitude: 18.5204, longitude: 73.8567 });
  fireEvent.click(locate);
  await waitFor(() => expect(named('updateProfile')).toHaveLength(1));
  const place = { name: 'your area', latitude: 18.5, longitude: 73.9, live: true };
  expect(named('updateProfile')[0].input).toEqual({ place });
  expect(named('location').map(({ input }) => input)).toEqual([{ ask: true }, { ask: true }]);
});
