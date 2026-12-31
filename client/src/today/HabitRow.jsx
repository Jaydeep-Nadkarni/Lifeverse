import { useState } from 'react';

const CHOICES = [
  { status: 'completed', label: 'Done', active: 'border-emerald-700 bg-emerald-700 text-white' },
  { status: 'partial', label: 'Partly', active: 'border-amber-700 bg-amber-700 text-white' },
  { status: 'skipped', label: 'Skipped', active: 'border-slate-600 bg-slate-600 text-white' },
];

// Pressing the selected choice again clears it, which returns the day to "not recorded".
export function HabitRow({ habit, onRecord }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const current = habit.record?.status;

  async function choose(status) {
    setBusy(true);
    setError(null);
    try {
      await onRecord(habit.id, status === current ? null : status);
    } catch (failure) {
      setError(failure.message);
    }
    setBusy(false);
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3">
      <div className="min-w-0">
        <p className="font-medium break-words">{habit.title}</p>
        <p className="text-sm text-slate-600">
          {habit.target.value} {habit.target.unit}
        </p>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
      <div role="group" aria-label={habit.title} className="flex gap-1">
        {CHOICES.map(({ status, label, active }) => (
          <button
            key={status}
            type="button"
            aria-pressed={current === status}
            disabled={busy}
            onClick={() => choose(status)}
            className={`rounded-md border px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${
              current === status ? active : 'border-slate-300 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </li>
  );
}
