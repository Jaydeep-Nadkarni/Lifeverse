import { useState } from 'react';
import { Link } from 'react-router';
import { formatDate } from '../lib/dates.js';

function DueTask({ task, overdue, onComplete }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function complete() {
    setBusy(true);
    setError(null);
    try {
      await onComplete(task.id);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return (
    <li className="py-2">
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={busy}
          disabled={busy}
          onChange={complete}
          className="mt-1 size-4"
        />
        <span className="min-w-0 break-words">
          {task.title}
          {overdue && (
            <span className="block text-sm text-slate-600">From {formatDate(task.dueDate)}</span>
          )}
        </span>
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </li>
  );
}

export function DueTasks({ tasks, onComplete }) {
  const { due, overdue, completed } = tasks;
  return (
    <section aria-label="Tasks">
      <div className="flex items-baseline justify-between border-b border-slate-200 pb-1">
        <h2 className="font-semibold">Tasks</h2>
        {completed > 0 && <p className="text-sm text-slate-600">{completed} completed</p>}
      </div>
      {due.length + overdue.length === 0 ? (
        <p className="py-2 text-sm text-slate-600">
          Nothing due.{' '}
          <Link to="/tasks" className="font-medium underline">
            See all tasks
          </Link>
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {overdue.map((task) => (
            <DueTask key={task.id} task={task} overdue onComplete={onComplete} />
          ))}
          {due.map((task) => (
            <DueTask key={task.id} task={task} onComplete={onComplete} />
          ))}
        </ul>
      )}
    </section>
  );
}
