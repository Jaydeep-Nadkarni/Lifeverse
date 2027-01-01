import { useState } from 'react';
import { Button, ErrorText, FIELD, LABEL } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';

const PRESETS = [15, 25, 45, 60];

export function StartForm({ onStart }) {
  const [minutes, setMinutes] = useState('25');
  const { busy, error, run } = useAction();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run(() => onStart({ plannedMinutes: Number(minutes) }));
      }}
      className="flex w-full max-w-md flex-col gap-4"
    >
      <div role="group" aria-label="Length" className="grid grid-cols-4 gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            aria-pressed={Number(minutes) === preset}
            onClick={() => setMinutes(String(preset))}
            className={`min-h-12 rounded-xl text-sm font-extrabold transition ${
              Number(minutes) === preset ? 'bg-paper text-ink' : 'bg-raised hover:bg-line'
            }`}
          >
            {preset} min
          </button>
        ))}
      </div>
      <label className={LABEL}>
        Minutes
        <input
          type="number"
          required
          min={5}
          max={120}
          step={1}
          value={minutes}
          onChange={(event) => setMinutes(event.target.value)}
          className={FIELD}
        />
      </label>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" disabled={busy} className="min-h-13 text-lg">
        {busy ? 'Starting…' : 'Start'}
      </Button>
    </form>
  );
}
