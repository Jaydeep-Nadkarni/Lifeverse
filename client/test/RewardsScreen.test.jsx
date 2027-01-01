import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RewardsScreen } from '../src/rewards/RewardsScreen.jsx';

const rewards = { coins: 12, xp: 150, level: 2, levelStartsAt: 100, nextLevelAt: 300 };
const entry = { id: 'e1', title: 'Walk', coins: 2, xp: 10, createdAt: '2027-01-04T06:00:00.000Z' };

const tree = {
  code: 'first-tree',
  title: 'First tree',
  description: 'Finish a full focus session',
  goal: 1,
  coins: 5,
};
const achievements = {
  newlyEarned: ['first-tree'],
  achievements: [
    { ...tree, progress: 1, earnedAt: '2027-01-04T06:00:00.000Z' },
    { ...tree, code: 'grove', title: 'Little grove', goal: 10, progress: 3, earnedAt: null },
  ],
};

function open(pages) {
  const answers = { '/rewards': rewards, '/achievements': achievements, ...pages };
  const request = vi.fn(async (path) => answers[path]);
  render(<RewardsScreen request={request} />);
  return request;
}
afterEach(cleanup);

describe('RewardsScreen', () => {
  it('shows coins and progress inside the current level', async () => {
    open({ '/rewards/history': { entries: [], nextCursor: null } });
    expect(await screen.findByText('12')).toBeTruthy();
    const progress = screen.getByRole('progressbar', { name: 'Progress to level 3' });
    expect([progress.value, progress.max]).toEqual([50, 200]);
    expect(screen.getByText('150 XP · 150 more to level 3')).toBeTruthy();
    expect(await screen.findByText(/Nothing yet/)).toBeTruthy();
  });

  it('shows achievements, and reads the coins only after new ones were paid', async () => {
    const request = open({ '/rewards/history': { entries: [], nextCursor: null } });
    expect(await screen.findByText('New')).toBeTruthy();
    expect(screen.getByText('3 of 10')).toBeTruthy();
    expect(request.mock.calls.map(([path]) => path).slice(0, 2)).toEqual([
      '/achievements',
      '/rewards',
    ]);
  });

  it('lists history, marks rewards taken back, and loads more', async () => {
    open({
      '/rewards/history': { entries: [{ ...entry, coins: -2, xp: -10 }], nextCursor: 7 },
      '/rewards/history?cursor=7': { entries: [{ ...entry, id: 'e0' }], nextCursor: null },
    });
    expect(await screen.findByText('(changed)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('+10 XP')).toBeTruthy();
    expect(screen.getByText('-10 XP')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });
});
