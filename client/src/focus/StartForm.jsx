import { useState } from 'react';
import { PILLARS } from '../lib/options.js';

const PRESETS = [15, 25, 45, 60];
const FIELD = 'rounded-md border border-slate-300 bg-white px-3 py-2 font-normal';
const LABEL = 'flex flex-col gap-1 text-sm font-medium';

export function StartForm({ onStart }) {
  const [pillar, setPillar] = useState('career');
  const [minutes, setMinutes] = useState('25');
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setStarting(true);
    setError(null);
    try {
      await onStart({ pillar, plannedMinutes: Number(minutes) });
    } catch (failure) {
      setError(failure.message);
      setStarting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-lg border border-slate-200 p-4"
    >
      <div role="group" aria-label="Length" className="flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            aria-pressed={Number(minutes) === preset}
            onClick={() => setMinutes(String(preset))}
            className={`rounded-md border px-3 py-1.5 text-sm font-medium ${
              Number(minutes) === preset
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 hover:bg-slate-50'
            }`}
          >
            {preset} min
          </button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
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
        <label className={LABEL}>
          Pillar
          <select
            value={pillar}
            onChange={(event) => setPillar(event.target.value)}
            className={FIELD}
          >
            {PILLARS.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={starting}
        className="self-start rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {starting ? 'Starting…' : 'Start focus'}
      </button>
    </form>
  );
}
