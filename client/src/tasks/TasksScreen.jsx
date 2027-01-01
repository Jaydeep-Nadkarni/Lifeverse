import { Gauge, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Button, Card, ErrorText, PageHeader, Segments } from '../components/ui.jsx';
import { useResource } from '../lib/use-resource.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { TasksShape } from '../skeletons/pages.jsx';
import { TaskForm } from './TaskForm.jsx';
import { TaskItem } from './TaskItem.jsx';
import { removeTask, replaceTask } from './tree.js';
import { useRatings } from './use-ratings.js';

const TABS = [
  { value: 'open', label: 'To do', empty: 'Nothing to do.' },
  { value: 'completed', label: 'Completed', empty: 'No completed tasks yet.' },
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
  const isCoachOff = useRatings(request, state.data?.tasks ?? [], (rated) =>
    changeTasks((tasks) =>
      rated.reduce(
        (list, { id, difficulty, coins }) =>
          replaceTask(list, id, (task) => ({ ...task, difficulty, coins })),
        tasks,
      ),
    ),
  );

  async function create(input) {
    const created = await request('/tasks', {
      method: 'POST',
      body: { ...input, clientId: draftId },
    });
    setDraftId(null);
    changeTasks((tasks) => [created, ...removeTask(tasks, created.id)]);
  }

  const actions = {
    async update(id, changes) {
      const updated = await request(`/tasks/${id}`, { method: 'PATCH', body: changes });
      changeTasks((tasks) =>
        // Subtasks stay with their task, whatever their own status.
        updated.parentId || updated.status === status
          ? replaceTask(tasks, id, () => updated)
          : removeTask(tasks, id),
      );
    },
    async remove(id) {
      await request(`/tasks/${id}`, { method: 'DELETE' });
      changeTasks((tasks) => removeTask(tasks, id));
    },
    async addSubtask(parentId, input) {
      const created = await request('/tasks', { method: 'POST', body: { ...input, parentId } });
      changeTasks((tasks) =>
        replaceTask(removeTask(tasks, created.id), parentId, (task) => ({
          ...task,
          subtasks: [...task.subtasks, created],
        })),
      );
    },
  };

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

  const { empty } = TABS.find((tab) => tab.value === status);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Tasks">
        {status === 'open' && state.status === 'ready' && !draftId && (
          <Button icon={Plus} onClick={() => setDraftId(crypto.randomUUID())}>
            Add task
          </Button>
        )}
      </PageHeader>
      <div>
        <Segments
          label="Show"
          options={TABS}
          value={status}
          disabled={loadingMore}
          onChange={(next) => {
            setStatus(next);
            setDraftId(null);
            setMoreError(null);
          }}
        />
      </div>
      {state.status === 'loading' && (
        <Skeleton label="Loading your tasks…">
          <TasksShape />
        </Skeleton>
      )}
      {state.status === 'failed' && <LoadFailed message={state.message} onRetry={retry} />}
      {state.status === 'ready' && (
        <>
          {isCoachOff && (
            <Link
              to="/coach"
              className="flex items-center gap-3 rounded-2xl bg-note px-5 py-3 font-bold"
            >
              <Gauge aria-hidden="true" className="size-5 shrink-0 text-star" />
              Turn on the Coach, and the AI rates each task. Hard ones pay 8 coins.
            </Link>
          )}
          {draftId && <TaskForm onSubmit={create} onCancel={() => setDraftId(null)} />}
          {state.data.tasks.length === 0 ? (
            <Card className="py-12 text-center">
              <p className="font-extrabold text-paper">{empty}</p>
            </Card>
          ) : (
            <Card>
              <ul className="divide-y divide-line">
                {state.data.tasks.map((task) => (
                  <TaskItem key={task.id} task={task} actions={actions} />
                ))}
              </ul>
            </Card>
          )}
          <ErrorText>{moreError}</ErrorText>
          {state.data.nextCursor && (
            <Button
              variant="secondary"
              size="sm"
              disabled={loadingMore}
              onClick={loadMore}
              className="self-start"
            >
              {loadingMore ? 'Loading…' : 'Load more'}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
