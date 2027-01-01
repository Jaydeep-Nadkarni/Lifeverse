import { Scale } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button, Card, ErrorText, FIELD, Hint } from '../components/ui.jsx';
import { formatDate } from '../lib/dates.js';
import { useAction } from '../lib/use-action.js';
import { useResource } from '../lib/use-resource.js';
import { formatWeight, fromKg, toKg } from '../lib/weight.js';

export function WeightCard({ request, localDate, unit }) {
  const { state, reload } = useResource(request, '/weight?days=30');
  const [text, setText] = useState('');
  const { busy, error, run } = useAction();
  if (state.status !== 'ready') return null; // Only an extra here. The Growth page says what failed.

  const { current, days } = state.data;
  const shown = days.find((day) => day.localDate === localDate);
  async function save(event) {
    event.preventDefault();
    const body = { kg: toKg(Number(text), unit) };
    if (await run(() => request(`/weight/${localDate}`, { method: 'PUT', body }))) {
      setText('');
      reload();
    }
  }
  return (
    <Card aria-label="Weight" className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 place-items-center rounded-xl bg-raised text-muted"
        >
          <Scale className="size-5" strokeWidth={2.5} />
        </span>
        <h2 className="text-xl font-extrabold">Weight</h2>
        {shown && (
          <p className="ml-auto text-xl font-extrabold tabular-nums">
            {formatWeight(shown.kg, unit)}
          </p>
        )}
      </div>
      <form onSubmit={save} className="flex gap-2">
        <input
          type="number"
          inputMode="decimal"
          required
          min={fromKg(20, unit)}
          max={fromKg(400, unit)}
          step="0.1"
          aria-label={`Weight in ${unit}`}
          placeholder={shown ? String(fromKg(shown.kg, unit)) : unit}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className={FIELD}
        />
        <Button type="submit" variant="secondary" disabled={busy || !text}>
          Save
        </Button>
      </form>
      <ErrorText>{error}</ErrorText>
      <Hint>
        {current && shown && !shown.measured
          ? 'Same as the last time you entered it. '
          : !current
            ? 'Enter it once. It stays the same until you change it. '
            : `Entered for ${formatDate(localDate)}. `}
        <Link to="/progress" className="font-extrabold underline">
          See how it changes
        </Link>
      </Hint>
    </Card>
  );
}
