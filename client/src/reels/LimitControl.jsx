import { useState } from 'react';
import { Switch } from '../components/Switch.jsx';
import { Card, Hint } from '../components/ui.jsx';
import { plural } from '../lib/options.js';

const MOST = 100;
const STEP = 5;
const describe = (perDay) =>
  perDay === 0 ? 'Always closed' : `After ${plural(perDay, 'video')} a day`;

// `later` is an easier choice that waits for tomorrow, because today's number is already reached.
export function LimitControl({ on, perDay, later, onChange }) {
  const saved = (later ?? { perDay }).perDay;
  const [chosen, setChosen] = useState(saved);
  const save = () => chosen !== saved && onChange({ on, perDay: chosen });
  const keep = () => {
    setChosen(perDay);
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
        <input
          type="range"
          min={0}
          max={MOST}
          step={STEP}
          value={chosen}
          aria-label="Limit"
          aria-valuetext={describe(chosen)}
          onChange={(event) => setChosen(Number(event.target.value))}
          onPointerUp={save}
          // The finger only scrolled the page.
          onPointerCancel={() => setChosen(saved)}
          onKeyUp={save}
          onBlur={save}
          style={{ '--share': chosen / MOST }}
          className="slider"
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
