import { Plus } from 'lucide-react';
import { useState } from 'react';
import { HabitForm } from './HabitForm.jsx';
import { HabitItem } from './HabitItem.jsx';
import { PILLARS } from './options.js';
import { useHabits } from './use-habits.js';

export function HabitsScreen({ request }) {
  const { state, retry, create, update } = useHabits(request);
  const [adding, setAdding] = useState(false);

  if (state.status === 'loading') return <p role="status">Loading your habits…</p>;
  if (state.status === 'failed') {
    return (
      <div role="alert" className="flex flex-col items-start gap-4">
        <p className="text-red-700">{state.message}</p>
        <button
          type="button"
          onClick={retry}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
        >
          Try again
        </button>
      </div>
    );
  }

  const active = state.habits.filter((habit) => !habit.archived);
  const archived = state.habits.filter((habit) => habit.archived);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Habits</h1>
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            <Plus aria-hidden="true" className="size-4" />
            Add habit
          </button>
        )}
      </div>
      {adding && (
        <HabitForm
          onCancel={() => setAdding(false)}
          onSubmit={async (input) => {
            await create(input);
            setAdding(false);
          }}
        />
      )}
      {PILLARS.map(({ id, name }) => {
        const habits = active.filter((habit) => habit.pillar === id);
        return (
          <section key={id} aria-label={name}>
            <h2 className="border-b border-slate-200 pb-1 font-semibold">{name}</h2>
            {habits.length === 0 ? (
              <p className="py-2 text-sm text-slate-600">No habits yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {habits.map((habit) => (
                  <HabitItem key={habit.id} habit={habit} onUpdate={update} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
      {archived.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-medium">
            Archived ({archived.length})
          </summary>
          <ul className="divide-y divide-slate-100">
            {archived.map((habit) => (
              <HabitItem key={habit.id} habit={habit} onUpdate={update} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
