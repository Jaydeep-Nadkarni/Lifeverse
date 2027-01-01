import { Coins, Orbit } from 'lucide-react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Card, Hint, PageHeader } from '../components/ui.jsx';
import { useResource } from '../lib/use-resource.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { RewardsShape } from '../skeletons/pages.jsx';
import { Achievements, useAchievements } from './Achievements.jsx';
import { History } from './History.jsx';

const loading = (
  <Skeleton label="Loading rewards…">
    <RewardsShape />
  </Skeleton>
);

export function RewardsScreen({ request }) {
  // Looking at the achievements pays out new ones, so the coins are read after them.
  const achievements = useAchievements(request);
  const settled = achievements.state.status !== 'loading';
  return settled ? <Rewards request={request} achievements={achievements} /> : loading;
}

function Rewards({ request, achievements }) {
  const { state, retry } = useResource(request, '/rewards');

  if (state.status === 'loading') return loading;
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;

  const { coins, xp, level, levelStartsAt, nextLevelAt } = state.data;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Rewards" />
      <div className="grid gap-5 sm:grid-cols-2">
        <Card aria-label="Coins">
          <h2 className="font-extrabold text-muted">Coins</h2>
          <p className="flex items-center gap-3 font-display text-5xl font-extrabold">
            <Coins aria-hidden="true" className="size-9 text-star" />
            {coins}
          </p>
        </Card>
        <Card aria-label="Level">
          <h2 className="font-extrabold text-muted">Level</h2>
          <p className="flex items-center gap-3 font-display text-5xl font-extrabold">
            <Orbit aria-hidden="true" className="size-9 text-star" />
            {level}
          </p>
          <progress
            aria-label={`Progress to level ${level + 1}`}
            value={xp - levelStartsAt}
            max={nextLevelAt - levelStartsAt}
            className="mt-3 h-3 w-full"
          />
          <Hint>
            {xp} XP · {nextLevelAt - xp} more to level {level + 1}
          </Hint>
        </Card>
      </div>
      <Achievements resource={achievements} />
      <Card aria-label="History">
        <h2 className="text-lg font-extrabold">History</h2>
        <History request={request} />
      </Card>
    </div>
  );
}
