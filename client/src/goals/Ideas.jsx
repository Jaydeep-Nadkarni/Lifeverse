import { Plus } from 'lucide-react';
import { ErrorText } from '../components/ui.jsx';
import { DAYS } from '../lib/options.js';
import { useAction } from '../lib/use-action.js';
import { IDEAS } from './ideas.js';

// Leaves out what the user already has, also when it is archived.
export function Ideas({ goals, onAdd }) {
  const { busy, error, run } = useAction();
  const known = new Set(goals.map(({ title }) => title.toLowerCase()));
  const ideas = IDEAS.filter(({ title }) => !known.has(title.toLowerCase()));
  if (ideas.length === 0) return null;

  const add = ({ timesPerWeek = null, ...idea }) =>
    run(() => onAdd({ ...idea, schedule: { daysOfWeek: DAYS.map(({ id }) => id), timesPerWeek } }));
  return (
    <section aria-label="Ideas" className="flex flex-col gap-3">
      <h2 className="text-lg font-extrabold">Ideas to add with one tap</h2>
      <div className="flex flex-wrap gap-2">
        {ideas.map((idea) => (
          <button
            key={idea.title}
            type="button"
            disabled={busy}
            aria-label={`Add the goal ${idea.title}`}
            onClick={() => add(idea)}
            className="card inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold transition hover:border-star disabled:opacity-60"
          >
            <Plus
              aria-hidden="true"
              className="size-4"
              strokeWidth={3}
              style={{ color: `var(--color-${idea.pillar})` }}
            />
            {idea.title}
          </button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
    </section>
  );
}
