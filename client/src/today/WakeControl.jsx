import { Smartphone, Sunrise } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Button, ErrorText, FIELD } from '../components/ui.jsx';
import { formatClock, formatMinutes, fromTimeText, minutesNow } from '../lib/time.js';
import { useAction } from '../lib/use-action.js';
import { callApp, inApp, onApp } from '../phone/bridge.js';

const ASK_COACH = 'Look at when I got up lately and adjust my wake-up time if it helps.';

// What the phone noticed: { allowed, minutes }, or null when it cannot do this.
function usePhoneWake(active) {
  const [found, setFound] = useState(null);
  const ask = (action) =>
    callApp('wake', { action })
      .then(setFound)
      .catch(() => {});
  useEffect(() => {
    if (!active) return undefined;
    ask('status');
    return onApp('fresh', () => ask('status'));
  }, [active]);
  return { found, allow: () => ask('allow') };
}

function compare(value, target) {
  const difference = Math.abs(value - target);
  if (difference === 0) return 'Right on time.';
  return value < target
    ? `${formatMinutes(difference)} earlier than planned. Well done.`
    : `${formatMinutes(difference)} after the plan. The time moves back a little, so it stays within reach.`;
}

export function WakeControl({ goal, isToday, timezone, actions }) {
  const { busy, error, run } = useAction();
  const [text, setText] = useState('');
  const { record, target } = goal;
  const { found, allow } = usePhoneWake(inApp() && isToday && !record);
  const save = (value) => run(() => actions.save(goal.id, { value }));

  if (record) {
    return (
      <div className="flex flex-col gap-1">
        <p className="font-extrabold">Up at {formatClock(record.value)}</p>
        <p className="text-sm font-semibold text-muted">{compare(record.value, target.value)}</p>
        <p className="flex gap-4 text-sm font-extrabold text-muted">
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => actions.clear(goal.id))}
            className="min-h-9 underline hover:text-paper"
          >
            Clear
          </button>
          <Link
            to="/coach"
            state={{ ask: ASK_COACH }}
            className="flex min-h-9 items-center underline hover:text-paper"
          >
            Let the AI adjust it
          </Link>
        </p>
        <ErrorText>{error}</ErrorText>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {isToday && (
        <Button icon={Sunrise} disabled={busy} onClick={() => save(minutesNow(timezone))}>
          I’m awake
        </Button>
      )}
      {found?.allowed && found.minutes !== null && (
        <Button variant="secondary" disabled={busy} onClick={() => save(found.minutes)}>
          I got up at {formatClock(found.minutes)}, as my phone noticed
        </Button>
      )}
      {found && !found.allowed && (
        <button
          type="button"
          onClick={allow}
          className="flex min-h-9 items-center gap-2 text-left text-sm font-bold text-muted underline hover:text-paper"
        >
          <Smartphone aria-hidden="true" className="size-4 shrink-0" />
          Let the phone notice it, from when it is first used. Needs “Usage access”.
        </button>
      )}
      <details open={!isToday}>
        <summary className="text-sm font-bold text-muted">I got up at another time</summary>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save(fromTimeText(text));
          }}
          className="mt-2 flex gap-2"
        >
          <input
            type="time"
            required
            min="03:00"
            aria-label="When I got up"
            value={text}
            onChange={(event) => setText(event.target.value)}
            className={FIELD}
          />
          <Button type="submit" variant="secondary" disabled={busy || !text}>
            Save
          </Button>
        </form>
      </details>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
