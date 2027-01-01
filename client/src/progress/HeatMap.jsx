import { useLayoutEffect, useRef } from 'react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Card, Hint } from '../components/ui.jsx';
import { formatDate } from '../lib/dates.js';
import { plural } from '../lib/options.js';
import { useResource } from '../lib/use-resource.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { HeatShape } from '../skeletons/pages.jsx';
import { ChartTable, useMark } from './chart-parts.jsx';
import { LEVELS, buildHeat, byMonth } from './heat.js';

const CELL = 12;
const STEP = 15;
const LEFT = 30;
const TOP = 18;
const colorOf = (level) =>
  level === 0
    ? 'var(--color-raised)'
    : `color-mix(in oklab, var(--color-star) ${10 + level * 22.5}%, var(--color-dusk))`;
const monthName = (localDate, month = 'short') =>
  new Intl.DateTimeFormat(undefined, { month, timeZone: 'UTC' }).format(
    new Date(`${localDate}T00:00:00Z`),
  );

// A month is named above its first whole week, when there is room.
const monthLabels = (weeks) =>
  weeks.flatMap((week, index) => {
    const month = week[0].localDate.slice(5, 7);
    const isNew = index === 0 || weeks[index - 1][0].localDate.slice(5, 7) !== month;
    const nextIsNear =
      index === 0 && weeks.slice(1, 3).some((next) => next[0].localDate.slice(5, 7) !== month);
    return isNew && !nextIsNear && index < weeks.length - 1
      ? [{ index, name: monthName(week[0].localDate) }]
      : [];
  });

function Year({ data }) {
  const { days, runs } = data;
  const scroller = useRef(null);
  const { mark, show, hide } = useMark();
  const weeks = buildHeat(data);
  const total = days.reduce((sum, { points }) => sum + points, 0);
  const width = LEFT + weeks.length * STEP;

  // On a narrow screen the latest weeks are the ones to see first.
  useLayoutEffect(() => {
    scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, []);

  return (
    <>
      <p aria-live="polite" className="font-bold">
        {mark
          ? `${formatDate(mark.localDate)}: ${plural(mark.points, 'point')}`
          : `${plural(total, 'point')} on ${plural(days.length, 'day')} in the last year`}
      </p>
      <div ref={scroller} className="overflow-x-auto pb-2">
        <svg
          role="img"
          aria-label={`Points of each day in the last year: ${total} on ${plural(days.length, 'day')}`}
          viewBox={`0 0 ${width} ${TOP + 7 * STEP}`}
          className="w-full min-w-[46rem]"
          onPointerLeave={hide}
        >
          <g className="fill-muted text-[10px] font-bold">
            {monthLabels(weeks).map(({ index, name }) => (
              <text key={index} x={LEFT + index * STEP} y={10}>
                {name}
              </text>
            ))}
            {[
              ['Mon', 0],
              ['Wed', 2],
              ['Fri', 4],
            ].map(([name, row]) => (
              <text key={name} x={0} y={TOP + row * STEP + 10}>
                {name}
              </text>
            ))}
          </g>
          {weeks.map((week, column) =>
            week.map((day, row) => (
              <rect
                key={day.localDate}
                x={LEFT + column * STEP}
                y={TOP + row * STEP}
                width={CELL}
                height={CELL}
                rx={3}
                fill={colorOf(day.level)}
                stroke={mark?.localDate === day.localDate ? 'var(--color-paper)' : 'none'}
                strokeWidth={2}
                onPointerEnter={() => show(day)}
                onPointerDown={() => show(day)}
              />
            )),
          )}
        </svg>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm font-bold text-muted">
        <span>
          {plural(runs.current, 'day')} in a row now, {plural(runs.longest, 'day')} at best
        </span>
        <span aria-hidden="true" className="flex items-center gap-1">
          Less
          {Array.from({ length: LEVELS + 1 }, (_, level) => (
            <span
              key={level}
              className="size-3 rounded-[3px]"
              style={{ background: colorOf(level) }}
            />
          ))}
          More
        </span>
      </div>
      <ChartTable
        head={['Month', 'Points']}
        rows={byMonth(days).map(([month, points]) => [
          `${monthName(`${month}-01`, 'long')} ${month.slice(0, 4)}`,
          points.toLocaleString(),
        ])}
      />
    </>
  );
}

// One square per day of the last year. The more points the day brought, the brighter it is.
export function HeatMap({ request }) {
  const { state, retry } = useResource(request, '/progress/year');
  if (state.status === 'loading') {
    return (
      <Skeleton label="Loading your year…">
        <HeatShape />
      </Skeleton>
    );
  }
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;
  return (
    <Card aria-label="Your year" className="flex flex-col gap-3">
      <div>
        <h2 className="text-xl font-extrabold">Your year</h2>
        <Hint>Every goal, task and focus session brings points.</Hint>
      </div>
      <Year data={state.data} />
    </Card>
  );
}
