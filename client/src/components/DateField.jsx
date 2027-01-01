import { formatDate } from '../lib/dates.js';
import { FIELD } from './ui.jsx';

// Browsers write a date the way of the computer's country. This one always reads 04-01-2027.
export function DateField({ value, onChange, ...rest }) {
  return (
    <span className="relative block">
      <input
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onClick={(event) => event.currentTarget.showPicker?.()}
        className={`${FIELD} w-full [&::-webkit-datetime-edit]:opacity-0`}
        {...rest}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-4 flex items-center ${value ? '' : 'text-muted'}`}
      >
        {value ? formatDate(value) : 'dd-mm-yyyy'}
      </span>
    </span>
  );
}
