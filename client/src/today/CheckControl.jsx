import { Check, CircleDashed, SkipForward } from 'lucide-react';
import { ErrorText } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';

const CHOICES = [
  { status: 'completed', label: 'Done', icon: Check, active: 'bg-(--area) text-ink' },
  { status: 'partial', label: 'Partly', icon: CircleDashed, active: 'bg-(--area)/35 text-paper' },
  { status: 'skipped', label: 'Skipped', icon: SkipForward, active: 'bg-line text-paper' },
];

// Pressing the selected choice again clears it, which returns the day to "not recorded".
export function CheckControl({ goal, pillar, actions }) {
  const { busy, error, run } = useAction();
  const current = goal.record?.status;
  const choose = (status) =>
    run(() => (status === current ? actions.clear(goal.id) : actions.save(goal.id, { status })));

  return (
    <>
      <div
        role="group"
        aria-label={goal.title}
        style={{ '--area': `var(--color-${pillar})` }}
        className="grid grid-cols-3 gap-2"
      >
        {CHOICES.map(({ status, label, icon: Icon, active }) => (
          <button
            key={status}
            type="button"
            aria-pressed={current === status}
            disabled={busy}
            onClick={() => choose(status)}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-extrabold transition disabled:opacity-60 ${
              current === status ? active : 'bg-raised text-muted hover:text-paper'
            }`}
          >
            <Icon aria-hidden="true" className="size-4" strokeWidth={3} />
            {label}
          </button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
    </>
  );
}
