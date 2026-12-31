import { useState } from 'react';
import { DAYS, PILLARS } from '../lib/options.js';

const FIELD = 'rounded-md border border-slate-300 bg-white px-3 py-2 font-normal';
const LABEL = 'flex flex-col gap-1 text-sm font-medium';

const NEW_HABIT = {
  pillar: 'health',
  title: '',
  schedule: { daysOfWeek: DAYS.map((day) => day.id) },
  target: { value: 1, unit: 'times' },
};

export function HabitForm({ habit = NEW_HABIT, onSubmit, onCancel }) {
  const [title, setTitle] = useState(habit.title);
  const [pillar, setPillar] = useState(habit.pillar);
  const [days, setDays] = useState(habit.schedule.daysOfWeek);
  const [value, setValue] = useState(String(habit.target.value));
  const [unit, setUnit] = useState(habit.target.unit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  function toggleDay(id) {
    setDays((current) =>
      current.includes(id) ? current.filter((day) => day !== id) : [...current, id],
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (days.length === 0) {
      setError('Choose at least one day.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const target = { value: Number(value), unit };
      await onSubmit({ title, pillar, schedule: { daysOfWeek: days }, target });
    } catch (failure) {
      setError(failure.message);
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-lg border border-slate-200 p-4"
    >
      <label className={LABEL}>
        Habit
        <input
          required
          maxLength={120}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className={FIELD}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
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
        <label className={LABEL}>
          Daily target
          <input
            type="number"
            required
            min="0.01"
            max="100000"
            step="any"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className={FIELD}
          />
        </label>
        <label className={LABEL}>
          Unit
          <input
            required
            maxLength={20}
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
            className={FIELD}
          />
        </label>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Days</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {DAYS.map(({ id, short, name }) => (
            <label key={id} className="flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                aria-label={name}
                checked={days.includes(id)}
                onChange={() => toggleDay(id)}
              />
              {short}
            </label>
          ))}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving || !title.trim()}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save habit'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md px-4 py-2 text-sm font-medium hover:bg-slate-100"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
