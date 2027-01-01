import { ChevronLeft, ChevronRight, Hourglass } from 'lucide-react';
import { Link } from 'react-router';
import { Scene3D } from '../scenes/Scene3D.jsx';
import { loadMountain } from '../scenes/load-mountain.js';
import { addDays, describeDay } from '../lib/dates.js';
import { DAY_BARS } from '../lib/options.js';
import { formatMinutes } from '../lib/time.js';
import { MountainShape } from '../skeletons/scenes.jsx';
import { Weather } from './Weather.jsx';

const ARROW =
  'grid size-11 place-items-center rounded-xl border border-line/50 bg-panel transition hover:bg-raised disabled:opacity-35 disabled:hover:bg-panel';

const sum = (pillars, key) => pillars.reduce((total, { summary }) => total + summary[key], 0);
const shareOf = ({ scheduled, completed, partial }) => {
  const planned = Math.max(scheduled, completed + partial);
  return planned === 0 ? 0 : (completed + partial / 2) / planned;
};

// How much of each bar is full. Tasks count what is due and what was done that day.
function barsOf(pillars, { due, overdue, completed }) {
  const open = due.length + overdue.length;
  const areas = pillars.map(({ pillar, summary }) => [pillar, shareOf(summary)]);
  return Object.fromEntries([
    ...areas,
    ['tasks', open + completed === 0 ? 0 : completed / (open + completed)],
  ]);
}

// A climb: the more of the day is done, the higher the climber stands. Each area has a camp that
// lights up. Pressing one jumps to its goals.
export function DayHeader({
  name,
  place,
  day,
  request,
  onSave,
  withPicture,
  withTimer,
  onGoTo,
  onPick,
}) {
  const { localDate, today, pillars, tasks, focus } = day;
  const { weekday, date } = describeDay(localDate);
  const bars = barsOf(pillars, tasks);
  const isToday = localDate === today;
  const climb = {
    share: shareOf({
      scheduled: sum(pillars, 'scheduled'),
      completed: sum(pillars, 'completed'),
      partial: sum(pillars, 'partial'),
    }),
    areas: Object.fromEntries(pillars.map(({ pillar, summary }) => [pillar, shareOf(summary)])),
  };
  return (
    <header>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            {isToday ? `Hello, ${name}` : weekday}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 font-bold text-muted">
            <p>{isToday ? `${weekday}, ${date}` : date}</p>
            {isToday ? (
              <Weather request={request} saved={place} onSave={onSave} />
            ) : (
              <button
                type="button"
                onClick={() => onGoTo(today)}
                className="font-extrabold text-star underline"
              >
                Back to today
              </button>
            )}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            aria-label="Previous day"
            onClick={() => onGoTo(addDays(localDate, -1))}
            className={ARROW}
          >
            <ChevronLeft aria-hidden="true" className="size-5" strokeWidth={3} />
          </button>
          <button
            type="button"
            aria-label="Next day"
            disabled={localDate >= today}
            onClick={() => onGoTo(addDays(localDate, 1))}
            className={ARROW}
          >
            <ChevronRight aria-hidden="true" className="size-5" strokeWidth={3} />
          </button>
        </div>
      </div>
      {withPicture && (
        <Scene3D
          load={loadMountain}
          data={climb}
          onSelect={onPick}
          placeholder={<MountainShape />}
          className="h-80 sm:h-[27rem]"
        />
      )}
      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {DAY_BARS.map(({ id, name: bar }) => {
          const percent = Math.round(bars[id] * 100);
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onPick(id)}
                className="card w-full rounded-2xl px-4 py-3 text-left transition hover:brightness-125"
              >
                <span className="font-extrabold" style={{ color: `var(--color-${id})` }}>
                  {bar}
                  <span className="sr-only">, {percent} percent done</span>
                </span>
                <span
                  aria-hidden="true"
                  className="mt-2 block h-1.5 overflow-hidden rounded-full bg-raised"
                >
                  <span
                    className="block h-full rounded-full transition-[width] duration-500"
                    style={{
                      width: `${percent}%`,
                      background: `var(--color-${id})`,
                    }}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {withTimer && (
        <Link
          to="/focus"
          className="card mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 rounded-2xl px-4 py-3 font-extrabold transition hover:brightness-125"
        >
          <span className="flex items-center gap-3">
            <Hourglass aria-hidden="true" className="size-5 text-star" strokeWidth={2.5} />
            Focused {formatMinutes(focus.minutes)} {isToday ? 'today' : 'that day'}
          </span>
          <span className="font-bold text-muted max-sm:ml-8 sm:ml-auto">
            {formatMinutes(focus.totalMinutes)} in total
          </span>
        </Link>
      )}
    </header>
  );
}
