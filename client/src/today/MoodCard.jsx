import { useState } from 'react';
import { Button, Card, ErrorText, FIELD, Hint } from '../components/ui.jsx';
import { MOODS } from '../lib/moods.js';
import { useAction } from '../lib/use-action.js';

// How the day felt. `entry` is null until something is chosen.
export function MoodCard({ entry, isToday, onSave, onClear }) {
  const [note, setNote] = useState(entry?.note ?? '');
  const { busy, error, run } = useAction();
  const save = (mood) => run(() => onSave({ mood, note }));

  return (
    <Card aria-label="Mood" className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-extrabold">
          {isToday ? 'How is your day?' : 'How was this day?'}
        </h2>
        <Hint>Only for you. The Coach never sees this.</Hint>
      </div>
      <div role="group" aria-label="Mood" className="grid grid-cols-5 gap-2">
        {MOODS.map(({ value, name, icon: Icon }) => (
          <button
            key={value}
            type="button"
            aria-pressed={entry?.mood === value}
            disabled={busy}
            onClick={() => save(value)}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl text-xs font-extrabold transition ${
              entry?.mood === value ? 'bg-star text-ink' : 'bg-raised text-muted hover:text-paper'
            }`}
          >
            <Icon aria-hidden="true" className="size-6" strokeWidth={2.25} />
            {name}
          </button>
        ))}
      </div>
      {entry && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save(entry.mood);
          }}
          className="flex flex-col gap-3"
        >
          <textarea
            rows={2}
            maxLength={1000}
            aria-label="Note"
            placeholder="A few words about it, if you like"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className={FIELD}
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={busy || note.trim() === entry.note}>
              Save note
            </Button>
            <Button
              variant="quiet"
              size="sm"
              disabled={busy}
              onClick={async () => (await run(onClear)) && setNote('')}
            >
              Remove
            </Button>
          </div>
        </form>
      )}
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
