import { Coins } from 'lucide-react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { useResource } from '../lib/use-resource.js';
import { History } from './History.jsx';

export function RewardsScreen({ request }) {
  const { state, retry } = useResource(request, '/rewards');

  if (state.status === 'loading') return <p role="status">Loading rewards…</p>;
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;

  const { coins, xp, level, levelStartsAt, nextLevelAt } = state.data;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Rewards</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        <section aria-label="Coins" className="rounded-lg border border-slate-200 p-4">
          <h2 className="text-sm font-medium text-slate-600">Coins</h2>
          <p className="flex items-center gap-2 text-3xl font-semibold">
            <Coins aria-hidden="true" className="size-6 text-amber-600" />
            {coins}
          </p>
        </section>
        <section aria-label="Level" className="rounded-lg border border-slate-200 p-4">
          <h2 className="text-sm font-medium text-slate-600">Level</h2>
          <p className="text-3xl font-semibold">{level}</p>
          <progress
            aria-label={`Progress to level ${level + 1}`}
            value={xp - levelStartsAt}
            max={nextLevelAt - levelStartsAt}
            className="mt-2 h-2 w-full accent-emerald-700"
          />
          <p className="text-sm text-slate-600">
            {xp} XP · {nextLevelAt - xp} more to level {level + 1}
          </p>
        </section>
      </div>
      <section aria-label="History">
        <h2 className="border-b border-slate-200 pb-1 font-semibold">History</h2>
        <History request={request} />
      </section>
    </div>
  );
}
