import { useCallback, useState } from 'react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Loading, PageHeader } from '../components/ui.jsx';
import { plural } from '../lib/options.js';
import { useResource } from '../lib/use-resource.js';
import { notify } from '../reminders/notify.js';
import { ActiveSession } from './ActiveSession.jsx';
import { FocusHistory } from './FocusHistory.jsx';
import { StartForm } from './StartForm.jsx';
import { TimerScene } from './TimerScene.jsx';

function describeResult({ minutes, coins, xp }) {
  const time = `${plural(minutes, 'minute')} done.`;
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
  const timeIsUp = useCallback(
    (id) => {
      if (document.hidden) notify('Time is up', 'Well done. Take a break.');
      showResult(id);
    },
    [showResult],
  );

  if (state.status === 'loading') return <Loading>Loading the timer…</Loading>;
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
    <div className="flex flex-col gap-5">
      <PageHeader title="Timer">
        <p className="font-bold text-muted">{plural(minutesToday, 'minute')} today</p>
      </PageHeader>
      {finished && !active && (
        <p role="status" className="animate-pop rounded-2xl bg-raised px-5 py-3 font-extrabold">
          {describeResult(finished)}
        </p>
      )}
      {minutesToday >= rewardLimitMinutes && (
        <p className="rounded-2xl bg-note px-5 py-3 font-bold">
          You have reached today’s limit for coins and XP. Time to rest. More time is still
          counted.
        </p>
      )}
      {active ? (
        <ActiveSession
          key={`${active.id}-${active.remainingMs}`}
          session={active}
          onStop={stop}
          onFinished={timeIsUp}
        />
      ) : (
        <div className="flex flex-col items-center">
          <TimerScene progress={0} />
          <StartForm onStart={start} />
        </div>
      )}
      {/* Read again after every session. */}
      <FocusHistory key={recent[0]?.id} request={request} />
    </div>
  );
}
