import { Coffee } from 'lucide-react';
import { useCallback, useState } from 'react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Button, PageHeader } from '../components/ui.jsx';
import { plural } from '../lib/options.js';
import { formatMinutes } from '../lib/time.js';
import { useResource } from '../lib/use-resource.js';
import { notify } from '../reminders/notify.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { TimerShape } from '../skeletons/pages.jsx';
import { ActiveSession } from './ActiveSession.jsx';
import { BreakTimer } from './BreakTimer.jsx';
import { FocusCity } from './FocusCity.jsx';
import { FocusFrame } from './FocusFrame.jsx';
import { FocusHistory } from './FocusHistory.jsx';
import { FocusStats } from './FocusStats.jsx';
import { StartForm } from './StartForm.jsx';

const MAX_LABELS = 4;

function describeResult({ minutes, coins, xp }) {
  const time = `${plural(minutes, 'minute')} done.${minutes > 0 ? ' Your city has a new building.' : ''}`;
  const earned = [coins > 0 && plural(coins, 'coin'), xp > 0 && `${xp} XP`].filter(Boolean);
  return earned.length > 0 ? `${time} You earned ${earned.join(' and ')}.` : time;
}

export function FocusScreen({ request }) {
  const { state, reload, retry } = useResource(request, '/focus');
  // The session that ended while this page was open, so its result can be shown.
  const [finishedId, setFinishedId] = useState(null);

  const [breakMinutes, setBreakMinutes] = useState(null);

  const showResult = useCallback(
    (id) => {
      setFinishedId(id);
      reload();
    },
    [reload],
  );
  const endBreak = useCallback((timeIsUp) => {
    setBreakMinutes(null);
    setFinishedId(null);
    if (timeIsUp && document.hidden) notify('Your break is over', 'Ready when you are.');
  }, []);
  const timeIsUp = useCallback(
    (id) => {
      if (document.hidden) notify('Time is up', 'Well done. Take a break.');
      showResult(id);
    },
    [showResult],
  );

  if (state.status === 'loading') {
    return (
      <Skeleton label="Loading the timer…">
        <TimerShape />
      </Skeleton>
    );
  }
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;

  const { active, minutesToday, rewardLimitMinutes, recent, buildings } = state.data;
  const finished = recent.find((session) => session.id === finishedId);

  const labels = [...new Set(recent.flatMap(({ label }) => label ?? []))].slice(0, MAX_LABELS);
  const restMinutes = finished?.minutes >= 50 ? 10 : 5;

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
        <p className="font-bold text-muted">{formatMinutes(minutesToday)} today</p>
      </PageHeader>
      {finished && !active && !breakMinutes && (
        <div className="flex animate-pop flex-wrap items-center justify-between gap-3 rounded-2xl bg-raised px-5 py-3">
          <p role="status" className="font-extrabold">
            {describeResult(finished)}
          </p>
          <Button size="sm" icon={Coffee} onClick={() => setBreakMinutes(restMinutes)}>
            Take a {restMinutes} minute break
          </Button>
        </div>
      )}
      {minutesToday >= rewardLimitMinutes && (
        <p className="rounded-2xl bg-note px-5 py-3 font-bold">
          You have reached today’s limit for coins and XP. Time to rest. More time is still counted.
        </p>
      )}
      <FocusFrame>
        {active ? (
          <ActiveSession
            key={`${active.id}-${active.remainingMs}`}
            session={active}
            plot={buildings}
            onStop={stop}
            onFinished={timeIsUp}
          />
        ) : breakMinutes ? (
          <BreakTimer minutes={breakMinutes} onDone={endBreak} />
        ) : (
          <StartForm plot={buildings} labels={labels} onStart={start} />
        )}
      </FocusFrame>
      {/* Read again after every session. */}
      <FocusCity key={`city-${recent[0]?.id}`} request={request} />
      <div key={recent[0]?.id} className="grid items-start gap-5 lg:grid-cols-2">
        <FocusStats request={request} />
        <FocusHistory request={request} />
      </div>
    </div>
  );
}
