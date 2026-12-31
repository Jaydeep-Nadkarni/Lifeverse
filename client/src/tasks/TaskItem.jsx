import { useState } from 'react';
import { formatDate } from '../lib/dates.js';
import { pillarName } from '../lib/options.js';
import { TaskForm } from './TaskForm.jsx';

const ACTION = 'rounded-md px-2 py-1 text-sm font-medium hover:bg-slate-100 disabled:opacity-50';

export function TaskItem({ task, onUpdate, onDelete }) {
  const [mode, setMode] = useState('view'); // view | edit | confirmDelete
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const completed = task.status === 'completed';

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  if (mode === 'edit') {
    return (
      <li>
        <TaskForm
          task={task}
          onCancel={() => setMode('view')}
          onSubmit={async (changes) => {
            await onUpdate(task.id, changes);
            setMode('view');
          }}
        />
      </li>
    );
  }

  const details = [task.dueDate && `Due ${formatDate(task.dueDate)}`, pillarName(task.pillar)];
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 py-3">
      <label className="flex min-w-0 items-start gap-3">
        <input
          type="checkbox"
          aria-label={completed ? `Reopen ${task.title}` : `Complete ${task.title}`}
          checked={completed}
          disabled={busy}
          onChange={() =>
            run(() => onUpdate(task.id, { status: completed ? 'open' : 'completed' }))
          }
          className="mt-1 size-4"
        />
        <span className="min-w-0">
          <span className="block font-medium break-words">{task.title}</span>
          <span className="block text-sm text-slate-600">{details.filter(Boolean).join(' · ')}</span>
          {task.notes && (
            <span className="block text-sm break-words whitespace-pre-wrap text-slate-600">
              {task.notes}
            </span>
          )}
        </span>
      </label>
      {mode === 'confirmDelete' ? (
        <div className="flex items-center gap-1">
          <p className="text-sm">Delete for good?</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => onDelete(task.id))}
            className={`${ACTION} text-red-700`}
          >
            Delete
          </button>
          <button type="button" onClick={() => setMode('view')} className={ACTION}>
            Keep
          </button>
        </div>
      ) : (
        <div className="flex gap-1">
          <button
            type="button"
            aria-label={`Edit ${task.title}`}
            onClick={() => setMode('edit')}
            className={ACTION}
          >
            Edit
          </button>
          <button
            type="button"
            aria-label={`Delete ${task.title}`}
            onClick={() => setMode('confirmDelete')}
            className={ACTION}
          >
            Delete
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="w-full text-sm text-red-700">
          {error}
        </p>
      )}
    </li>
  );
}
