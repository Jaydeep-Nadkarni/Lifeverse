import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ProgressScreen } from '../src/progress/ProgressScreen.jsx';

afterEach(cleanup);

it('shows scores and goals, and leaves unknown scores unknown', async () => {
  const counts = { completed: 5, partial: 1, skipped: 1, scheduled: 7 };
  const none = { completed: 1, partial: 0, skipped: 0, scheduled: 7 };
  const reading = {
    ...counts,
    id: 'g1',
    title: 'Read a book',
    kind: 'count',
    unit: 'pages',
    first: 5,
    last: 11,
    days: [
      { localDate: '2027-01-03', status: 'completed', value: 11 },
      { localDate: '2027-01-04', status: null, value: null },
    ],
  };
  const request = vi.fn(async () => ({
    minRecorded: 3,
    pillars: [
      { pillar: 'health', ...counts, score: 72, previousScore: 60, goals: [reading] },
      { pillar: 'wealth', ...none, score: null, previousScore: null, goals: [] },
    ],
  }));
  render(<ProgressScreen request={request} />);
  const health = within(await screen.findByRole('region', { name: 'Health score' }));
  expect(health.getByText('72')).toBeTruthy();
  expect(health.getByText('Up 12 from before')).toBeTruthy();
  expect(health.getByRole('img', { name: 'Read a book: 5 of 7 days done, 1 partly' })).toBeTruthy();
  expect(health.getByText('From about 5 to 11 pages a day')).toBeTruthy();
  const wealth = within(screen.getByRole('region', { name: 'Wealth score' }));
  expect(wealth.getByText('–')).toBeTruthy();
  expect(wealth.getByText('Not known yet: 1 of 3 records needed')).toBeTruthy();
});
