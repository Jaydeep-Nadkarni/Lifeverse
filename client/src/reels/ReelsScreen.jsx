import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Hint, PageHeader } from '../components/ui.jsx';
import { formatDate } from '../lib/dates.js';
import { plural } from '../lib/options.js';
import { callApp, onApp } from '../phone/bridge.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { ReelsShape } from '../skeletons/pages.jsx';
import { CounterControl } from './CounterControl.jsx';
import { LimitControl } from './LimitControl.jsx';
import { Planet } from './Planet.jsx';
import { addUp, APPS, describe, formatTime, lastDays } from './reels.js';
import { Introduction, LastStep } from './Setup.jsx';
import { Shop } from './Shop.jsx';

function Today({ days, today, allowed, mood }) {
  const { reels, ms } = addUp(days, today);
  return (
    <Card aria-label="Today" className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <Planet mood={mood} className="w-20 shrink-0" />
        <div>
          <h2 className="font-extrabold text-muted">Today, about</h2>
          <p className="font-display text-4xl leading-tight font-extrabold tabular-nums">
            {plural(reels, 'video')}
          </p>
          <p className="font-bold">
            {formatTime(ms)}
            {allowed !== null && ` · limit today: ${allowed}`}
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        {APPS.map(({ id, name }) => (
          <div key={id} className="flex flex-col rounded-2xl bg-raised px-3 py-3">
            <dt className="text-xs font-bold text-muted">{name}</dt>
            <dd className="mt-auto font-extrabold">{describe(days[today]?.[id])}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function Week({ days, today, onDelete }) {
  const [deleting, setDeleting] = useState(false);
  return (
    <Card aria-label="Last 7 days" className="flex flex-col gap-3">
      <h2 className="text-xl font-extrabold">Last 7 days</h2>
      <ul className="divide-y divide-line/60">
        {lastDays(days, today).map(({ localDate, total }) => (
          <li key={localDate} className="flex justify-between gap-3 py-2.5 font-bold">
            {localDate === today ? 'Today' : formatDate(localDate)}
            <span className="text-right text-muted">{total ? describe(total) : 'Not counted'}</span>
          </li>
        ))}
      </ul>
      {deleting ? (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-alert/50 p-4">
          <p className="font-bold">The totals of all days are deleted from this phone for good.</p>
          <div className="flex gap-2">
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                setDeleting(false);
                onDelete();
              }}
            >
              Delete
            </Button>
            <Button variant="quiet" size="sm" onClick={() => setDeleting(false)}>
              Keep
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant="quiet"
          size="sm"
          className="self-start"
          disabled={Object.keys(days).length === 0}
          onClick={() => setDeleting(true)}
        >
          Delete history…
        </Button>
      )}
    </Card>
  );
}

// Only in the Android app. What is counted stays on the phone.
export function ReelsScreen({ request }) {
  const [status, setStatus] = useState(undefined); // null: this phone cannot do it

  // Every action answers with how things stand afterwards.
  const act = useCallback(
    (action, options) =>
      callApp('reels', { action, options })
        .then((next) => setStatus(next && { ...next, days: JSON.parse(next.days) }))
        .catch(() => setStatus(null)),
    [],
  );
  useEffect(() => {
    act('status');
    // The user comes back from the phone's settings, or from watching.
    return onApp('fresh', () => act('status'));
  }, [act]);

  if (status === undefined) {
    return (
      <Skeleton label="Loading Reels and Shorts…">
        <ReelsShape />
      </Skeleton>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Reels and Shorts" />
      {status ? (
        <Content status={status} act={act} request={request} />
      ) : (
        <Card className="font-bold">This phone cannot count Reels and Shorts.</Card>
      )}
    </div>
  );
}

function Content({ status, act, request }) {
  const { agreed, running, mayBeRestricted, blocking, perDay, later, bought, today, days } = status;
  const { counter, mood } = status;
  const isOn = agreed && running;
  const hasHistory = Object.keys(days).length > 0;
  return (
    <>
      {!agreed && <Introduction onAgree={() => act('agree')} />}
      {agreed && !running && <LastStep mayBeRestricted={mayBeRestricted} act={act} />}
      {isOn && (
        <>
          <Today
            days={days}
            today={today}
            allowed={blocking ? perDay + bought : null}
            mood={mood}
          />
          <LimitControl
            on={blocking}
            perDay={perDay}
            later={later}
            onChange={(choice) => act('setLimit', choice)}
          />
          {blocking && (
            <Shop
              request={request}
              today={today}
              bought={bought}
              onBought={(reels) => act('setBought', { localDate: today, reels })}
            />
          )}
          <CounterControl
            counter={counter}
            watched={addUp(days, today).reels}
            mood={mood}
            onChange={(changes) => act('setCounter', changes)}
          />
        </>
      )}
      {(isOn || hasHistory) && (
        <Week days={days} today={today} onDelete={() => act('deleteHistory')} />
      )}
      {isOn && (
        <>
          <Hint>
            These numbers are an estimate. They count each video the screen stops at. After an
            update of Instagram or YouTube, counting and closing may stop working for a while.
          </Hint>
          <Button variant="secondary" className="self-start" onClick={() => act('turnOff')}>
            Turn off
          </Button>
        </>
      )}
    </>
  );
}
