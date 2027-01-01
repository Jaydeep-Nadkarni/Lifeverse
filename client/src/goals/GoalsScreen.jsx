import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Button, Card, Hint, PageHeader, PillarIcon } from '../components/ui.jsx';
import { PILLARS, plural } from '../lib/options.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { GoalsShape } from '../skeletons/pages.jsx';
import { GoalForm } from './GoalForm.jsx';
import { GoalItem } from './GoalItem.jsx';
import { Ideas } from './Ideas.jsx';
import { useGoals } from './use-goals.js';

export function GoalsScreen({ request }) {
  const { state, retry, create, update } = useGoals(request);
  const [adding, setAdding] = useState(false);

  if (state.status === 'loading') {
    return (
      <Skeleton label="Loading your goals…">
        <GoalsShape />
      </Skeleton>
    );
  }
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;

  const active = state.data.filter((goal) => !goal.archived);
  const archived = state.data.filter((goal) => goal.archived);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Goals">
        {!adding && (
          <Button icon={Plus} onClick={() => setAdding(true)}>
            Add goal
          </Button>
        )}
      </PageHeader>
      <Hint>
        These are the goals you see every day. The{' '}
        <Link to="/coach" className="font-extrabold text-star underline">
          Coach
        </Link>{' '}
        can also set them up and adjust them for you.
      </Hint>
      {adding && (
        <GoalForm
          onCancel={() => setAdding(false)}
          onSubmit={async (input) => {
            await create(input);
            setAdding(false);
          }}
        />
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        {PILLARS.map(({ id, name }) => {
          const goals = active.filter((goal) => goal.pillar === id);
          return (
            <Card key={id} aria-label={name}>
              <div className="flex items-center gap-3">
                <PillarIcon pillar={id} />
                <h2 className="text-xl font-extrabold">{name}</h2>
                <p className="ml-auto text-sm font-bold text-muted">
                  {plural(goals.length, 'goal')}
                </p>
              </div>
              {goals.length === 0 ? (
                <Hint className="pt-3">No goals yet.</Hint>
              ) : (
                <ul className="mt-1 divide-y divide-line/60">
                  {goals.map((goal) => (
                    <GoalItem key={goal.id} goal={goal} onUpdate={update} />
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>
      <Ideas goals={state.data} onAdd={create} />
      {archived.length > 0 && (
        <details className="card rounded-3xl p-5">
          <summary className="font-extrabold">Archived ({archived.length})</summary>
          <ul className="divide-y divide-line/60">
            {archived.map((goal) => (
              <GoalItem key={goal.id} goal={goal} onUpdate={update} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
