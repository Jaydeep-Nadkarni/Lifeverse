import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../components/ui.jsx';
import { addDays, describeDay, formatDate, todayHere } from '../lib/dates.js';
import { PopupField } from './Popup.jsx';

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const MONTHS = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2000, index, 1)),
  ),
);
const YEARS_AROUND = 12;
const STEPS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
const pad = (number) => String(number).padStart(2, '0');

// How many days of the week come before the first of the month, from Monday on.
const gapBefore = (month) => (new Date(`${month}-01T00:00:00Z`).getUTCDay() + 6) % 7;
function addMonths(month, count) {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + count);
  return date.toISOString().slice(0, 7);
}
function daysOf(month) {
  const count = Number(addDays(`${addMonths(month, 1)}-01`, -1).slice(8));
  return Array.from({ length: count }, (_, index) => `${month}-${pad(index + 1)}`);
}

// The same height for days, months and years, so that nothing moves.
const BOX = 'min-h-[20.5rem] w-full sm:w-80';
const ARROW =
  'grid size-10 place-items-center rounded-full transition hover:bg-raised disabled:opacity-30';
const cell = (isChosen, isNow) =>
  `transition disabled:opacity-25 ${
    isChosen
      ? 'bg-star font-extrabold text-ink'
      : `font-semibold hover:bg-raised ${isNow ? 'text-star ring-1 ring-star/60 ring-inset' : ''}`
  }`;

function Years({ min, max, year, chosen, onChoose }) {
  const list = useRef(null);
  useEffect(() => {
    list.current.querySelector('[data-near]')?.scrollIntoView?.({ block: 'center' });
  }, []);
  const from = min ? Number(min.slice(0, 4)) : year - YEARS_AROUND;
  const to = max ? Number(max.slice(0, 4)) : year + YEARS_AROUND;
  const years = Array.from({ length: to - from + 1 }, (_, index) => to - index);
  return (
    <div
      ref={list}
      role="group"
      aria-label="Year"
      className="grid h-72 grid-cols-4 content-start gap-1 overflow-y-auto overscroll-contain"
    >
      {years.map((one) => (
        <button
          key={one}
          type="button"
          data-near={one === year || undefined}
          aria-pressed={one === chosen}
          onClick={() => onChoose(one)}
          className={`min-h-11 rounded-xl ${cell(one === chosen, false)}`}
        >
          {one}
        </button>
      ))}
    </div>
  );
}

function Calendar({ value, today, min, max, start, onChoose }) {
  const [month, setMonth] = useState((value || start || today).slice(0, 7));
  // Without a date of birth, its year comes first.
  const [view, setView] = useState(!value && start ? 'years' : 'days');
  // The day that the arrow keys moved to.
  const [target, setTarget] = useState(null);
  const days = useRef(null);
  useEffect(() => {
    if (target) days.current?.querySelector(`[data-day="${target}"]`)?.focus();
  }, [target, month]);

  const year = Number(month.slice(0, 4));
  const isOut = (from, to = from) => (min && to < min) || (max && from > max);
  const isMonthOut = (one) => isOut(`${one}-01`, `${one}-31`);

  if (view === 'years') {
    return (
      <div className={BOX}>
        <p className="px-2 pb-2 font-extrabold">Choose the year</p>
        <Years
          min={min}
          max={max}
          year={year}
          chosen={value ? Number(value.slice(0, 4)) : null}
          onChoose={(next) => {
            setMonth(`${next}-${month.slice(5)}`);
            setView('months');
          }}
        />
      </div>
    );
  }
  if (view === 'months') {
    return (
      <div className={BOX}>
        <button
          type="button"
          onClick={() => setView('years')}
          className="flex min-h-10 items-center gap-1.5 rounded-full px-2 font-extrabold hover:text-star"
        >
          <ChevronLeft aria-hidden="true" className="size-4.5" strokeWidth={3} />
          {year}
        </button>
        <div role="group" aria-label="Month" className="mt-2 grid grid-cols-3 gap-1.5">
          {MONTHS.map((name, index) => {
            const one = `${year}-${pad(index + 1)}`;
            return (
              <button
                key={name}
                type="button"
                disabled={isMonthOut(one)}
                aria-pressed={value?.slice(0, 7) === one}
                onClick={() => {
                  setMonth(one);
                  setView('days');
                }}
                className={`min-h-14 rounded-xl ${cell(value?.slice(0, 7) === one, today.slice(0, 7) === one)}`}
              >
                {name}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  function move(event) {
    const day = event.target.dataset.day;
    const step = STEPS[event.key];
    if (!day || !step) return;
    event.preventDefault();
    const next = addDays(day, step);
    if (isOut(next)) return;
    setMonth(next.slice(0, 7));
    setTarget(next);
  }
  return (
    <div className={BOX}>
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Previous month"
          disabled={isMonthOut(addMonths(month, -1))}
          onClick={() => setMonth(addMonths(month, -1))}
          className={ARROW}
        >
          <ChevronLeft aria-hidden="true" className="size-5" strokeWidth={3} />
        </button>
        <button
          type="button"
          aria-label={`${MONTHS[Number(month.slice(5)) - 1]} ${year}. Choose another`}
          onClick={() => setView('years')}
          className="flex min-h-10 items-center gap-1.5 rounded-full px-4 font-display text-lg font-extrabold transition hover:bg-raised"
        >
          {MONTHS[Number(month.slice(5)) - 1]} {year}
          <ChevronDown aria-hidden="true" className="size-4 text-muted" strokeWidth={3} />
        </button>
        <button
          type="button"
          aria-label="Next month"
          disabled={isMonthOut(addMonths(month, 1))}
          onClick={() => setMonth(addMonths(month, 1))}
          className={ARROW}
        >
          <ChevronRight aria-hidden="true" className="size-5" strokeWidth={3} />
        </button>
      </div>
      <div
        aria-hidden="true"
        className="mt-2 grid grid-cols-7 text-center text-xs font-bold text-muted"
      >
        {WEEKDAYS.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      {/* Always six rows high, so that the arrows stay where they are. */}
      <div
        ref={days}
        onKeyDown={move}
        className="mt-1 grid min-h-[16.5rem] grid-cols-7 content-start justify-items-center"
      >
        {daysOf(month).map((day, index) => {
          const { weekday, date } = describeDay(day);
          return (
            <button
              key={day}
              type="button"
              data-day={day}
              disabled={isOut(day)}
              aria-pressed={day === value}
              aria-label={`${weekday}, ${date}`}
              onClick={() => onChoose(day)}
              style={index === 0 ? { gridColumnStart: gapBefore(month) + 1 } : undefined}
              className={`my-0.5 size-10 rounded-full ${cell(day === value, day === today)}`}
            >
              {index + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Reads 04-01-2027 everywhere. `start` is where a far-away date, such as a birthday, begins.
export function DateField({ value, onChange, min, max, start, ...field }) {
  return (
    <PopupField
      {...field}
      icon={CalendarDays}
      placeholder="dd-mm-yyyy"
      text={value && formatDate(value)}
    >
      {(close) => {
        const today = todayHere();
        const choose = (next) => {
          onChange(next);
          close();
        };
        return (
          <div className="overflow-y-auto">
            <Calendar
              value={value}
              today={today}
              min={min}
              max={max}
              start={start}
              onChoose={choose}
            />
            <div className="flex justify-between">
              {!start && !(min && today < min) && !(max && today > max) && (
                <Button variant="quiet" size="sm" onClick={() => choose(today)}>
                  Today
                </Button>
              )}
              {value && (
                <Button variant="quiet" size="sm" onClick={() => choose('')}>
                  Clear
                </Button>
              )}
            </div>
          </div>
        );
      }}
    </PopupField>
  );
}
