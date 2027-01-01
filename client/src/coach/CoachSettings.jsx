import { useState } from 'react';
import { Card, ErrorText, Hint } from '../components/ui.jsx';

const RULES = [
  {
    key: 'autoGoals',
    label: 'May set and adjust goals by itself',
    hint: 'It also writes down progress you tell it about. A jump of more than half, or a new total to save up, always waits for your yes.',
  },
  {
    key: 'autoTasks',
    label: 'May add and move tasks by itself',
    hint: 'At most 14 days ahead. Never tasks with a set time.',
  },
  {
    key: 'enabled',
    label: 'Coach is on',
    hint: 'When off, nothing is sent to the language model.',
  },
];

export function CoachSettings({ settings, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function toggle(key) {
    setBusy(true);
    setError(null);
    try {
      await onChange({ [key]: !settings[key] });
    } catch (failure) {
      setError(failure.message);
    }
    setBusy(false);
  }

  return (
    <Card aria-label="Coach settings" className="flex flex-col gap-4">
      <h2 className="text-lg font-extrabold">What the Coach may do</h2>
      {RULES.map(({ key, label, hint }) => (
        <label key={key} className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={settings[key]}
            disabled={busy}
            onChange={() => toggle(key)}
            className="mt-0.5 size-5 shrink-0 accent-star"
          />
          <span>
            <span className="font-extrabold">{label}</span>
            <span className="block text-sm font-semibold text-muted">{hint}</span>
          </span>
        </label>
      ))}
      <Hint>
        At most 15 changes a day happen without asking, and you can undo each one. Deleting always
        waits for your yes. The Coach can never spend coins.
      </Hint>
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
