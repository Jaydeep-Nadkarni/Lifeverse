import { useEffect, useState } from 'react';
import { Button } from '../components/ui.jsx';
import { formatCountdown } from '../lib/time.js';

const BREATH_MS = 5000;

// A short rest with slow breathing. It is only for resting, so nothing is saved or paid.
// `onDone` must be stable. It gets true when the time ran out.
export function BreakTimer({ minutes, onDone }) {
  const length = minutes * 60_000;
  const [endsAt] = useState(() => Date.now() + length);
  const [left, setLeft] = useState(length);

  useEffect(() => {
    const timer = setInterval(() => {
      const next = Math.max(0, endsAt - Date.now());
      setLeft(next);
      if (next === 0) {
        clearInterval(timer);
        onDone(true);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [endsAt, onDone]);

  const breathingIn = Math.floor((length - left) / BREATH_MS) % 2 === 0;
  return (
    <section aria-label="Break" className="flex flex-col items-center gap-6 py-4 text-center">
      <div className="grid size-64 place-items-center sm:size-72">
        <span
          aria-hidden="true"
          className={`col-start-1 row-start-1 size-full rounded-full bg-career/25 transition-transform duration-5000 ease-in-out ${breathingIn ? 'scale-100' : 'scale-65'}`}
        />
        <span className="col-start-1 row-start-1 grid size-36 place-items-center rounded-full bg-career text-lg font-extrabold text-ink">
          {breathingIn ? 'Breathe in' : 'Breathe out'}
        </span>
      </div>
      <p role="timer" className="font-display text-5xl font-extrabold tabular-nums">
        {formatCountdown(left)}
      </p>
      <p className="max-w-sm font-semibold text-muted">
        Look away from the screen, stretch, or drink some water.
      </p>
      <Button variant="secondary" onClick={() => onDone(false)}>
        End break
      </Button>
    </section>
  );
}
