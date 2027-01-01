import { useState } from 'react';
import { Card, ErrorText, FIELD, FormActions, LABEL, PillarSelect } from '../components/ui.jsx';

const NEW_TASK = { title: '', notes: '', pillar: null, dueDate: null, dueTime: null };

export function TaskForm({ task = NEW_TASK, onSubmit, onCancel }) {
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [pillar, setPillar] = useState(task.pillar ?? '');
  const [dueDate, setDueDate] = useState(task.dueDate ?? '');
  const [dueTime, setDueTime] = useState(task.dueTime ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        title,
        notes,
        pillar: pillar || null,
        dueDate: dueDate || null,
        dueTime: (dueDate && dueTime) || null,
      });
    } catch (failure) {
      setError(failure.message);
      setSaving(false);
    }
  }

  return (
    <Card as="form" onSubmit={handleSubmit} className="flex animate-pop flex-col gap-4">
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
      <div className="grid gap-4 sm:grid-cols-3">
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
          Time
          <input
            type="time"
            value={dueDate && dueTime}
            disabled={!dueDate}
            onChange={(event) => setDueTime(event.target.value)}
            className={`${FIELD} disabled:opacity-50`}
          />
        </label>
        <PillarSelect optional value={pillar} onChange={setPillar} />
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
      <ErrorText>{error}</ErrorText>
      <FormActions
        saving={saving}
        disabled={!title.trim()}
        submitLabel="Save task"
        onCancel={onCancel}
      />
    </Card>
  );
}
