import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Scene3D } from '../scenes/Scene3D.jsx';
import { addDays, formatDate } from '../lib/dates.js';
import { PILLARS } from '../lib/options.js';

const loadWorlds = () => import('../scenes/worlds.js').then(({ createWorlds }) => createWorlds);
const ARROW =
  'grid size-11 place-items-center rounded-xl bg-panel/80 hover:bg-raised disabled:opacity-35 disabled:hover:bg-panel/80';

const shareOf = ({ scheduled, completed, partial }) => {
  const planned = Math.max(scheduled, completed + partial);
  return planned === 0 ? 0 : (completed + partial / 2) / planned;
};

function describe(pillars) {
  const total = (key) => pillars.reduce((sum, { summary }) => sum + summary[key], 0);
  const [planned, done] = [total('scheduled'), total('completed')];
  if (planned === 0) return 'Nothing planned. Rest counts too.';
  if (done === 0) return `${planned} goals. Start with the easiest one.`;
  return done >= planned ? 'Everything done. Enjoy your day.' : `${done} of ${planned} goals done`;
}

// The four worlds with a ring each that fills up during the day. Pressing one jumps to its goals.
export function DayHeader({ name, day, city, onGoTo, onPick }) {
  const { localDate, today, pillars } = day;
  const isToday = localDate === today;
  const worlds = Object.fromEntries(
    pillars.map(({ pillar, summary }) => [
      pillar,
      {
        share: shareOf(summary),
        district: city?.districts.find(({ district }) => district === pillar) ?? null,
      },
    ]),
  );
  return (
    <header>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            {isToday ? `Hello, ${name}` : formatDate(localDate)}
          </h1>
          <p className="font-bold text-muted">
            {isToday ? (
              `${formatDate(localDate)} · ${describe(pillars)}`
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
        <div className="flex gap-2">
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
      <Scene3D
        load={loadWorlds}
        data={{ worlds }}
        onSelect={onPick}
        className="h-80 cursor-pointer sm:-mx-4 sm:h-72"
      />
      <ul className="grid grid-cols-4 gap-2">
        {PILLARS.map(({ id, name: area }) => {
          const { summary } = pillars.find(({ pillar }) => pillar === id);
          return (
            <li key={id} className="text-center">
              <button
                type="button"
                onClick={() => onPick(id)}
                className="w-full rounded-xl py-1.5 hover:bg-raised"
              >
                <span className="block font-extrabold" style={{ color: `var(--color-${id})` }}>
                  {area}
                </span>
                <span className="text-sm font-bold text-muted tabular-nums">
                  {summary.completed} of {Math.max(summary.scheduled, summary.completed)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </header>
  );
}
