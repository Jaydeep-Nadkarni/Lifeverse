import { useState } from 'react';
import { Button, ErrorText, FIELD } from '../components/ui.jsx';

export function SubtaskForm({ parentTitle, onAdd, onClose }) {
  // Identifies one new subtask, so sending it again after a lost reply cannot create a copy.
  const [clientId, setClientId] = useState(() => crypto.randomUUID());
  const [title, setTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onAdd({ title, clientId });
      setTitle('');
      setClientId(crypto.randomUUID());
    } catch (failure) {
      setError(failure.message);
    }
    setSaving(false);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2 py-2">
      <input
        autoFocus
        required
        maxLength={200}
        aria-label={`New subtask of ${parentTitle}`}
        placeholder="Next small step"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        className={`${FIELD} max-w-sm flex-1`}
      />
      <Button type="submit" size="sm" disabled={saving || !title.trim()}>
        Add
      </Button>
      <Button variant="quiet" size="sm" onClick={onClose}>
        Close
      </Button>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
