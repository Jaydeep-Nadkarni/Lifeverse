import { useState } from 'react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Card, Hint, Segments } from '../components/ui.jsx';
import { formatDate } from '../lib/dates.js';
import { useResource } from '../lib/use-resource.js';
import { formatWeight, fromKg } from '../lib/weight.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { WeightShape } from '../skeletons/pages.jsx';
import { ChartTable, useMark } from './chart-parts.jsx';

const PERIODS = [
  { value: 30, label: 'Month' },
  { value: 90, label: '3 months' },
  { value: 365, label: 'Year' },
];
const WIDTH = 640;
const HEIGHT = 200;
const LEFT = 62;
const RIGHT = 12;
const TOP = 12;
const BOTTOM = 32;

function describeChange(days, unit) {
  const difference = Math.round((fromKg(days.at(-1).kg, unit) - fromKg(days[0].kg, unit)) * 10) / 10;
  if (difference === 0) return `The same as on ${formatDate(days[0].localDate)}.`;
  const size = `${Math.abs(difference).toLocaleString()} ${unit}`;
  return `${size} ${difference > 0 ? 'more' : 'less'} than on ${formatDate(days[0].localDate)}.`;
}

function Line({ days, unit }) {
  const { mark, show, hide } = useMark();
  const values = days.map(({ kg }) => fromKg(kg, unit));
  // At least two units high, so that a small change does not look like a big one.
  const middle = (Math.min(...values) + Math.max(...values)) / 2;
  const half = Math.max(1, (Math.max(...values) - Math.min(...values)) * 0.6);
  const ticks = [middle + half, middle, middle - half];
  const x = (index) => LEFT + (index / Math.max(1, days.length - 1)) * (WIDTH - LEFT - RIGHT);
  const y = (value) =>
    TOP + ((middle + half - value) / (2 * half)) * (HEIGHT - TOP - BOTTOM);
  const points = values.map((value, index) => `${x(index)},${y(value)}`).join(' ');

  function look(event) {
    const area = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - area.left) / area.width) * WIDTH;
    const index = Math.round(((at - LEFT) / (WIDTH - LEFT - RIGHT)) * (days.length - 1));
    show(Math.min(days.length - 1, Math.max(0, index)));
  }

  return (
    <>
      <p aria-live="polite" className="text-muted">
        {mark === null || !days[mark] ? (
          describeChange(days, unit)
        ) : (
          <>
            <strong className="text-paper">{formatWeight(days[mark].kg, unit)}</strong>{' '}
            {formatDate(days[mark].localDate)}
            {!days[mark].measured && ', as last entered'}
          </>
        )}
      </p>
      <svg
        role="img"
        aria-label={`Weight of each day. ${describeChange(days, unit)}`}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full touch-pan-y"
        onPointerMove={look}
        onPointerDown={look}
        onPointerLeave={hide}
      >
        {ticks.map((value) => (
          <g key={value}>
            <line
              x1={LEFT}
              x2={WIDTH - RIGHT}
              y1={y(value)}
              y2={y(value)}
              stroke="var(--color-line)"
            />
            <text
              x={LEFT - 8}
              y={y(value) + 5}
              textAnchor="end"
              className="fill-muted text-[13px] font-bold max-sm:text-[22px]"
            >
              {(Math.round(value * 10) / 10).toLocaleString()}
            </text>
          </g>
        ))}
        {days.length > 1 && (
          <polyline
            points={points}
            fill="none"
            stroke="var(--color-star)"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
        {days.map(
          ({ localDate, measured }, index) =>
            measured && (
              <circle
                key={localDate}
                cx={x(index)}
                cy={y(values[index])}
                r={4.5}
                fill="var(--color-star)"
                stroke="var(--color-dusk)"
                strokeWidth={2}
              />
            ),
        )}
        {mark !== null && days[mark] && (
          <line
            x1={x(mark)}
            x2={x(mark)}
            y1={TOP}
            y2={HEIGHT - BOTTOM}
            stroke="var(--color-paper)"
            strokeOpacity={0.6}
          />
        )}
        <g className="fill-muted text-[13px] font-bold max-sm:text-[22px]">
          <text x={LEFT} y={HEIGHT - 6}>
            {days[0].localDate}
          </text>
          {days.length > 1 && (
            <text x={WIDTH - RIGHT} y={HEIGHT - 6} textAnchor="end">
              {days.at(-1).localDate}
            </text>
          )}
        </g>
      </svg>
      <ChartTable
        head={['Day', 'Weight']}
        rows={days
          .filter(({ measured }, index) => measured || index === 0)
          .reverse()
          .map(({ localDate, kg }) => [formatDate(localDate), formatWeight(kg, unit)])}
      />
    </>
  );
}

export function WeightChart({ request, unit }) {
  const [period, setPeriod] = useState(30);
  const { state, retry } = useResource(request, `/weight?days=${period}`);
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;
  if (state.status === 'loading') {
    return (
      <Skeleton label="Loading your weight…">
        <WeightShape />
      </Skeleton>
    );
  }
  const { current, days } = state.data;
  return (
    <Card aria-label="Weight" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold">
          Weight{current && `: ${formatWeight(current.kg, unit)}`}
        </h2>
        {current && (
          <Segments
            label="Weight period"
            options={PERIODS}
            value={period}
            onChange={setPeriod}
          />
        )}
      </div>
      {days.length > 0 ? (
        <Line days={days} unit={unit} />
      ) : (
        <Hint>Enter your weight on the Today page, and it shows up here.</Hint>
      )}
    </Card>
  );
}
