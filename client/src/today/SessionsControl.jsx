import { Check, Lock } from 'lucide-react';
import { ErrorText } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';

// The day in three parts. There is nothing to skip: a part is confirmed, or it is still open.
export function SessionsControl({ goal, pillar, actions }) {
  const { busy, error, run } = useAction();
  const { sessions, title } = goal;
  const checked = sessions.flatMap((part, index) => (part.checked ? [index] : []));
  const toggle = (index) =>
    run(() =>
      actions.save(goal.id, {
        sessions: checked.includes(index)
          ? checked.filter((other) => other !== index)
          : [...checked, index],
      }),
    );

  return (
    <>
      <div role="group" aria-label={title}
        style={{ '--area': `var(--color-${pillar})` }}
        className="grid grid-cols-3 gap-2"
      >
        {sessions.map((part, index) => {
          const Icon = part.checked ? Check : Lock;
          return (
            <button
              key={part.from}
              type="button"
              aria-pressed={part.checked}
              disabled={busy || !part.open}
              onClick={() => toggle(index)}
              className={`flex min-h-16 flex-col items-center justify-center rounded-xl text-sm font-extrabold transition ${
                part.checked
                  ? 'bg-(--area) text-ink'
                  : 'bg-raised text-paper hover:bg-line disabled:text-muted disabled:hover:bg-raised'
              }`}
            >
              <span className="tabular-nums">
                {part.from}–{part.to}
              </span>
              <span className="flex items-center gap-1">
                {(part.checked || !part.open) && (
                  <Icon aria-hidden="true" className="size-3.5" strokeWidth={3} />
                )}
                {part.checked ? 'Held' : part.open ? 'Check in' : 'Later'}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-sm font-semibold text-muted">
        {checked.length === sessions.length
          ? 'The whole day. Well done.'
          : 'Each part stands by itself. If one was hard, the next one starts fresh.'}
      </p>
      <ErrorText>{error}</ErrorText>
    </>
  );
}
