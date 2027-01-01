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
  const journal = {
    from: '2026-12-29',
    to: '2027-01-04',
    entries: [{ localDate: '2027-01-03', mood: 4, note: 'Long walk' }],
  };
  const progress = {
    minRecorded: 3,
    pillars: [
      { pillar: 'health', ...counts, score: 72, previousScore: 60, goals: [reading] },
      { pillar: 'wealth', ...none, score: null, previousScore: null, goals: [] },
    ],
  };
  const answers = {
    '/journal': journal,
    '/progress/year': { from: '2027-01-04', to: '2027-01-04', days: [], runs: { current: 0, longest: 0 } },
    '/weight': { current: null, days: [] },
  };
  const request = vi.fn(async (path) => answers[path.split('?')[0]] ?? progress);
  render(<ProgressScreen request={request} />);
  const health = within(await screen.findByRole('region', { name: 'Health score' }));
  expect(health.getByText('72')).toBeTruthy();
  expect(health.getByText('Up 12 from before')).toBeTruthy();
  expect(health.getByRole('img', { name: 'Read a book: 5 of 7 days done, 1 partly' })).toBeTruthy();
  expect(health.getByText('From about 5 to 11 pages a day')).toBeTruthy();
  const wealth = within(screen.getByRole('region', { name: 'Wealth score' }));
  expect(wealth.getByText('–')).toBeTruthy();
  expect(wealth.getByText('Not known yet: 1 of 3 records needed')).toBeTruthy();
  const mood = within(await screen.findByRole('region', { name: 'Mood' }));
  expect(mood.getByText('1 of 7 days noted. It does not change any score.')).toBeTruthy();
  expect(mood.getByText(/^\d{2}-\d{2}-\d{4}: Good$/)).toBeTruthy();
  expect(mood.getByText('Long walk')).toBeTruthy();
});
