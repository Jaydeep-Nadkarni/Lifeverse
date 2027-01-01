import { Check } from 'lucide-react';
import { Switch } from '../components/Switch.jsx';
import { Card, ErrorText, Hint, Segments } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';
import { ACCENTS, AVATARS, CARDS } from './looks.js';

const UNITS = [
  { value: 'kg', label: 'Kilograms, centimetres' },
  { value: 'lb', label: 'Pounds, feet' },
];
const TITLE = 'font-extrabold';

// Each choice is saved at once.
export function LookSettings({ user, onSave }) {
  const { busy, error, run } = useAction();
  const save = (changes) => run(() => onSave(changes));
  const hidden = user.hiddenCards ?? [];

  return (
    <Card aria-label="Look" className="flex flex-col gap-6">
      <div>
        <h2 className="text-xl font-extrabold">Make it yours</h2>
        <Hint>Saved as soon as you choose, and the same on all your devices.</Hint>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className={TITLE}>Sign</h3>
        {user.photo && <Hint>Shown again when you remove your picture.</Hint>}
        <div role="group" aria-label="Sign" className="grid w-fit grid-cols-6 gap-2">
          {Object.entries(AVATARS).map(([id, Icon]) => (
            <button
              key={id}
              type="button"
              aria-label={id}
              aria-pressed={user.avatar === id}
              disabled={busy}
              onClick={() => save({ avatar: id })}
              className={`grid size-12 place-items-center rounded-full transition ${
                user.avatar === id ? 'bg-star text-ink' : 'bg-raised text-muted hover:text-paper'
              }`}
            >
              <Icon aria-hidden="true" className="size-6" />
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className={TITLE}>Colour</h3>
        <div role="group" aria-label="Colour" className="flex flex-wrap gap-3">
          {Object.entries(ACCENTS).map(([id, { name, color }]) => (
            <button
              key={id}
              type="button"
              aria-pressed={user.accent === id}
              disabled={busy}
              onClick={() => save({ accent: id })}
              className="flex min-w-14 flex-col items-center gap-1.5 text-sm font-bold"
            >
              <span
                aria-hidden="true"
                className={`grid size-11 place-items-center rounded-full text-ink ${
                  user.accent === id ? 'ring-3 ring-paper ring-offset-3 ring-offset-dusk' : ''
                }`}
                style={{ background: color }}
              >
                {user.accent === id && <Check className="size-5" strokeWidth={3} />}
              </span>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className={TITLE}>Units</h3>
        <Segments
          label="Units"
          options={UNITS}
          value={user.weightUnit}
          disabled={busy}
          onChange={(weightUnit) => save({ weightUnit })}
        />
      </div>
      <div className="flex flex-col gap-3">
        <h3 className={TITLE}>On the Today page</h3>
        {Object.entries(CARDS).map(([id, label]) => (
          <Switch
            key={id}
            label={label}
            checked={!hidden.includes(id)}
            disabled={busy}
            onChange={(on) =>
              save({ hiddenCards: on ? hidden.filter((card) => card !== id) : [...hidden, id] })
            }
          />
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
