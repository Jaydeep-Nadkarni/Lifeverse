import { useState } from 'react';
import { PILLARS } from '../lib/options.js';

const FIELD = 'rounded-md border border-slate-300 bg-white px-3 py-2 font-normal';
const LABEL = 'flex flex-col gap-1 text-sm font-medium';
const NEW_TASK = { title: '', notes: '', pillar: null, dueDate: null };

export function TaskForm({ task = NEW_TASK, onSubmit, onCancel }) {
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [pillar, setPillar] = useState(task.pillar ?? '');
  const [dueDate, setDueDate] = useState(task.dueDate ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit({ title, notes, pillar: pillar || null, dueDate: dueDate || null });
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
        Task
        <input
          required
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className={FIELD}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={LABEL}>
          Due date
          <input
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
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
            <option value="">None</option>
            {PILLARS.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className={LABEL}>
        Notes
        <textarea
          rows={3}
          maxLength={5000}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className={FIELD}
        />
      </label>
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
          {saving ? 'Saving…' : 'Save task'}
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
