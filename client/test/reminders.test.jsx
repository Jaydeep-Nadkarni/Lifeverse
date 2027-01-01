import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Reminders } from '../src/reminders/Reminders.jsx';
import { useReminders } from '../src/reminders/use-reminders.js';

const task = { id: 't1', title: 'Call home', dueTime: '18:00', inMs: 60_000 };
let send;

function Page() {
  const reminders = useReminders(send);
  const change = () => reminders.request('/tasks/t1', { method: 'PATCH', body: {} });
  return (
    <>
      <button onClick={change}>Change</button>
      <Reminders due={reminders.due} onDismiss={reminders.dismiss} />
    </>
  );
}
const pass = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  send = vi.fn(async () => [task]);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('reminds at the right moment and can be dismissed', async () => {
  const show = vi.fn();
  vi.stubGlobal('Notification', Object.assign(show, { permission: 'granted' }));
  render(<Page />);
  await pass(0);
  await pass(59_000);
  expect(screen.queryByText('Call home')).toBeNull();
  await pass(1_500);
  expect(screen.getByText('Call home')).toBeTruthy();
  expect(show).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss the reminder for Call home' }));
  expect(screen.queryByText('Call home')).toBeNull();
});

it('forgets a task that was changed or completed', async () => {
  render(<Page />);
  await pass(1_000);
  send.mockResolvedValue([]);
  fireEvent.click(screen.getByRole('button', { name: 'Change' }));
  await pass(0);
  await pass(120_000);
  expect(screen.queryByText('Call home')).toBeNull();
});
