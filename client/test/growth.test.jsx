import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HeatMap } from '../src/progress/HeatMap.jsx';
import { WebGraph } from '../src/progress/WebGraph.jsx';
import { WeightChart } from '../src/progress/WeightChart.jsx';
import { buildHeat } from '../src/progress/heat.js';
import { Badges } from '../src/profile/Badges.jsx';
import { LookSettings } from '../src/profile/LookSettings.jsx';
import { ReportScreen } from '../src/report/ReportScreen.jsx';
import { WeightCard } from '../src/today/WeightCard.jsx';
import { MemoryRouter } from 'react-router';

afterEach(cleanup);

describe('heat map', () => {
  const days = [
    { localDate: '2026-12-29', points: 10 },
    { localDate: '2027-01-04', points: 40 },
  ];
  it('has a square for every day until today, brighter with more points', async () => {
    const weeks = buildHeat({ from: '2026-12-28', to: '2027-01-05', days });
    expect(weeks.map((week) => week.length)).toEqual([7, 2]);
    expect(weeks[0][0].level).toBe(0);
    expect(weeks[0][1].level).toBeGreaterThan(0);
    expect(buildHeat({ from: '2026-12-28', to: '2026-12-28', days: [] })[0][0].level).toBe(0);

    const data = { from: '2026-12-28', to: '2027-01-05', days, runs: { current: 1, longest: 1 } };
    render(<HeatMap request={async () => data} />);
    const card = await screen.findByRole('region', { name: 'Your year' });
    expect(card.textContent).toContain('50 points on 2 days in the last year');
    fireEvent.pointerEnter(card.querySelectorAll('svg rect')[1]);
    expect(screen.getByRole('status').textContent).toMatch(/^10 pointsTuesday.*29/);
    expect(screen.getByText('1 day in a row now, 1 day at best')).toBeTruthy();
    expect(screen.getByRole('rowheader', { name: 'January 2027', hidden: true })).toBeTruthy();
  });
});

it('compares now and before in the web, and leaves unknown scores out', () => {
  const area = (pillar, score, previousScore) => ({ pillar, score, previousScore });
  const progress = {
    pillars: [
      area('health', 80, 60),
      area('wealth', 50, 50),
      area('career', null, null),
      area('wellness', 70, 75),
    ],
    extras: [
      { id: 'focus', score: 40, previousScore: null },
      { id: 'tasks', score: null, previousScore: null },
    ],
  };
  const { container } = render(<WebGraph progress={progress} days={7} />);
  const list = within(screen.getByRole('list', { name: 'Scores' }));
  expect(list.getByText('up 20')).toBeTruthy();
  expect(list.getByText('down 5')).toBeTruthy();
  expect(list.getByText('same as before')).toBeTruthy();
  expect(list.getAllByText('not known yet')).toHaveLength(2);
  expect(container.querySelectorAll('svg[role="img"] circle')).toHaveLength(4);
});

describe('weight', () => {
  const days = [
    { localDate: '2027-01-02', kg: 80, measured: true },
    { localDate: '2027-01-03', kg: 80, measured: false },
    { localDate: '2027-01-04', kg: 79, measured: true },
  ];
  const data = { current: { kg: 79, localDate: '2027-01-04' }, days };
  it('is shown in the chosen unit, with what changed', async () => {
    render(<WeightChart request={async () => data} unit="lb" />);
    expect(await screen.findByText(/^2\.2 lb less than on/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Weight: 174.2 lb' })).toBeTruthy();
  });
  it('stays the same until it is entered again', async () => {
    const request = vi.fn(async () => data);
    render(
      <MemoryRouter>
        <WeightCard request={request} localDate="2027-01-03" unit="kg" />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/Same as the last time you entered it/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Weight in kg'), { target: { value: '78.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith('/weight/2027-01-03', {
        method: 'PUT',
        body: { kg: 78.5 },
      }),
    );
  });
});

it('asks for the week, then shows the report and the earlier ones', async () => {
  const report = {
    id: 'r1',
    from: '2026-12-22',
    to: '2026-12-28',
    answers: [{ id: 'energy', question: 'How much energy?', answer: '4' }],
    facts: {
      overall: { now: 70, before: 60 },
      areas: [{ pillar: 'health', now: 80, before: null }],
      points: { now: 90, before: 90 },
      goalsDone: { now: 9, before: 5 },
      tasksDone: { now: 2, before: 0 },
      focusMinutes: { now: 75, before: 0 },
      wakeMinutes: { now: 640, before: 660 },
      weightKg: { now: null, before: null },
    },
    text: 'You went **up**.',
    writtenBy: 'coach',
  };
  let data = {
    from: '2026-12-29',
    to: '2027-01-04',
    coachWrites: true,
    questions: [
      { id: 'energy', question: 'How much energy?', options: ['1', '2', '3', '4', '5'] },
      { id: 'proud', question: 'What are you proud of?' },
    ],
    reports: [report],
  };
  const request = vi.fn(async (path, options) => {
    if (!options) return data;
    data = { ...data, reports: [{ ...report, id: 'r2', to: data.to }, report] };
    return data.reports[0];
  });
  render(<ReportScreen request={request} unit="kg" />);
  const make = await screen.findByRole('button', { name: 'Make my report' });
  expect(make.disabled).toBe(true);
  expect(screen.getByText('up').tagName).toBe('STRONG');
  expect(screen.queryByText('Weight')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '3' }));
  fireEvent.change(screen.getByLabelText('What are you proud of?'), { target: { value: ' ' } });
  fireEvent.click(make);
  expect(await screen.findByRole('button', { name: 'Answer again' })).toBeTruthy();
  expect(request).toHaveBeenCalledWith('/reports', {
    method: 'POST',
    body: { answers: { energy: '3' } },
  });
  expect(screen.getByRole('region', { name: 'Earlier reports' })).toBeTruthy();
});

it('shows the badges that are earned and the ones that are closest', async () => {
  const badge = (code, progress, earnedAt = null) => ({
    code,
    title: code,
    description: `About ${code}`,
    goal: 10,
    progress,
    earnedAt,
  });
  const achievements = [
    badge('regular', 2),
    badge('tidy', 10, '2027-01-02T08:00:00Z'),
    badge('solver', 9),
    badge('strong', 0),
    badge('summit', 1),
  ];
  render(
    <MemoryRouter>
      <Badges request={async () => ({ achievements, newlyEarned: [] })} />
    </MemoryRouter>,
  );
  const names = (label) =>
    within(screen.getByRole('list', { name: label }))
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'));
  expect(await screen.findByRole('link', { name: '1 of 5, see all' })).toBeTruthy();
  expect(names('Earned')).toEqual(['tidy']);
  expect(names('Coming up')).toEqual(['solver', 'regular', 'summit']);
  fireEvent.click(screen.getByRole('button', { name: 'solver' }));
  expect(screen.getByRole('status').textContent).toContain('9 of 10 so far.');
});

it('saves each choice of how LIFEVERSE looks', async () => {
  const user = { avatar: 'planet', accent: 'gold', weightUnit: 'kg', hiddenCards: ['mood'] };
  const onSave = vi.fn(async () => {});
  render(<LookSettings user={user} onSave={onSave} />);
  const click = async (element) => {
    await waitFor(() => expect(element.disabled).toBe(false));
    fireEvent.click(element);
  };
  await click(screen.getByRole('button', { name: 'Mint' }));
  await click(screen.getByRole('button', { name: 'rocket' }));
  await click(screen.getByRole('button', { name: 'Pounds' }));
  await click(screen.getByRole('switch', { name: 'Mood' }));
  await click(screen.getByRole('switch', { name: 'Tasks' }));
  expect(onSave.mock.calls.map(([changes]) => changes)).toEqual([
    { accent: 'mint' },
    { avatar: 'rocket' },
    { weightUnit: 'lb' },
    { hiddenCards: [] },
    { hiddenCards: ['mood', 'tasks'] },
  ]);
});
