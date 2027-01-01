import { Hourglass } from 'lucide-react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Card, Hint } from '../components/ui.jsx';
import { plural } from '../lib/options.js';
import { formatMinutes } from '../lib/time.js';
import { useResource } from '../lib/use-resource.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { FocusStatsShape } from '../skeletons/pages.jsx';

const PERIODS = [
  ['today', 'Today'],
  ['last7Days', 'Last 7 days'],
  ['last30Days', 'Last 30 days'],
];
const MAX_LABELS = 6;

export function FocusStats({ request }) {
  const { state, retry } = useResource(request, '/focus/stats');
  if (state.status === 'loading') {
    return (
      <Skeleton label="Loading your focused time…">
        <FocusStatsShape />
      </Skeleton>
    );
  }
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;

  const { total, sessions, days, labels } = state.data;
  // Without any label there is nothing to compare.
  const labelled = labels.some(({ label }) => label) ? labels : [];
  return (
    <Card aria-label="Total focused time" className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="grid size-14 shrink-0 place-items-center rounded-2xl bg-star/15 text-star"
        >
          <Hourglass className="size-7" strokeWidth={2.5} />
        </span>
        <div>
          <h2 className="font-extrabold text-muted">Total focused time</h2>
          <p className="font-display text-4xl leading-tight font-extrabold tabular-nums sm:text-5xl">
            {formatMinutes(total)}
          </p>
        </div>
      </div>
      <Hint>
        {sessions === 0
          ? 'Your first session starts the count.'
          : `${plural(sessions, 'session')} on ${plural(days, 'day')}`}
      </Hint>
      <dl className="grid grid-cols-3 gap-2">
        {PERIODS.map(([key, name]) => (
          <div key={key} className="flex flex-col rounded-2xl bg-raised px-3 py-3">
            <dt className="text-xs font-bold text-muted">{name}</dt>
            <dd className="mt-auto font-display text-lg leading-tight font-extrabold tabular-nums">
              {formatMinutes(state.data[key])}
            </dd>
          </div>
        ))}
      </dl>
      {labelled.length > 0 && (
        <div>
          <h3 className="font-extrabold">What it went into</h3>
          <ul className="mt-3 flex flex-col gap-3">
            {labelled.slice(0, MAX_LABELS).map(({ label, minutes }) => (
              <li key={label ?? ''}>
                <p className="flex justify-between gap-3 text-sm font-bold">
                  <span className="min-w-0 break-words">{label ?? 'No label'}</span>
                  <span className="shrink-0 text-muted tabular-nums">{formatMinutes(minutes)}</span>
                </p>
                <span
                  aria-hidden="true"
                  className="mt-1 block h-2 overflow-hidden rounded-full bg-raised"
                >
                  <span
                    className="block h-full rounded-full bg-star"
                    style={{ width: `${(minutes / labelled[0].minutes) * 100}%` }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
