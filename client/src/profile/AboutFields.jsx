import { DateField } from '../fields/DateField.jsx';
import { Select } from '../fields/Select.jsx';
import { todayHere } from '../lib/dates.js';

const GENDERS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
  { value: 'unsaid', label: 'Rather not say' },
];

// Both give back null when they are empty.
export const BirthField = ({ value, onChange }) => (
  <DateField
    label="Date of birth"
    min="1900-01-01"
    max={todayHere()}
    start="2005-01-01"
    value={value ?? ''}
    onChange={(date) => onChange(date || null)}
  />
);

export const GenderField = ({ value, onChange }) => (
  <Select label="Gender" options={GENDERS} value={value} onChange={onChange} />
);
