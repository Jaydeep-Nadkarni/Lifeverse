import { Minus, Plus } from 'lucide-react';
import { FIELD } from '../components/ui.jsx';

const ROUND =
  'grid size-11 shrink-0 place-items-center rounded-full bg-raised transition hover:bg-line disabled:opacity-40';

// Any whole number, typed or stepped. `text` is what is in the field, which can be empty while
// typing. `onLeave` is for saving once the user is done.
export function NumberStepper({ label, text, min, max, disabled, onChange, onLeave }) {
  const number = Number(text);
  const step = (by) => {
    const next = String(Math.min(max, Math.max(min, number + by)));
    onChange(next);
    onLeave?.(next);
  };
  return (
    <div className="flex items-center justify-center gap-3">
      <button
        type="button"
        aria-label="One less"
        disabled={disabled || number <= min}
        onClick={() => step(-1)}
        className={ROUND}
      >
        <Minus aria-hidden="true" className="size-5" strokeWidth={3} />
      </button>
      <input
        type="text"
        inputMode="numeric"
        aria-label={label}
        disabled={disabled}
        value={text}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, '').slice(0, 4);
          onChange(digits && String(Math.min(max, Number(digits))));
        }}
        onKeyDown={(event) => event.key === 'Enter' && event.target.blur()}
        onBlur={() => onLeave?.(text)}
        className={`${FIELD} max-w-28 text-center font-display text-3xl font-extrabold tabular-nums`}
      />
      <button
        type="button"
        aria-label="One more"
        disabled={disabled || number >= max}
        onClick={() => step(1)}
        className={ROUND}
      >
        <Plus aria-hidden="true" className="size-5" strokeWidth={3} />
      </button>
    </div>
  );
}
