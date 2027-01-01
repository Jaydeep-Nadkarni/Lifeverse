import { Dumbbell, History, House, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button, ErrorText, FIELD } from '../components/ui.jsx';
import { Select } from '../fields/Select.jsx';
import { ExerciseLine } from '../gym/ExerciseLine.jsx';
import { useAction } from '../lib/use-action.js';

const UNITS = ['reps', 'sets', 'kg', 'min', 'sec', 'km'];
const PLACE =
  'flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl bg-raised font-extrabold transition hover:bg-line disabled:opacity-60';

function Exercises({ goal, save, busy }) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('reps');
  const [notes, setNotes] = useState('');
  const { exercises } = goal.record;
  const typed = name.trim().toLowerCase();
  const matches = (goal.recent ?? [])
    .filter((one) => typed && one.name.toLowerCase().includes(typed) && one.name !== name)
    .slice(0, 5);
  const keep = (next) => save({ place: 'gym', exercises: next });

  async function add(event) {
    event.preventDefault();
    const exercise = {
      name: name.trim(),
      quantity: Number(quantity),
      unit,
      ...(notes.trim() && { notes: notes.trim() }),
    };
    if (!(await keep([...exercises, exercise]))) return;
    setName('');
    setQuantity('');
    setNotes('');
  }

  return (
    <>
      {exercises.length > 0 && (
        <ul aria-label="Done at the gym" className="flex flex-col gap-1.5">
          {exercises.map((exercise, index) => (
            <li
              key={index}
              className="flex items-center gap-2 rounded-xl bg-raised py-1.5 pr-1 pl-4"
            >
              <ExerciseLine exercise={exercise} />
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
      <form onSubmit={add} className="grid grid-cols-2 gap-2">
        <input
          required
          maxLength={40}
          autoComplete="off"
          aria-label="Exercise"
          placeholder="Exercise"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={`${FIELD} col-span-2`}
        />
        {/* Names from earlier days, offered only while typing. */}
        {matches.length > 0 && (
          <div role="group" aria-label="From earlier" className="col-span-2 flex flex-wrap gap-2">
            {matches.map((one) => (
              <button
                key={one.name}
                type="button"
                onClick={() => setName(one.name)}
                className="min-h-9 rounded-full bg-raised px-3.5 text-sm font-bold text-muted transition hover:text-paper"
              >
                {one.name}
              </button>
            ))}
          </div>
        )}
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
        <Select
          hideLabel
          label="Unit"
          options={UNITS.map((option) => ({ value: option, label: option }))}
          value={unit}
          onChange={setUnit}
        />
        <input
          maxLength={200}
          aria-label="Notes"
          placeholder="Notes, e.g. I lifted 50 kg today"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className={`${FIELD} col-span-2`}
        />
        <Button type="submit" disabled={busy || !name.trim()} className="col-span-2">
          Add
        </Button>
      </form>
      <Link
        to="/gym"
        className="flex min-h-9 items-center gap-2 self-start text-sm font-extrabold text-star underline"
      >
        <History aria-hidden="true" className="size-4" />
        Gym history
      </Link>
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
