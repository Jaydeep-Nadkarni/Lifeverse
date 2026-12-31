import { useCallback, useState } from 'react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { pillarName } from '../lib/options.js';
import { useResource } from '../lib/use-resource.js';
import { ActiveSession } from './ActiveSession.jsx';
import { StartForm } from './StartForm.jsx';

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function describeResult({ minutes, coins, xp }) {
  const time = `${plural(minutes, 'minute')} of focus done.`;
  return coins > 0 ? `${time} You earned ${plural(coins, 'coin')} and ${xp} XP.` : time;
}

export function FocusScreen({ request }) {
  const { state, reload, retry } = useResource(request, '/focus');
  // The session that ended while this page was open, so its result can be shown.
  const [finishedId, setFinishedId] = useState(null);

  const showResult = useCallback(
    (id) => {
      setFinishedId(id);
      reload();
    },
    [reload],
  );

  if (state.status === 'loading') return <p role="status">Loading focus…</p>;
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;

  const { active, minutesToday, rewardLimitMinutes, recent } = state.data;
  const finished = recent.find((session) => session.id === finishedId);

  async function start(input) {
    await request('/focus/sessions', { method: 'POST', body: input });
    setFinishedId(null);
    reload();
  }

  async function stop(id) {
    await request(`/focus/sessions/${id}/finish`, { method: 'POST' });
    showResult(id);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Focus</h1>
        <p className="text-sm text-slate-600">{plural(minutesToday, 'minute')} today</p>
      </div>
      {finished && !active && (
        <p role="status" className="rounded-md bg-emerald-50 px-4 py-3 text-emerald-900">
          {describeResult(finished)}
        </p>
      )}
      {minutesToday >= rewardLimitMinutes && (
        <p className="text-sm text-slate-600">
          You have reached today’s limit for coins and XP. Time to rest. More focus is still counted.
        </p>
      )}
      {active ? (
        <ActiveSession
          key={`${active.id}-${active.remainingMs}`}
          session={active}
          onStop={stop}
          onFinished={showResult}
        />
      ) : (
        <StartForm onStart={start} />
      )}
      <section aria-label="Recent sessions">
        <h2 className="border-b border-slate-200 pb-1 font-semibold">Recent sessions</h2>
        {recent.length === 0 ? (
          <p className="py-2 text-sm text-slate-600">No sessions yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recent.map((session) => (
              <li key={session.id} className="flex justify-between gap-4 py-2 text-sm">
                <span>
                  {pillarName(session.pillar)} · {session.minutes} min
                </span>
                <span className="text-slate-600">
                  {plural(session.coins, 'coin')} · {session.xp} XP
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
