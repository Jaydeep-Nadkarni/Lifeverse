import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TodayScreen } from '../src/today/TodayScreen.jsx';

const walk = { id: 'h1', title: 'Walk', target: { value: 30, unit: 'minutes' }, record: null };
const none = { scheduled: 0, completed: 0, partial: 0, skipped: 0, notRecorded: 0 };

function day({ localDate = '2027-01-04', record = null, tasks } = {}) {
  return {
    localDate,
    today: '2027-01-04',
    pillars: [
      { pillar: 'health', habits: [{ ...walk, record }], summary: { ...none, scheduled: 1 } },
      { pillar: 'wealth', habits: [], summary: none },
      { pillar: 'career', habits: [], summary: none },
      { pillar: 'wellness', habits: [], summary: none },
    ],
    tasks: { due: [], overdue: [], completed: 0, ...tasks },
  };
}
let request;

beforeEach(() => {
  request = vi.fn();
});
afterEach(cleanup);

async function open(first = day()) {
  request.mockResolvedValueOnce(first);
  render(
    <MemoryRouter>
      <TodayScreen request={request} />
    </MemoryRouter>,
  );
  await screen.findByText('Walk');
}
const choice = (name) => within(screen.getByRole('group', { name: 'Walk' })).getByRole('button', { name });
const pressed = (name) => choice(name).getAttribute('aria-pressed');

describe('TodayScreen', () => {
  it('shows all pillars and an unrecorded habit with nothing selected', async () => {
    await open();
    for (const name of ['Health', 'Wealth', 'Career', 'Wellness']) {
      expect(screen.getByRole('region', { name })).toBeTruthy();
    }
    expect(['Done', 'Partly', 'Skipped'].map(pressed)).toEqual(['false', 'false', 'false']);
  });

  it('records a habit, then clears it when pressed again', async () => {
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
    expect(request).toHaveBeenLastCalledWith('/dashboard?date=2027-01-03');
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
});
