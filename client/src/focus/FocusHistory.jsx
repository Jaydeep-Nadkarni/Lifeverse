import { useState } from 'react';
import { DayBars } from '../components/DayBars.jsx';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Card, Hint, Segments } from '../components/ui.jsx';
import { useResource } from '../lib/use-resource.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { DayBarsShape } from '../skeletons/pages.jsx';

const PERIODS = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
];

export function FocusHistory({ request }) {
  const [days, setDays] = useState(7);
  const { state, retry } = useResource(request, `/focus/history?days=${days}`);
  return (
    <Card aria-label="Focus per day" className="flex flex-col gap-5">
      <Segments label="Period" options={PERIODS} value={days} onChange={setDays} />
      {state.status === 'loading' && (
        <Skeleton label="Loading your days…">
          <DayBarsShape />
        </Skeleton>
      )}
      {state.status === 'failed' && <LoadFailed message={state.message} onRetry={retry} />}
      {state.status === 'ready' &&
        (state.data.some(({ minutes }) => minutes > 0) ? (
          <DayBars
            title="Focused time"
            unit="minutes"
            days={state.data.map(({ localDate, minutes }) => ({ localDate, value: minutes }))}
          />
        ) : (
          <Hint>No sessions in the last {days} days.</Hint>
        ))}
    </Card>
  );
}
