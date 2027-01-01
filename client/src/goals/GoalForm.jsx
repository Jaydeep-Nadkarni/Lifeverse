import { useState } from 'react';
import { Card, ErrorText, FIELD, FormActions, LABEL, PillarSelect } from '../components/ui.jsx';
import { DAYS } from '../lib/options.js';
import { useAction } from '../lib/use-action.js';
import { EXERCISES, GROWING, KINDS } from './kinds.js';

const NEW_GOAL = {
  pillar: 'health',
  title: '',
  kind: 'check',
  exercise: null,
  schedule: { daysOfWeek: DAYS.map((day) => day.id), timesPerWeek: null },
  target: { value: 1, unit: 'times' },
  grows: false,
  private: false,
};

function Switch({ label, hint, checked, onChange }) {
  return (
    <label className="flex items-start gap-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-5 shrink-0 accent-star"
      />
      <span>
        <span className="font-extrabold">{label}</span>
        <span className="block text-sm font-semibold text-muted">{hint}</span>
      </span>
    </label>
  );
}

function Schedule({ days, often, onDays, onOften }) {
  const toggle = (id) =>
    onDays(days.includes(id) ? days.filter((day) => day !== id) : [...days, id]);
  return (
    <div className="flex flex-col gap-3">
      <label className={LABEL}>
        How often
        <select value={often} onChange={(event) => onOften(event.target.value)} className={FIELD}>
          <option value="">On these days</option>
          {[1, 2, 3, 4, 5, 6].map((times) => (
            <option key={times} value={times}>
              {times === 1 ? 'Once a week, any day' : `${times} times a week, any days`}
            </option>
          ))}
        </select>
      </label>
      {!often && (
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">Days</legend>
          {DAYS.map(({ id, short, name }) => (
            <label
              key={id}
              className="grid h-11 min-w-12 place-items-center rounded-xl bg-raised px-2 text-sm font-extrabold text-muted transition has-checked:bg-paper has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-star"
            >
              <input
                type="checkbox"
                aria-label={name}
                checked={days.includes(id)}
                onChange={() => toggle(id)}
                className="sr-only"
              />
              {short}
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}

export function GoalForm({ goal, onSubmit, onCancel }) {
  const start = goal ?? NEW_GOAL;
  const [title, setTitle] = useState(start.title);
  const [pillar, setPillar] = useState(start.pillar);
  const [kind, setKind] = useState(start.kind);
  const [exercise, setExercise] = useState(start.exercise ?? 'push_up');
  const [days, setDays] = useState(start.schedule.daysOfWeek);
  const [often, setOften] = useState(String(start.schedule.timesPerWeek ?? ''));
  const [value, setValue] = useState(String(start.target.value));
  const [unit, setUnit] = useState(start.target.unit);
  const [grows, setGrows] = useState(start.grows);
  const [hidden, setHidden] = useState(start.private);
  const [daysMissing, setDaysMissing] = useState(false);
  const { busy, error, run } = useAction();

  function chooseKind(id) {
    const next = KINDS.find((option) => option.id === id);
    setKind(id);
    setValue(String(next.value));
    setUnit(id === 'camera' ? EXERCISES.find((option) => option.id === exercise).unit : next.unit);
  }

  function handleSubmit(event) {
    event.preventDefault();
    setDaysMissing(days.length === 0);
    if (days.length === 0) return;
    const changes = {
      title,
      pillar,
      schedule: { daysOfWeek: days, timesPerWeek: Number(often) || null },
      target: { value: Number(value), unit },
      grows: grows && GROWING.includes(kind),
      private: hidden,
    };
    const fixed = { kind, ...(kind === 'camera' && { exercise }) };
    run(() => onSubmit(goal ? changes : { ...changes, ...fixed }));
  }

  return (
    <Card as="form" onSubmit={handleSubmit} className="flex animate-pop flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <label className={LABEL}>
          Goal
          <input
            required
            maxLength={120}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className={FIELD}
          />
        </label>
        <PillarSelect value={pillar} onChange={setPillar} />
      </div>
      {!goal && (
        <div className="flex flex-col gap-1.5">
          <label className={LABEL}>
            How it is measured
            <select value={kind} onChange={(event) => chooseKind(event.target.value)} className={FIELD}>
              {KINDS.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <p className="text-sm font-semibold text-muted">
            {KINDS.find(({ id }) => id === kind).hint}
          </p>
        </div>
      )}
      {!goal && kind === 'camera' && (
        <label className={LABEL}>
          Exercise
          <select
            value={exercise}
            onChange={(event) => {
              setExercise(event.target.value);
              setUnit(EXERCISES.find(({ id }) => id === event.target.value).unit);
            }}
            className={FIELD}
          >
            {EXERCISES.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      {kind !== 'sessions' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={LABEL}>
            {kind === 'amount' ? 'Total to reach' : 'Target per day'}
            <input
              type="number"
              required
              min="0.01"
              max="1000000000"
              step="any"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              className={FIELD}
            />
          </label>
          <label className={LABEL}>
            Unit
            <input
              required
              maxLength={20}
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
              className={FIELD}
            />
          </label>
        </div>
      )}
      <Schedule days={days} often={often} onDays={setDays} onOften={setOften} />
      {GROWING.includes(kind) && (
        <Switch
          label="Grow by 1%"
          hint="Every day you reach the target, the next one gets 1% bigger, up to three times the start."
          checked={grows}
          onChange={setGrows}
        />
      )}
      <Switch
        label="Private"
        hint="The Coach never sees this goal, and nothing about it is sent to the AI service."
        checked={hidden}
        onChange={setHidden}
      />
      <ErrorText>{daysMissing ? 'Choose at least one day.' : error}</ErrorText>
      <FormActions
        saving={busy}
        disabled={!title.trim()}
        submitLabel="Save goal"
        onCancel={onCancel}
      />
    </Card>
  );
}
