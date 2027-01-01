import { DayBars } from '../components/DayBars.jsx';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Card, Hint } from '../components/ui.jsx';
import { useResource } from '../lib/use-resource.js';

export function FocusHistory({ request }) {
  const { state, retry } = useResource(request, '/focus/history?days=7');
  if (state.status === 'loading') return null;
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;
  return (
    <Card aria-label="Last seven days">
      {state.data.some(({ minutes }) => minutes > 0) ? (
        <DayBars
          title="Last seven days"
          unit="minutes"
          days={state.data.map(({ localDate, minutes }) => ({ localDate, value: minutes }))}
        />
      ) : (
        <>
          <h2 className="text-lg font-extrabold">Last seven days</h2>
          <Hint className="pt-1">No sessions yet.</Hint>
        </>
      )}
    </Card>
  );
}
