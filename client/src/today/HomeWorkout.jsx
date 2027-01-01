import { Check, House, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Button, ErrorText, FIELD, Hint } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';

const LINK = 'min-h-9 text-sm font-extrabold text-muted underline hover:text-paper';

function Exercise({ exercise, value, onChange }) {
  const { name, sets, amount, unit, how } = exercise;
  const goal = sets * amount;
  const reached = Number(value) >= goal;
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-raised py-2.5 pr-2.5 pl-4">
      <div className="min-w-0 flex-1">
        <p className="leading-tight font-extrabold break-words">{name}</p>
        <p className="text-sm font-bold text-star">
          {amount} {unit} × {sets}
        </p>
        {how && <p className="text-sm text-muted">{how}</p>}
      </div>
      <label className="w-20 shrink-0 text-center text-xs font-bold text-muted">
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={10000}
          step={1}
          placeholder="0"
          aria-label={`${name}: how many ${unit} you did`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={`${FIELD} w-full px-1 text-center`}
        />
        of {goal}
      </label>
      <button
        type="button"
        aria-label={`${name}: did all ${goal}`}
        aria-pressed={reached}
        onClick={() => onChange(reached ? '' : String(goal))}
        className={`grid size-11 shrink-0 place-items-center rounded-xl transition ${reached ? 'bg-star text-ink' : 'bg-panel text-muted hover:bg-line'}`}
      >
        <Check aria-hidden="true" className="size-5" strokeWidth={3} />
      </button>
    </li>
  );
}

const toText = ({ done }) => (done > 0 ? String(done) : '');

function Entries({ workout, isToday, actions, run, busy }) {
  const [texts, setTexts] = useState(() => workout.exercises.map(toText));
  const isSaved = workout.exercises.every((exercise, index) => toText(exercise) === texts[index]);
  const { status } = workout;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run(() => actions.saveWorkout(texts.map(Number)));
      }}
      className="flex flex-col gap-3"
    >
      <ul aria-label="Exercises at home" className="flex flex-col gap-2">
        {workout.exercises.map((exercise, index) => (
          <Exercise
            key={exercise.name}
            exercise={exercise}
            value={texts[index]}
            onChange={(text) => setTexts(texts.with(index, text))}
          />
        ))}
      </ul>
      <Button type="submit" disabled={busy || isSaved}>
        {isSaved && status ? 'Saved' : 'Save what I did'}
      </Button>
      {status === 'completed' && <p className="font-bold text-star">All done. Strong work.</p>}
      {status === 'partial' && <p className="font-bold">Good. Every one of these counts.</p>}
      {!status && (
        <p className="flex flex-wrap gap-x-4">
          {isToday && (
            <button
              type="button"
              disabled={busy}
              onClick={() => run(actions.planWorkout)}
              className={LINK}
            >
              Other exercises
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => run(actions.removeWorkout)}
            className={LINK}
          >
            Not today
          </button>
        </p>
      )}
    </form>
  );
}

// More than the push-ups and squats, for who wants it. Nothing is missed without it.
export function HomeWorkout({ workout, isToday, actions }) {
  const { busy, error, run } = useAction();
  if (!workout && !isToday) return null;
  return (
    <li className="flex flex-col gap-3 py-4" aria-label="Home workout">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-full bg-health/15 text-health"
        >
          <House className="size-5" strokeWidth={2.5} />
        </span>
        <p className="min-w-0 flex-1 text-lg leading-tight font-extrabold">
          {workout ? 'Home workout' : 'Want a dedicated home workout today?'}
        </p>
      </div>
      {workout ? (
        <Entries
          // A new plan, or what was saved, starts the fields again.
          key={workout.exercises.map(({ name, done }) => `${name}${done}`).join()}
          workout={workout}
          isToday={isToday}
          actions={actions}
          run={run}
          busy={busy}
        />
      ) : (
        <>
          <Button
            variant="secondary"
            icon={Sparkles}
            disabled={busy}
            onClick={() => run(actions.planWorkout)}
          >
            {busy ? 'Choosing your exercises…' : 'Yes, make me one'}
          </Button>
          <Hint>Exercises that fit you, without any equipment.</Hint>
        </>
      )}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}
