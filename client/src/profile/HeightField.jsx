import { useState } from 'react';
import { FIELD } from '../components/ui.jsx';
import { fromFeet, toFeet } from '../lib/height.js';

const Part = ({ name, unit, ...input }) => (
  <label className="relative block min-w-0 flex-1">
    <input
      type="number"
      inputMode="numeric"
      step={1}
      aria-label={name}
      className={`${FIELD} pr-12 text-base`}
      {...input}
    />
    <span aria-hidden="true" className="absolute inset-y-0 right-4 flex items-center text-muted">
      {unit}
    </span>
  </label>
);

// Gives back centimetres, or null when it is empty.
export function HeightField({ cm, weightUnit, onChange }) {
  const inFeet = weightUnit === 'lb';
  const [text, setText] = useState(() => {
    if (cm === null) return { cm: '', feet: '', inches: '' };
    const { feet, inches } = toFeet(cm);
    return { cm: String(Math.round(cm)), feet: String(feet), inches: String(inches) };
  });
  const edit = (part) => (event) => {
    const next = { ...text, [part]: event.target.value };
    setText(next);
    if (inFeet) {
      const isEmpty = next.feet === '' && next.inches === '';
      onChange(isEmpty ? null : fromFeet(Number(next.feet), Number(next.inches)));
    } else {
      onChange(next.cm === '' ? null : Number(next.cm));
    }
  };
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-bold">Height</legend>
      <div className="flex gap-2">
        {inFeet ? (
          <>
            <Part name="Feet" unit="ft" min={2} max={8} value={text.feet} onChange={edit('feet')} />
            <Part
              name="Inches"
              unit="in"
              min={0}
              max={11}
              value={text.inches}
              onChange={edit('inches')}
            />
          </>
        ) : (
          <Part
            name="Height in cm"
            unit="cm"
            min={50}
            max={260}
            value={text.cm}
            onChange={edit('cm')}
          />
        )}
      </div>
    </fieldset>
  );
}
