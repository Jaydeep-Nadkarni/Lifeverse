import { Dumbbell, House, X } from 'lucide-react';
import { useState } from 'react';
import { Button, ErrorText, FIELD } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';

const UNITS = ['reps', 'sets', 'min', 'km'];
const COMMON = [
  { name: 'Bench press', quantity: 30, unit: 'reps' },
  { name: 'Squats', quantity: 30, unit: 'reps' },
  { name: 'Deadlift', quantity: 20, unit: 'reps' },
  { name: 'Lat pulldown', quantity: 30, unit: 'reps' },
  { name: 'Shoulder press', quantity: 30, unit: 'reps' },
  { name: 'Biceps curls', quantity: 30, unit: 'reps' },
  { name: 'Treadmill', quantity: 20, unit: 'min' },
];
const SHOWN = 8;
const PLACE =
  'flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl bg-raised font-extrabold transition hover:bg-line disabled:opacity-60';

const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

// What was done last time comes first, with the same quantity.
function suggestionsFor({ record, recent = [] }) {
  const done = record.exercises;
  const own = new Set(recent.map(({ name }) => name.toLowerCase()));
  return [...recent, ...COMMON.filter(({ name }) => !own.has(name.toLowerCase()))]
    .filter(({ name }) => !done.some((exercise) => sameName(exercise.name, name)))
    .slice(0, SHOWN);
}

function Exercises({ goal, save, busy }) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('reps');
  const { exercises } = goal.record;
  const keep = (next) => save({ place: 'gym', exercises: next });

  async function add(event) {
    event.preventDefault();
    const exercise = { name: name.trim(), quantity: Number(quantity), unit };
    if (!(await keep([...exercises, exercise]))) return;
    setName('');
    setQuantity('');
  }

  return (
    <>
      {exercises.length > 0 && (
        <ul aria-label="Done at the gym" className="flex flex-col gap-1.5">
          {exercises.map((exercise, index) => (
            <li
              key={index}
              className="flex items-center gap-2 rounded-xl bg-raised py-1 pr-1 pl-4 font-bold"
            >
              <span className="min-w-0 flex-1 break-words">{exercise.name}</span>
              <span className="text-muted tabular-nums">
                {exercise.quantity.toLocaleString()} {exercise.unit}
              </span>
              <Button
                variant="quiet"
                size="icon"
                icon={X}
                disabled={busy}
                aria-label={`Remove ${exercise.name}`}
                onClick={() => keep(exercises.filter((_, other) => other !== index))}
              />
            </li>
          ))}
        </ul>
      )}
      <p className="font-extrabold">{exercises.length > 0 ? 'What else?' : 'What did you do?'}</p>
      <div role="group" aria-label="Exercises" className="flex flex-wrap gap-1.5">
        {suggestionsFor(goal).map((exercise) => (
          <button
            key={exercise.name}
            type="button"
            onClick={() => {
              setName(exercise.name);
              setQuantity(String(exercise.quantity));
              setUnit(exercise.unit);
            }}
            className="min-h-9 rounded-full bg-raised px-3 text-sm font-bold transition hover:bg-line"
          >
            {exercise.name}
          </button>
        ))}
      </div>
      <form onSubmit={add} className="grid grid-cols-[1fr_auto_auto] gap-2">
        <input
          required
          maxLength={40}
          aria-label="Exercise"
          placeholder="Exercise"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={`${FIELD} col-span-3`}
        />
        <input
          type="number"
          inputMode="decimal"
          required
          min="0.1"
          max="100000"
          step="any"
          aria-label="Quantity"
          placeholder="How much"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          className={FIELD}
        />
        <select
          aria-label="Unit"
          value={unit}
          onChange={(event) => setUnit(event.target.value)}
          className={FIELD}
        >
          {UNITS.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
        <Button type="submit" disabled={busy || !name.trim()}>
          Add
        </Button>
      </form>
    </>
  );
}

// First where, and then at the gym what. At home, the exercises below take over.
export function GymControl({ goal, actions }) {
  const { busy, error, run } = useAction();
  const save = (input) => run(() => actions.save(goal.id, input));
  const { record } = goal;
  const undo = (label) => (
    <button
      type="button"
      disabled={busy}
      onClick={() => run(() => actions.clear(goal.id))}
      className="min-h-9 self-start text-sm font-extrabold text-muted underline hover:text-paper"
    >
      {label}
    </button>
  );

  return (
    <>
      {!record && (
        <div role="group" aria-label="Where do you train?" className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => save({ place: 'gym' })}
            className={PLACE}
          >
            <Dumbbell aria-hidden="true" className="size-6 text-health" />I went to the gym
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => save({ place: 'home' })}
            className={PLACE}
          >
            <House aria-hidden="true" className="size-6 text-health" />
            No gym, at home
          </button>
        </div>
      )}
      {record?.status === 'replaced' && (
        <div className="flex flex-col">
          <p className="font-bold">At home today. Your exercises are right below.</p>
          {undo('I went to the gym after all')}
        </div>
      )}
      {record?.exercises && (
        <>
          <Exercises goal={goal} save={save} busy={busy} />
          {record.exercises.length === 0 && undo('I did not go after all')}
        </>
      )}
      <ErrorText>{error}</ErrorText>
    </>
  );
}
