import { useState } from 'react';
import { formatDate } from '../lib/dates.js';

const HEIGHT = 100;
const WIDTH = 480;
const ROUND = 4;

function niceMax(value) {
  const steps = [5, 10, 20, 30, 60, 90, 120, 180, 240, 360, 480, 720, 1440];
  return steps.find((step) => step >= value) ?? value;
}

// One bar per day for one measure, so there is no legend. The table holds the same numbers.
export function DayBars({ title, unit, days }) {
  const [active, setActive] = useState(null);
  const max = niceMax(Math.max(...days.map(({ value }) => value)));
  const slot = WIDTH / days.length;
  const bar = Math.min(28, slot - 2);
  const shown = days[active];
  const shortDay = (localDate) =>
    new Intl.DateTimeFormat(undefined, {
      timeZone: 'UTC',
      ...(days.length > 7 ? { day: 'numeric', month: 'short' } : { weekday: 'short' }),
    }).format(new Date(`${localDate}T00:00:00Z`));
  const labelled = (index) => days.length <= 7 || index % 7 === 1;

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="font-extrabold">{title}</span>
        <span className="text-sm font-bold text-muted">
          {shown ? `${formatDate(shown.localDate)}: ${shown.value} ${unit}` : `per day, in ${unit}`}
        </span>
      </figcaption>
      <svg
        aria-hidden="true"
        viewBox={`0 -8 ${WIDTH + 34} ${HEIGHT + 32}`}
        className="mx-auto w-full max-w-2xl"
        onPointerLeave={() => setActive(null)}
      >
        {[0, max / 2, max].map((line) => {
          const y = HEIGHT - (line / max) * HEIGHT;
          return (
            <g key={line}>
              <line x1="0" x2={WIDTH} y1={y} y2={y} stroke="var(--color-line)" />
              <text x={WIDTH + 6} y={y + 4} fontSize="12" fill="var(--color-muted)">
                {line}
              </text>
            </g>
          );
        })}
        {days.map(({ localDate, value }, index) => {
          const x = index * slot + (slot - bar) / 2;
          const height = (value / max) * HEIGHT;
          const round = Math.min(ROUND, height);
          return (
            <g key={localDate} onPointerEnter={() => setActive(index)}>
              <rect x={index * slot} y="-8" width={slot} height={HEIGHT + 32} fill="transparent" />
              {value > 0 && (
                <path
                  d={`M${x} ${HEIGHT}v${round - height}q0 ${-round} ${round} ${-round}h${bar - 2 * round}q${round} 0 ${round} ${round}V${HEIGHT}z`}
                  fill={active === index ? 'var(--color-paper)' : 'var(--color-star)'}
                />
              )}
              {labelled(index) && (
                <text
                  x={index * slot + slot / 2}
                  y={HEIGHT + 18}
                  textAnchor="middle"
                  fontSize="12"
                  fill="var(--color-muted)"
                >
                  {shortDay(localDate)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <details className="text-sm">
        <summary className="font-extrabold text-muted">Show as a table</summary>
        <table className="mt-2 w-full font-semibold">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr className="text-left">
              <th scope="col">Day</th>
              <th scope="col" className="text-right">
                {unit}
              </th>
            </tr>
          </thead>
          <tbody>
            {days.map(({ localDate, value }) => (
              <tr key={localDate} className="border-t border-line">
                <td className="py-1">{formatDate(localDate)}</td>
                <td className="py-1 text-right tabular-nums">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
