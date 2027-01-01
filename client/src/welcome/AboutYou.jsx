import { useState } from 'react';
import { Button, Card, ErrorText, FIELD, Hint, LABEL, Segments } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';
import { useResource } from '../lib/use-resource.js';
import { fromKg, toKg } from '../lib/weight.js';
import { BirthField, GenderField } from '../profile/AboutFields.jsx';
import { HeightField } from '../profile/HeightField.jsx';

const UNITS = [
  { value: 'kg', label: 'cm and kg' },
  { value: 'lb', label: 'feet and lb' },
];

// Starts with what is already known. Nothing has to be filled in.
export function AboutYou({ user, request, onSave, onDone }) {
  const [birthDate, setBirthDate] = useState(user.birthDate);
  const [gender, setGender] = useState(user.gender);
  const [weightUnit, setWeightUnit] = useState(user.weightUnit);
  const [heightCm, setHeightCm] = useState(user.heightCm);
  const [typed, setTyped] = useState(null); // The weight, once it was edited.
  const { state } = useResource(request, '/weight?days=30');
  const { busy, error, run } = useAction();

  const known = state.data?.current;
  const weight = typed ?? (known ? String(fromKg(known.kg, weightUnit)) : '');

  async function save() {
    if (typed) {
      const { today } = state.data ?? (await request('/weight?days=30'));
      const body = { kg: toKg(Number(typed), weightUnit) };
      await request(`/weight/${today}`, { method: 'PUT', body });
    }
    await onSave({ birthDate, gender, weightUnit, heightCm });
  }

  return (
    <Card
      as="form"
      aria-label="About you"
      onSubmit={async (event) => {
        event.preventDefault();
        if (await run(save)) onDone();
      }}
      className="flex w-full animate-pop flex-col gap-5"
    >
      <div className="text-center">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Welcome to LIFEVERSE</h1>
        <p className="mt-2 font-semibold text-muted">
          A few things about you. Leave out what you don’t want to share.
        </p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <BirthField value={birthDate} onChange={setBirthDate} />
        <GenderField value={gender} onChange={setGender} />
      </div>
      <Segments
        label="Units"
        options={UNITS}
        value={weightUnit}
        onChange={(unit) => {
          setWeightUnit(unit);
          // The same weight in the other unit.
          if (typed) setTyped(String(fromKg(toKg(Number(typed), weightUnit), unit)));
        }}
      />
      <div className="grid grid-cols-2 gap-5">
        <div className={weightUnit === 'lb' ? 'col-span-2' : undefined}>
          <HeightField
            key={weightUnit}
            cm={heightCm}
            weightUnit={weightUnit}
            onChange={setHeightCm}
          />
        </div>
        <label className={LABEL}>
          Weight
          <span className="relative block">
            <input
              type="number"
              inputMode="decimal"
              min={fromKg(20, weightUnit)}
              max={fromKg(400, weightUnit)}
              step="0.1"
              value={weight}
              onChange={(event) => setTyped(event.target.value)}
              className={`${FIELD} pr-12 text-base`}
            />
            <span
              aria-hidden="true"
              className="absolute inset-y-0 right-4 flex items-center text-muted"
            >
              {weightUnit}
            </span>
          </span>
        </label>
      </div>
      <Hint>You can change all of this later.</Hint>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" disabled={busy} className="min-h-13 w-full text-lg">
        {busy ? 'Saving…' : 'Continue'}
      </Button>
    </Card>
  );
}
