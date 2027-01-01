import { Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../components/ui.jsx';
import { formatClock, fromTimeText, toTimeText } from '../lib/time.js';
import { PopupField } from './Popup.jsx';

const pad = (number) => String(number).padStart(2, '0');
const count = (length, from = 0) => Array.from({ length }, (_, index) => index + from);
// Whether the user's country writes 9:30 PM or 21:30.
const hasHalves = () =>
  new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).resolvedOptions().hour12 === true;

function Column({ label, options, value, write = pad, onChange }) {
  const list = useRef(null);
  useEffect(() => {
    list.current.querySelector('[aria-pressed="true"]')?.scrollIntoView?.({ block: 'center' });
  }, []);
  return (
    <div
      ref={list}
      role="group"
      aria-label={label}
      className="flex h-56 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain px-1 [scrollbar-width:none]"
    >
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={`min-h-11 shrink-0 rounded-xl text-lg transition ${
            option === value ? 'bg-star font-extrabold text-ink' : 'font-semibold hover:bg-raised'
          }`}
        >
          {write(option)}
        </button>
      ))}
    </div>
  );
}

function Clockwork({ value, onChoose, onClear }) {
  const [minutes, setMinutes] = useState(() => fromTimeText(value || '09:00'));
  const [halves] = useState(hasHalves);
  const hour = Math.floor(minutes / 60);
  const isLate = hour >= 12;
  const set = (nextHour, minute = minutes % 60) => setMinutes(nextHour * 60 + minute);
  return (
    <div className="flex w-full flex-col gap-3 sm:w-72">
      <div className="flex gap-1">
        {halves ? (
          <Column
            label="Hour"
            options={[12, ...count(11, 1)]}
            value={hour % 12 || 12}
            write={String}
            onChange={(next) => set((next % 12) + (isLate ? 12 : 0))}
          />
        ) : (
          <Column label="Hour" options={count(24)} value={hour} onChange={(next) => set(next)} />
        )}
        <Column
          label="Minute"
          options={count(60)}
          value={minutes % 60}
          onChange={(next) => set(hour, next)}
        />
        {halves && (
          <Column
            label="Half of the day"
            options={['AM', 'PM']}
            value={isLate ? 'PM' : 'AM'}
            write={String}
            onChange={(next) => set((hour % 12) + (next === 'PM' ? 12 : 0))}
          />
        )}
      </div>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={() => onChoose(toTimeText(minutes))}>
          Set {formatClock(minutes)}
        </Button>
        {onClear && (
          <Button variant="quiet" onClick={onClear}>
            Clear
          </Button>
        )}
      </div>
    </div>
  );
}

// `value` is like "09:30", or empty. With `optional` it can be emptied again.
export function TimeField({ value, onChange, optional = false, ...field }) {
  return (
    <PopupField
      {...field}
      icon={Clock}
      placeholder="Choose a time"
      text={value && formatClock(fromTimeText(value))}
    >
      {(close) => {
        const choose = (next) => {
          onChange(next);
          close();
        };
        return (
          <Clockwork
            value={value}
            onChoose={choose}
            onClear={optional && value ? () => choose('') : undefined}
          />
        );
      }}
    </PopupField>
  );
}
