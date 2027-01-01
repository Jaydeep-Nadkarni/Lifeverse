import { ChevronLeft, ChevronRight, Hourglass } from 'lucide-react';
import { Link } from 'react-router';
import { Scene3D } from '../scenes/Scene3D.jsx';
import { loadMountain } from '../scenes/load-mountain.js';
import { addDays, formatDate } from '../lib/dates.js';
import { PILLARS } from '../lib/options.js';
import { formatMinutes } from '../lib/time.js';
import { MountainShape } from '../skeletons/scenes.jsx';

const ARROW =
  'grid size-11 place-items-center rounded-xl border border-line/50 bg-panel transition hover:bg-raised disabled:opacity-35 disabled:hover:bg-panel';

const sum = (pillars, key) => pillars.reduce((total, { summary }) => total + summary[key], 0);
const shareOf = ({ scheduled, completed, partial }) => {
  const planned = Math.max(scheduled, completed + partial);
  return planned === 0 ? 0 : (completed + partial / 2) / planned;
};

function describe(pillars) {
  const [planned, done] = [sum(pillars, 'scheduled'), sum(pillars, 'completed')];
  if (planned === 0) return 'Nothing planned. Rest counts too.';
  if (done === 0) return `${planned} goals. Start with the easiest one.`;
  return done >= planned ? 'Everything done. Enjoy your day.' : `${done} of ${planned} goals done`;
}

// A climb: the more of the day is done, the higher the climber stands. Each area has a camp that
// lights up. Pressing one jumps to its goals.
export function DayHeader({ name, day, withPicture, withTimer, onGoTo, onPick }) {
  const { localDate, today, pillars, focus } = day;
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
            {isToday ? `Hello, ${name}` : formatDate(localDate)}
          </h1>
          <p className="font-bold text-muted">
            {isToday ? (
              <>
                {formatDate(localDate)}
                <span className="max-sm:hidden"> · </span>
                <span className="max-sm:block">{describe(pillars)}</span>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onGoTo(today)}
                className="font-extrabold text-star underline"
              >
                Back to today
              </button>
            )}
          </p>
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
          className="h-80 sm:h-96"
        />
      )}
      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {PILLARS.map(({ id, name: area }) => {
          const { summary } = pillars.find(({ pillar }) => pillar === id);
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onPick(id)}
                className="card w-full rounded-2xl px-4 py-3 text-left transition hover:brightness-125"
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-extrabold" style={{ color: `var(--color-${id})` }}>
                    {area}
                  </span>
                  <span className="text-sm font-bold text-muted tabular-nums">
                    {summary.completed} of {Math.max(summary.scheduled, summary.completed)}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="mt-2 block h-1.5 overflow-hidden rounded-full bg-raised"
                >
                  <span
                    className="block h-full rounded-full transition-[width] duration-500"
                    style={{
                      width: `${shareOf(summary) * 100}%`,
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
