import { Square } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, ErrorText, Hint } from '../components/ui.jsx';
import { formatCountdown } from '../lib/time.js';
import { useAction } from '../lib/use-action.js';
import { TimerPanel } from './TimerPanel.jsx';

// `onFinished` must be stable, because it is called once when the time reaches zero.
export function ActiveSession({ session, plot, onStop, onFinished }) {
  const { id, remainingMs, plannedMinutes, label } = session;
  // Counts from the server's remaining time, so a wrong clock on this device does not matter.
  const [endsAt] = useState(() => Date.now() + remainingMs);
  const [left, setLeft] = useState(remainingMs);
  const { busy, error, run } = useAction();

  useEffect(() => {
    const timer = setInterval(() => {
      const next = Math.max(0, endsAt - Date.now());
      setLeft(next);
      if (next === 0) {
        clearInterval(timer);
        onFinished(id);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [id, endsAt, onFinished]);

  const time = formatCountdown(left);
  useEffect(() => {
    const before = document.title;
    document.title = `${time} · Timer`;
    return () => {
      document.title = before;
    };
  }, [time]);

  const progress = Math.min(1, Math.max(0, 1 - left / (plannedMinutes * 60_000)));
  return (
    <TimerPanel
      aria-label="Current session"
      progress={progress}
      minutes={plannedMinutes}
      plot={plot}
      running
    >
      {label && <p className="text-xl font-extrabold break-words text-star">{label}</p>}
      <p
        role="timer"
        className="font-display text-8xl leading-none font-extrabold tracking-tight tabular-nums"
      >
        {time}
      </p>
      <p className="font-bold text-muted">of {plannedMinutes} minutes</p>
      <Hint className="max-w-sm">
        You can close this page, the timer keeps running. The coins come when the time is up.
      </Hint>
      <ErrorText>{error}</ErrorText>
      <Button
        variant="secondary"
        icon={Square}
        disabled={busy || left === 0}
        onClick={() => run(() => onStop(id))}
        className="mt-2 min-h-13 w-full max-w-xs"
      >
        {busy ? 'Stopping…' : 'Stop'}
      </Button>
    </TimerPanel>
  );
}
