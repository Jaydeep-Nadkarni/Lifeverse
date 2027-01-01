import { useState } from 'react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Hint, PageHeader, Segments } from '../components/ui.jsx';
import { useResource } from '../lib/use-resource.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { GrowthShape } from '../skeletons/pages.jsx';
import { AreaCard } from './AreaCard.jsx';
import { HeatMap } from './HeatMap.jsx';
import { MoodHistory } from './MoodHistory.jsx';
import { WebGraph } from './WebGraph.jsx';
import { WeightChart } from './WeightChart.jsx';

const PERIODS = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
];

export function ProgressScreen({ request, unit = 'kg' }) {
  const [days, setDays] = useState(7);
  const { state, retry } = useResource(request, `/progress?days=${days}`);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Growth">
        <Segments label="Period" options={PERIODS} value={days} onChange={setDays} />
      </PageHeader>
      {state.status === 'loading' && (
        <Skeleton label="Adding it up…">
          <GrowthShape />
        </Skeleton>
      )}
      {state.status === 'failed' && <LoadFailed message={state.message} onRetry={retry} />}
      {state.status === 'ready' && (
        <>
          <WebGraph progress={state.data} days={days} />
          <HeatMap request={request} />
          <div className="grid gap-5 md:grid-cols-2">
            {state.data.pillars.map((area) => (
              <AreaCard key={area.pillar} area={area} minRecorded={state.data.minRecorded} />
            ))}
          </div>
          <WeightChart request={request} unit={unit} />
          <MoodHistory request={request} days={days} />
          <details className="card rounded-3xl p-5">
            <summary className="font-extrabold">How a score is worked out</summary>
            <Hint className="mt-2 max-w-2xl">
              The score of an area is the average of how much of each goal you reached on the days you
              recorded, from 0 to 100. Done counts fully, half of a target counts half, and skipped
              counts nothing. Days without a record are unknown, so they are left out instead of
              counting against you. A score needs at least {state.data.minRecorded} records.
              Focus is full at half an hour a day, and Tasks is how many of the due ones are done.
            </Hint>
          </details>
        </>
      )}
    </div>
  );
}
