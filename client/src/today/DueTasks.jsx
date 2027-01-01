import { ListTodo } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Card, ErrorText } from '../components/ui.jsx';
import { formatDate } from '../lib/dates.js';
import { Worth } from '../tasks/Worth.jsx';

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
    <li className="py-2.5">
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={busy}
          disabled={busy}
          onChange={complete}
          className="mt-0.5 size-5 shrink-0"
        />
        <span className="min-w-0 font-bold break-words">
          {task.title}
          {overdue && (
            <span className="block text-sm font-semibold text-muted">
              From {formatDate(task.dueDate)}
            </span>
          )}
          <span className="block">
            <Worth task={task} />
          </span>
        </span>
      </label>
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

export function DueTasks({ id, tasks, onComplete }) {
  const { due, overdue, completed } = tasks;
  return (
    <Card id={id} aria-label="Tasks" className="scroll-mt-4">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 place-items-center rounded-xl bg-raised text-muted"
        >
          <ListTodo className="size-5" strokeWidth={2.5} />
        </span>
        <h2 className="text-xl font-extrabold">Tasks</h2>
        {completed > 0 && (
          <p className="ml-auto text-sm font-bold text-muted">{completed} completed</p>
        )}
      </div>
      {due.length + overdue.length === 0 ? (
        <p className="pt-3 font-semibold text-muted">
          Nothing due.{' '}
          <Link to="/tasks" className="font-extrabold underline">
            See all tasks
          </Link>
        </p>
      ) : (
        <ul className="mt-1 divide-y divide-line">
          {overdue.map((task) => (
            <DueTask key={task.id} task={task} overdue onComplete={onComplete} />
          ))}
          {due.map((task) => (
            <DueTask key={task.id} task={task} onComplete={onComplete} />
          ))}
        </ul>
      )}
    </Card>
  );
}
