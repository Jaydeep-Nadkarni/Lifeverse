import { Archive, ArchiveRestore, Lock, Pencil, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { Button, ErrorText } from '../components/ui.jsx';
import { describeDays, formatAmount } from '../lib/options.js';
import { useAction } from '../lib/use-action.js';
import { GoalForm } from './GoalForm.jsx';
import { KINDS } from './kinds.js';

export function GoalItem({ goal, onUpdate }) {
  const [editing, setEditing] = useState(false);
  const { busy, error, run } = useAction();

  if (editing) {
    return (
      <li className="py-3">
        <GoalForm
          goal={goal}
          onCancel={() => setEditing(false)}
          onSubmit={async (changes) => {
            await onUpdate(goal.id, changes);
            setEditing(false);
          }}
        />
      </li>
    );
  }

  const toggleLabel = goal.archived ? 'Restore' : 'Archive';
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3">
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-extrabold break-words">
          {goal.title}
          {goal.private && <Lock role="img" aria-label="Private" className="size-3.5 text-muted" />}
        </p>
        <p className="text-sm font-semibold text-muted">
          {formatAmount(goal.target.value, goal.target.unit)} · {describeDays(goal.schedule)} ·{' '}
          {KINDS.find(({ id }) => id === goal.kind).name}
          {goal.grows && (
            <span className="ml-2 inline-flex items-center gap-1 font-bold text-star">
              <TrendingUp aria-hidden="true" className="size-3.5" strokeWidth={3} />
              grows by 1%
            </span>
          )}
        </p>
        <ErrorText>{error}</ErrorText>
      </div>
      <div className="flex gap-1">
        {!goal.archived && (
          <Button
            variant="quiet"
            size="sm"
            icon={Pencil}
            aria-label={`Edit ${goal.title}`}
            onClick={() => setEditing(true)}
          >
            Edit
          </Button>
        )}
        <Button
          variant="quiet"
          size="sm"
          icon={goal.archived ? ArchiveRestore : Archive}
          aria-label={`${toggleLabel} ${goal.title}`}
          disabled={busy}
          onClick={() => run(() => onUpdate(goal.id, { archived: !goal.archived }))}
        >
          {toggleLabel}
        </Button>
      </div>
    </li>
  );
}
