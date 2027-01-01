import { useEffect, useState } from 'react';
import { Button, ErrorText, Hint } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';
import { TimerScene } from './TimerScene.jsx';

function formatTime(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// `onFinished` must be stable, because it is called once when the time reaches zero.
export function ActiveSession({ session, onStop, onFinished }) {
  const { id, remainingMs, plannedMinutes } = session;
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

  const time = formatTime(left);
  useEffect(() => {
    const before = document.title;
    document.title = `${time} · Timer`;
    return () => {
      document.title = before;
    };
  }, [time]);

  const progress = Math.min(1, Math.max(0, 1 - left / (plannedMinutes * 60_000)));
  return (
    <section aria-label="Current session" className="flex flex-col items-center gap-3 text-center">
      <TimerScene progress={progress} running />
      <p
        role="timer"
        className="font-display text-7xl font-extrabold tracking-tight tabular-nums sm:text-8xl"
      >
        {time}
      </p>
      <Hint className="max-w-sm">
        You can close this page. The timer keeps running, and stopping early still counts.
      </Hint>
      <ErrorText>{error}</ErrorText>
      <Button variant="secondary" disabled={busy || left === 0} onClick={() => run(() => onStop(id))}>
        {busy ? 'Stopping…' : 'Stop'}
      </Button>
    </section>
  );
}
