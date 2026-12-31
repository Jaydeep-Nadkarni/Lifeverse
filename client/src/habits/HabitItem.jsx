import { useState } from 'react';
import { HabitForm } from './HabitForm.jsx';
import { describeDays } from '../lib/options.js';

const ACTION = 'rounded-md px-2 py-1 text-sm font-medium hover:bg-slate-100 disabled:opacity-50';

export function HabitItem({ habit, onUpdate }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function toggleArchived() {
    setBusy(true);
    setError(null);
    try {
      await onUpdate(habit.id, { archived: !habit.archived });
    } catch (failure) {
      setError(failure.message);
    }
    setBusy(false);
  }

  if (editing) {
    return (
      <li>
        <HabitForm
          habit={habit}
          onCancel={() => setEditing(false)}
          onSubmit={async (changes) => {
            await onUpdate(habit.id, changes);
            setEditing(false);
          }}
        />
      </li>
    );
  }

  const toggleLabel = habit.archived ? 'Restore' : 'Archive';
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="min-w-0">
        <p className="font-medium break-words">{habit.title}</p>
        <p className="text-sm text-slate-600">
          {habit.target.value} {habit.target.unit} · {describeDays(habit.schedule.daysOfWeek)}
        </p>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
      <div className="flex gap-1">
        {!habit.archived && (
          <button
            type="button"
            aria-label={`Edit ${habit.title}`}
            onClick={() => setEditing(true)}
            className={ACTION}
          >
            Edit
          </button>
        )}
        <button
          type="button"
          aria-label={`${toggleLabel} ${habit.title}`}
          disabled={busy}
          onClick={toggleArchived}
          className={ACTION}
        >
          {toggleLabel}
        </button>
      </div>
    </li>
  );
}
