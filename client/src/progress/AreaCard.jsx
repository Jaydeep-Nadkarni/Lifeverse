import { Card, Hint, PillarIcon } from '../components/ui.jsx';
import { formatDate } from '../lib/dates.js';
import { formatAmount, formatNumber, pillarName } from '../lib/options.js';

const ARC = 2 * Math.PI * 42;
const STATUS = { completed: 'done', partial: 'partly', skipped: 'skipped' };

function describeChange(score, previous) {
  if (previous === null) return 'No earlier score to compare';
  const change = score - previous;
  if (change === 0) return 'Same as before';
  return change > 0 ? `Up ${change} from before` : `Down ${-change} from before`;
}

function Score({ value, color }) {
  return (
    <div className="relative size-20 shrink-0">
      <svg aria-hidden="true" viewBox="-50 -50 100 100">
        <circle r="42" fill="none" stroke="var(--color-raised)" strokeWidth="9" />
        {value > 0 && (
          <circle
            r="42"
            fill="none"
            stroke={color}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={`${(value / 100) * ARC} ${ARC}`}
            transform="rotate(-90)"
          />
        )}
      </svg>
      <p className="absolute inset-0 grid place-items-center font-display text-2xl font-extrabold">
        {value ?? '–'}
      </p>
    </div>
  );
}

// One box per day. Done is filled, partly is half filled, and the rest stays empty.
function Days({ days, unit, color, label }) {
  return (
    <div role="img" aria-label={label} className="flex gap-0.5">
      {days.map(({ localDate, status, value }) => (
        <span
          key={localDate}
          title={`${formatDate(localDate)}: ${STATUS[status] ?? 'not recorded'}${value === null ? '' : `, ${unit === 'clock' ? formatAmount(value, unit) : formatNumber(value)}`}`}
          className="h-7 min-w-0 flex-1 rounded-md bg-raised"
          style={
            status === 'completed'
              ? { background: color }
              : status === 'partial'
                ? { background: `linear-gradient(to top, ${color} 50%, var(--color-raised) 50%)` }
                : undefined
          }
        />
      ))}
    </div>
  );
}

function Goal({ goal, color }) {
  const { title, unit, kind, completed, partial, scheduled, first, last, days } = goal;
  const counts = `${completed} of ${scheduled} days done${partial > 0 ? `, ${partial} partly` : ''}`;
  const sum = days.reduce((total, { value }) => total + (value ?? 0), 0);
  return (
    <li className="flex flex-col gap-1.5">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-extrabold break-words">{title}</span>
        <span className="text-sm font-bold text-muted tabular-nums">
          {kind === 'amount' ? `${formatAmount(sum, unit)} added` : counts}
        </span>
      </p>
      <Days days={days} unit={unit} color={color} label={`${title}: ${counts}`} />
      {first !== null && (
        <p className="text-sm font-semibold text-muted">
          {kind === 'wake'
            ? `From about ${formatAmount(first, unit)} to ${formatAmount(last, unit)}`
            : `From about ${formatNumber(first)} to ${formatNumber(last)} ${unit} a day`}
        </p>
      )}
    </li>
  );
}

export function AreaCard({ area, minRecorded }) {
  const { pillar, score, previousScore, completed, partial, skipped, goals } = area;
  const color = `var(--color-${pillar})`;
  const recorded = completed + partial + skipped;
  return (
    <Card aria-label={`${pillarName(pillar)} score`} className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <Score value={score} color={color} />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <PillarIcon pillar={pillar} className="size-8 rounded-lg" />
            <h2 className="text-xl font-extrabold">{pillarName(pillar)}</h2>
          </div>
          <p className="text-sm font-bold text-muted">
            {score === null
              ? `Not known yet: ${recorded} of ${minRecorded} records needed`
              : describeChange(score, previousScore)}
          </p>
        </div>
      </div>
      {goals.length === 0 ? (
        <Hint>No goals in this time.</Hint>
      ) : (
        <ul className="flex flex-col gap-5">
          {goals.map((goal) => (
            <Goal key={goal.id} goal={goal} color={color} />
          ))}
        </ul>
      )}
    </Card>
  );
}
