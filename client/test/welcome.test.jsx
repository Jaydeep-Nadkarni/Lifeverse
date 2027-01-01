import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MenuScreen } from '../src/components/MenuScreen.jsx';
import { DateField } from '../src/fields/DateField.jsx';
import { Select } from '../src/fields/Select.jsx';
import { InviteScreen } from '../src/invites/InviteScreen.jsx';
import { DayHeader } from '../src/today/DayHeader.jsx';
import { Weather } from '../src/today/Weather.jsx';
import { WelcomeScreen } from '../src/welcome/WelcomeScreen.jsx';
import { choose, shown } from './fields.js';

vi.mock('../src/scenes/Scene3D.jsx', () => ({ Scene3D: () => null }));

let request;
beforeEach(() => {
  request = vi.fn();
});
afterEach(cleanup);
const press = (name) => fireEvent.click(screen.getByRole('button', { name }));

it('asks about the user first, then shows the note from the creator', async () => {
  const user = { birthDate: null, gender: null, weightUnit: 'kg', heightCm: null };
  const onSave = vi.fn().mockResolvedValue(undefined);
  request.mockResolvedValue({ current: null, today: '2027-01-04', days: [] });
  render(<WelcomeScreen user={user} request={request} onSave={onSave} onSkip={() => {}} />);

  press('Date of birth: not chosen');
  press('1999');
  press('March');
  press('Tuesday, 16 March 1999');
  expect(shown('Date of birth')).toBe('16-03-1999');
  choose('Gender', 'Female');
  fireEvent.change(screen.getByLabelText(/Weight/), { target: { value: '61.5' } });
  press('Continue');

  expect(await screen.findByText('Why I built this')).toBeTruthy();
  // The server refuses a shorter span than a week.
  expect(request.mock.calls[0][0]).toBe('/weight?days=30');
  expect(request).toHaveBeenLastCalledWith('/weight/2027-01-04', {
    method: 'PUT',
    body: { kg: 61.5 },
  });
  const details = { birthDate: '1999-03-16', gender: 'female', weightUnit: 'kg', heightCm: null };
  expect(onSave).toHaveBeenCalledWith(details);
  expect(screen.getByRole('link', { name: 'LinkedIn' }).href).toContain('/in/jaydeep-nadkarni');
  expect(screen.getByRole('link', { name: 'GitHub' })).toBeTruthy();
  press('Let’s start');
  await waitFor(() => expect(onSave).toHaveBeenLastCalledWith({ welcomed: true }));
});

function Chooser({ first = '', ...limits }) {
  const [value, setValue] = useState(first);
  return <DateField label="Day" value={value} onChange={setValue} {...limits} />;
}

it('has a calendar with its weeks from Monday, limits and arrow keys', () => {
  render(<Chooser first="2027-02-27" max="2027-03-02" />);
  press('Day: 27-02-2027');
  // 1 February 2027 is a Monday.
  expect(screen.getByRole('button', { name: /^Monday, 1 February/ }).style.gridColumnStart).toBe(
    '1',
  );
  const last = screen.getByRole('button', { name: /27 February/ });
  last.focus();
  fireEvent.keyDown(last, { key: 'ArrowRight' });
  fireEvent.keyDown(document.activeElement, { key: 'ArrowRight' });
  expect(document.activeElement.getAttribute('aria-label')).toBe('Monday, 1 March 2027');
  expect(screen.getByRole('button', { name: /, 3 March/ }).disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'Next month' }).disabled).toBe(true);
  fireEvent.click(document.activeElement);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(shown('Day')).toBe('01-03-2027');
  press('Day: 01-03-2027');
  press('Clear');
  expect(shown('Day')).toBe('dd-mm-yyyy');
});

it('has a dropdown for the keyboard, and a search in long lists', () => {
  const onChange = vi.fn();
  const options = ['Asia/Kolkata', 'Europe/Rome', 'America/New York'];
  for (let i = 0; i < 12; i += 1) options.push(`Zone ${i}`);
  const list = options.map((name) => ({ value: name, label: name }));
  const { rerender } = render(
    <Select label="Zone" options={list} value="Europe/Rome" onChange={onChange} />,
  );
  press('Zone: Europe/Rome');
  const search = screen.getByLabelText('Search');
  fireEvent.change(search, { target: { value: 'new_y' } });
  expect(screen.getAllByRole('option')).toHaveLength(1);
  fireEvent.keyDown(search, { key: 'Enter' });
  expect(onChange).toHaveBeenCalledWith('America/New York');

  rerender(
    <Select label="Zone" options={list.slice(0, 3)} value="Europe/Rome" onChange={onChange} />,
  );
  press('Zone: Europe/Rome');
  expect(document.activeElement.textContent).toBe('Europe/Rome');
  fireEvent.keyDown(document.activeElement, { key: 'End' });
  expect(document.activeElement.textContent).toBe('America/New York');
});

const summary = { scheduled: 2, completed: 1, partial: 0 };
it('greets by first name, writes the date out, and has a bar for tasks but not for wealth', async () => {
  const day = {
    localDate: '2027-01-04',
    today: '2027-01-04',
    pillars: ['health', 'wealth', 'career', 'wellness'].map((pillar) => ({
      pillar,
      summary,
      habits: [],
    })),
    tasks: { due: [{ id: 't' }], overdue: [], completed: 1 },
  };
  let weather = { place: null, now: null };
  const london = { name: 'London', latitude: 51.5, longitude: -0.1 };
  request.mockImplementation(async (path) =>
    path === '/weather' ? weather : [{ id: 1, region: 'England', ...london }],
  );
  const onSave = vi.fn(async () => {
    weather = { place: 'London', now: { kind: 'rain', celsius: 8, isDay: true } };
  });
  render(
    <MemoryRouter>
      <DayHeader
        name="Asha"
        day={day}
        request={request}
        onSave={onSave}
        withPicture={false}
        withTimer={false}
        onGoTo={() => {}}
        onPick={() => {}}
      />
    </MemoryRouter>,
  );
  expect(screen.getByText('Hello, Asha')).toBeTruthy();
  expect(screen.getByText('Monday, 4 January 2027')).toBeTruthy();
  expect(screen.getByText('Tasks')).toBeTruthy();
  expect(screen.queryByText('Wealth')).toBeNull();

  fireEvent.click(await screen.findByRole('button', { name: 'Add your city' }));
  fireEvent.change(screen.getByLabelText('City'), { target: { value: 'London' } });
  press('Search');
  fireEvent.click(await screen.findByRole('button', { name: /London/ }));
  expect(await screen.findByRole('button', { name: /^Rain, 8 °C in London/ })).toBeTruthy();
  expect(onSave).toHaveBeenCalledWith({ place: london });
});

it('takes the weather from where the user is, and follows along once that is allowed', async () => {
  const coords = { latitude: 18.5204, longitude: 73.8567 };
  const geolocation = { getCurrentPosition: vi.fn((found) => found({ coords })) };
  const permission = { state: 'prompt' };
  vi.stubGlobal('navigator', { geolocation, permissions: { query: async () => permission } });
  const place = { name: 'your area', latitude: 18.5, longitude: 73.9, live: true };
  const onSave = vi.fn().mockResolvedValue(undefined);
  request.mockResolvedValue({ place: null, now: null });
  render(<Weather request={request} saved={null} onSave={onSave} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Add your city' }));
  press('Use my location');
  await waitFor(() => expect(onSave).toHaveBeenCalledWith({ place }));
  cleanup();

  // Opening the page never makes the browser ask.
  const before = { ...place, latitude: 51.5 };
  render(<Weather request={request} saved={before} onSave={onSave} />);
  await screen.findByRole('button', { name: 'Add your city' });
  expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
  cleanup();
  permission.state = 'granted';
  render(<Weather request={request} saved={before} onSave={onSave} />);
  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
  vi.unstubAllGlobals();
});

it('has a menu page with every other page on it', () => {
  const onSignOut = vi.fn();
  render(
    <MemoryRouter>
      <MenuScreen user={{ displayName: 'Asha' }} wallet={{ level: 5 }} onSignOut={onSignOut} />
    </MemoryRouter>,
  );
  const links = within(screen.getByRole('navigation', { name: 'Menu' })).getAllByRole('link');
  expect(links.map((link) => link.getAttribute('href'))).toEqual(
    ['progress', 'report', 'gym', 'tasks', 'city', 'rewards', 'invite'].map((path) => `/${path}`),
  );
  expect(screen.getByRole('link', { name: /Level 5/ }).getAttribute('href')).toBe('/profile');
  press('Sign out');
  expect(onSignOut).toHaveBeenCalled();
});

it('shares the own code, and redeems that of a friend once', async () => {
  const invites = {
    code: 'ABCDEFGH',
    friends: 2,
    coins: 100,
    hasRedeemed: false,
    link: 'https://lifeverse.example',
  };
  request.mockResolvedValueOnce(invites);
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  render(<InviteScreen request={request} />);
  expect(await screen.findByText('2 friends joined with your code.')).toBeTruthy();
  press('Share invitation');
  expect(await screen.findByText('Invitation copied')).toBeTruthy();
  expect(writeText.mock.calls[0][0]).toMatch(/lifeverse\.example[^]*ABCD-EFGH[^]*100 coins/);

  request.mockRejectedValueOnce(new Error('No such code.'));
  fireEvent.change(screen.getByLabelText('Code'), { target: { value: 'wxyz-2345' } });
  press('Redeem');
  expect((await screen.findByRole('alert')).textContent).toBe('No such code.');
  request.mockResolvedValueOnce({}).mockResolvedValueOnce({ ...invites, hasRedeemed: true });
  press('Redeem');
  expect(await screen.findByText(/100 coins were added/)).toBeTruthy();
  expect(request).toHaveBeenCalledWith('/invites/redeem', {
    method: 'POST',
    body: { code: 'WXYZ-2345' },
  });
  vi.unstubAllGlobals();
});
