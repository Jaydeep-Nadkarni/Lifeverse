import { useState } from 'react';
import { Button, ErrorText, FIELD } from '../components/ui.jsx';
import { formatAmount, formatNumber } from '../lib/options.js';
import { useAction } from '../lib/use-action.js';

// Three handy amounts for a target of any size: 1, 5, 10 for ten pages, 100, 500, 1,000 for a lakh.
function quickAmounts({ kind, target }) {
  const size = Math.floor(Math.log10(target.value)) - (kind === 'amount' ? 3 : 1);
  const unit = 10 ** Math.max(0, size);
  return target.value < 10 ? [1, 2, 3] : [unit, 5 * unit, 10 * unit];
}

// Adds to what is already there for the day, so several small amounts work.
function AddForm({ goal, step, actions, children }) {
  const [text, setText] = useState('');
  const { busy, error, run } = useAction();
  const today = goal.record?.value ?? 0;

  async function add(event) {
    event.preventDefault();
    const value = Math.round((today + Number(text)) * 100) / 100;
    if (await run(() => actions.save(goal.id, { value }))) setText('');
  }
  // Only fills in the field, so a wrong tap is never saved.
  const raise = (amount) =>
    setText((before) => String(Math.round((Number(before) + amount) * 100) / 100));

  return (
    <>
      <div role="group" aria-label={`${goal.title}: quick amounts`} className="flex gap-2">
        {quickAmounts(goal).map((amount) => (
          <button
            key={amount}
            type="button"
            onClick={() => raise(amount)}
            className="min-h-10 flex-1 rounded-full bg-raised text-sm font-extrabold tabular-nums transition hover:bg-line active:translate-y-px"
          >
            +{formatNumber(amount, goal.target.unit)}
          </button>
        ))}
      </div>
      <form onSubmit={add} className="flex gap-2">
        <input
          type="number"
          inputMode="decimal"
          required
          min={step}
          max="1000000000"
          step={step}
          aria-label={`${goal.title}: add ${goal.target.unit}`}
          placeholder={`Add ${goal.target.unit}`}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className={FIELD}
        />
        <Button type="submit" disabled={busy}>
          Add
        </Button>
      </form>
      {today > 0 && (
        <p className="flex flex-wrap items-center gap-x-3 text-sm font-semibold text-muted">
          {children}
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => actions.clear(goal.id))}
            className="font-extrabold underline hover:text-paper"
          >
            Clear this day
          </button>
        </p>
      )}
      <ErrorText>{error}</ErrorText>
    </>
  );
}

export function CountControl({ goal, actions }) {
  return (
    <AddForm goal={goal} actions={actions} step="any">
      {goal.record?.status === 'completed' ? 'Goal reached.' : 'Good start.'}
    </AddForm>
  );
}

export function AmountControl({ goal, actions }) {
  const { record, target } = goal;
  return (
    <AddForm goal={goal} actions={actions} step="0.01">
      {formatAmount(record?.value ?? 0, target.unit)} added this day.
    </AddForm>
  );
}
