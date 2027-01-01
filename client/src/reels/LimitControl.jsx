import { useState } from 'react';
import { Switch } from '../components/Switch.jsx';
import { Card, Hint } from '../components/ui.jsx';
import { plural } from '../lib/options.js';
import { NumberStepper } from './NumberStepper.jsx';

const MOST = 9999;
const describe = (perDay) =>
  perDay === 0 ? 'Always closed' : `After ${plural(perDay, 'video')} a day`;

// `later` is an easier choice that waits for tomorrow, because today's number is already reached.
export function LimitControl({ on, perDay, later, onChange }) {
  const saved = (later ?? { perDay }).perDay;
  const [text, setText] = useState(String(saved));
  const chosen = text === '' ? saved : Number(text);
  const save = (next) => {
    if (next === '') setText(String(saved));
    else if (Number(next) !== saved) onChange({ on, perDay: Number(next) });
  };
  const keep = () => {
    setText(String(perDay));
    onChange({ on, perDay });
  };
  return (
    <Card aria-label="Your limit" className="flex flex-col gap-3">
      <Switch
        label="Close Reels and Shorts"
        hint={on ? describe(chosen) : 'Off. They are only counted.'}
        checked={on}
        onChange={(next) => onChange({ on: next, perDay: chosen })}
      />
      {on && (
        <NumberStepper
          label="Videos a day"
          text={text}
          min={0}
          max={MOST}
          onChange={setText}
          onLeave={save}
        />
      )}
      {later && (
        <p role="status" className="rounded-xl bg-note px-4 py-2.5 text-sm font-bold">
          {later.on ? `${describe(later.perDay)}, from tomorrow on.` : 'Off from tomorrow on.'} You
          already reached today’s number.{' '}
          <button type="button" onClick={keep} className="min-h-9 underline">
            Keep it as it is
          </button>
        </p>
      )}
      <Hint>
        You can make it stricter at any time. Once today’s number is reached, making it easier
        starts tomorrow.
      </Hint>
    </Card>
  );
}
