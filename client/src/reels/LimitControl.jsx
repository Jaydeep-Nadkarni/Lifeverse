import { useState } from 'react';
import { Switch } from '../components/Switch.jsx';
import { Card } from '../components/ui.jsx';

const LONGEST = 60;
const STEP = 5;
const describe = (minutes) => (minutes === 0 ? 'Always closed' : `After ${minutes} minutes a day`);

export function LimitControl({ on, minutes, onChange }) {
  const [chosen, setChosen] = useState(minutes);
  const save = () => chosen !== minutes && onChange({ on, minutes: chosen });
  return (
    <Card aria-label="Your limit" className="flex flex-col gap-3">
      <Switch
        label="Close Reels and Shorts"
        hint={on ? describe(chosen) : 'Off. They are only counted.'}
        checked={on}
        onChange={(next) => onChange({ on: next, minutes: chosen })}
      />
      {on && (
        <input
          type="range"
          min={0}
          max={LONGEST}
          step={STEP}
          value={chosen}
          aria-label="Limit"
          aria-valuetext={describe(chosen)}
          onChange={(event) => setChosen(Number(event.target.value))}
          onPointerUp={save}
          onKeyUp={save}
          onBlur={save}
          style={{ '--share': chosen / LONGEST }}
          className="slider"
        />
      )}
    </Card>
  );
}
