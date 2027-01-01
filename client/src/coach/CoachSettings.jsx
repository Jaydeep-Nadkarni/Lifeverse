import { useState } from 'react';
import { Switch } from '../components/Switch.jsx';
import { Button, Card, ErrorText, Hint, Segments } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';

const TONES = [
  { value: 'gentle', label: 'Gentle' },
  { value: 'cheerful', label: 'Cheerful' },
  { value: 'direct', label: 'Direct' },
];
const RULES = [
  {
    key: 'autoGoals',
    label: 'Set and adjust goals by itself',
    hint: 'It also writes down progress you tell it about. A jump of more than half, or a new total to save up, always waits for your yes.',
  },
  {
    key: 'autoTasks',
    label: 'Add, move and complete tasks by itself',
    hint: 'At most 14 days ahead. It never moves tasks with a set time.',
  },
  {
    key: 'enabled',
    label: 'Coach is on',
    hint: 'When off, nothing is sent to the AI, and tasks get no difficulty.',
  },
];

function ClearChat({ disabled, onClear }) {
  const [asking, setAsking] = useState(false);
  const { busy, error, run } = useAction();
  return (
    <div className="flex flex-col items-start gap-2 border-t border-line pt-4">
      {asking ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-bold">Delete the whole conversation for good?</p>
          <Button
            variant="danger"
            size="sm"
            disabled={busy}
            onClick={async () => {
              if (await run(onClear)) setAsking(false);
            }}
          >
            Delete
          </Button>
          <Button variant="quiet" size="sm" onClick={() => setAsking(false)}>
            Keep
          </Button>
        </div>
      ) : (
        <Button variant="secondary" size="sm" disabled={disabled} onClick={() => setAsking(true)}>
          Clear conversation…
        </Button>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function CoachSettings({ settings, hasMessages, onChange, onClear }) {
  const { busy, error, run } = useAction();
  const change = (changes) => run(() => onChange(changes));
  return (
    <>
      <Card aria-label="How the Coach talks" className="flex flex-col gap-3">
        <h2 className="text-lg font-extrabold">How it talks</h2>
        <Segments
          label="Tone"
          options={TONES}
          value={settings.tone}
          disabled={busy}
          onChange={(tone) => change({ tone })}
        />
      </Card>
      <Card aria-label="Coach settings" className="flex flex-col gap-4">
        <h2 className="text-lg font-extrabold">What the Coach may do</h2>
        {RULES.map(({ key, label, hint }) => (
          <Switch
            key={key}
            label={label}
            hint={hint}
            checked={settings[key]}
            disabled={busy}
            onChange={(on) => change({ [key]: on })}
          />
        ))}
        <Hint>
          At most 15 changes a day happen without asking, and you can undo each one. Deleting always
          waits for your yes. The Coach can never spend coins or change your Reels limit.
        </Hint>
        <ErrorText>{error}</ErrorText>
        <ClearChat disabled={!hasMessages} onClear={onClear} />
      </Card>
    </>
  );
}
