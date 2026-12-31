import { useEffect, useState } from 'react';
import { pillarName } from '../lib/options.js';

function formatTime(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// `onFinished` must be stable, because it is called once when the time reaches zero.
export function ActiveSession({ session, onStop, onFinished }) {
  const { id, remainingMs } = session;
  // Counts from the server's remaining time, so a wrong clock on this device does not matter.
  const [endsAt] = useState(() => Date.now() + remainingMs);
  const [left, setLeft] = useState(remainingMs);
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState(null);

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

  async function stop() {
    setStopping(true);
    setError(null);
    try {
      await onStop(id);
    } catch (failure) {
      setError(failure.message);
      setStopping(false);
    }
  }

  return (
    <section
      aria-label="Current session"
      className="flex flex-col items-center gap-4 rounded-lg border border-slate-200 p-6 text-center"
    >
      <p className="font-medium">{pillarName(session.pillar)}</p>
      <p role="timer" className="text-6xl font-semibold tracking-tight tabular-nums">
        {formatTime(left)}
      </p>
      <p className="text-sm text-slate-600">
        You can close this page. The timer keeps running, and stopping early still counts.
      </p>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={stopping || left === 0}
        onClick={stop}
        className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
      >
        {stopping ? 'Stopping…' : 'Stop'}
      </button>
    </section>
  );
}
