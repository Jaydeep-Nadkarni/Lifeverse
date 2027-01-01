import { ListPlus, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, ErrorText } from '../components/ui.jsx';
import { formatDate } from '../lib/dates.js';
import { pillarName } from '../lib/options.js';
import { SubtaskForm } from './SubtaskForm.jsx';
import { TaskForm } from './TaskForm.jsx';
import { Worth } from './Worth.jsx';

const MAX_DEPTH = 2;

function describeDue({ dueDate, dueTime }) {
  return dueDate && `Due ${formatDate(dueDate)}${dueTime ? ` at ${dueTime}` : ''}`;
}

// `actions` has update(id, changes), remove(id) and addSubtask(parentId, input).
export function TaskItem({ task, actions, depth = 0 }) {
  const [mode, setMode] = useState('view'); // view | edit | addSubtask | confirmDelete
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const completed = task.status === 'completed';
  const { subtasks } = task;

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(failure.message);
    }
    setBusy(false);
  }

  if (mode === 'edit') {
    return (
      <li className="py-2">
        <TaskForm
          task={task}
          onCancel={() => setMode('view')}
          onSubmit={async (changes) => {
            await actions.update(task.id, changes);
            setMode('view');
          }}
        />
      </li>
    );
  }

  const done = subtasks.filter(({ status }) => status === 'completed').length;
  const details = [
    describeDue(task),
    depth === 0 && pillarName(task.pillar),
    subtasks.length > 0 && `${done} of ${subtasks.length} steps`,
  ];
  return (
    <li className="py-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <label className="flex min-w-0 items-start gap-3 py-1">
          <input
            type="checkbox"
            aria-label={completed ? `Reopen ${task.title}` : `Complete ${task.title}`}
            checked={completed}
            disabled={busy}
            onChange={() =>
              run(() => actions.update(task.id, { status: completed ? 'open' : 'completed' }))
            }
            className="mt-0.5 size-5 shrink-0"
          />
          <span className="min-w-0">
            <span
              className={`block font-extrabold break-words ${completed ? 'text-muted line-through' : ''}`}
            >
              {task.title}
            </span>
            <span className="block text-sm font-semibold text-muted">
              {details.filter(Boolean).join(' · ')}
            </span>
            <Worth task={task} />
            {task.notes && (
              <span className="block text-sm font-medium break-words whitespace-pre-wrap text-muted">
                {task.notes}
              </span>
            )}
          </span>
        </label>
        {mode === 'confirmDelete' ? (
          <div className="flex items-center gap-1">
            <p className="text-sm font-bold">
              {subtasks.length > 0 ? 'Delete with its steps?' : 'Delete for good?'}
            </p>
            <Button
              variant="danger"
              size="sm"
              disabled={busy}
              onClick={() => run(() => actions.remove(task.id))}
            >
              Delete
            </Button>
            <Button variant="quiet" size="sm" onClick={() => setMode('view')}>
              Keep
            </Button>
          </div>
        ) : (
          <div className="flex">
            {depth < MAX_DEPTH && !completed && (
              <Button
                variant="quiet"
                size="sm"
                icon={ListPlus}
                aria-label={`Add a subtask to ${task.title}`}
                title="Add a subtask"
                onClick={() => setMode('addSubtask')}
              />
            )}
            <Button
              variant="quiet"
              size="sm"
              icon={Pencil}
              aria-label={`Edit ${task.title}`}
              title="Edit"
              onClick={() => setMode('edit')}
            />
            <Button
              variant="quiet"
              size="sm"
              icon={Trash2}
              aria-label={`Delete ${task.title}`}
              title="Delete"
              onClick={() => setMode('confirmDelete')}
            />
          </div>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
      {(subtasks.length > 0 || mode === 'addSubtask') && (
        <div className="ml-2.5 border-l-2 border-line pl-5">
          {subtasks.length > 0 && (
            <ul>
              {subtasks.map((subtask) => (
                <TaskItem key={subtask.id} task={subtask} actions={actions} depth={depth + 1} />
              ))}
            </ul>
          )}
          {mode === 'addSubtask' && (
            <SubtaskForm
              parentTitle={task.title}
              onAdd={(input) => actions.addSubtask(task.id, input)}
              onClose={() => setMode('view')}
            />
          )}
        </div>
      )}
    </li>
  );
}
