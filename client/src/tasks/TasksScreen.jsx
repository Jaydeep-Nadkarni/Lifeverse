import { Plus } from 'lucide-react';
import { useState } from 'react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { useResource } from '../lib/use-resource.js';
import { TaskForm } from './TaskForm.jsx';
import { TaskItem } from './TaskItem.jsx';

const TABS = [
  { status: 'open', label: 'To do', empty: 'Nothing to do.' },
  { status: 'completed', label: 'Completed', empty: 'No completed tasks yet.' },
];

export function TasksScreen({ request }) {
  const [status, setStatus] = useState('open');
  // Identifies one new task, so sending it again after a lost reply cannot create a copy.
  const [draftId, setDraftId] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(null);
  const path = `/tasks?status=${status}`;
  const { state, retry, setData } = useResource(request, path);

  const changeTasks = (change) => setData((page) => ({ ...page, tasks: change(page.tasks) }));
  const without = (id) => (tasks) => tasks.filter((task) => task.id !== id);

  async function create(input) {
    const created = await request('/tasks', {
      method: 'POST',
      body: { ...input, clientId: draftId },
    });
    setDraftId(null);
    changeTasks((tasks) => [created, ...without(created.id)(tasks)]);
  }

  async function update(id, changes) {
    const updated = await request(`/tasks/${id}`, { method: 'PATCH', body: changes });
    changeTasks((tasks) =>
      updated.status === status
        ? tasks.map((task) => (task.id === id ? updated : task))
        : without(id)(tasks),
    );
  }

  async function remove(id) {
    await request(`/tasks/${id}`, { method: 'DELETE' });
    changeTasks(without(id));
  }

  async function loadMore() {
    setLoadingMore(true);
    setMoreError(null);
    try {
      const next = await request(`${path}&cursor=${state.data.nextCursor}`);
      setData((page) => ({ ...next, tasks: [...page.tasks, ...next.tasks] }));
    } catch (error) {
      setMoreError(error.message);
    }
    setLoadingMore(false);
  }

  const { empty } = TABS.find((tab) => tab.status === status);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
        {status === 'open' && state.status === 'ready' && !draftId && (
          <button
            type="button"
            onClick={() => setDraftId(crypto.randomUUID())}
            className="flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            <Plus aria-hidden="true" className="size-4" />
            Add task
          </button>
        )}
      </div>
      <div role="group" aria-label="Show" className="flex gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.status}
            type="button"
            aria-pressed={status === tab.status}
            disabled={loadingMore}
            onClick={() => {
              setStatus(tab.status);
              setDraftId(null);
              setMoreError(null);
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              status === tab.status ? 'bg-slate-200' : 'hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {state.status === 'loading' && <p role="status">Loading your tasks…</p>}
      {state.status === 'failed' && <LoadFailed message={state.message} onRetry={retry} />}
      {state.status === 'ready' && (
        <>
          {draftId && <TaskForm onSubmit={create} onCancel={() => setDraftId(null)} />}
          {state.data.tasks.length === 0 ? (
            <p className="text-sm text-slate-600">{empty}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {state.data.tasks.map((task) => (
                <TaskItem key={task.id} task={task} onUpdate={update} onDelete={remove} />
              ))}
            </ul>
          )}
          {moreError && (
            <p role="alert" className="text-sm text-red-700">
              {moreError}
            </p>
          )}
          {state.data.nextCursor && (
            <button
              type="button"
              disabled={loadingMore}
              onClick={loadMore}
              className="self-start rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
            >
              {loadingMore ? 'Loading…' : 'Load more'}
            </button>
          )}
        </>
      )}
    </div>
  );
}
