import { useState } from 'react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Button, Card, ErrorText, Hint } from '../components/ui.jsx';
import { useResource } from '../lib/use-resource.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { CoachLogShape } from '../skeletons/pages.jsx';

const DECISIONS = {
  ran: 'Done by the Coach',
  proposed: 'Suggested to you',
  refused: 'Refused by LIFEVERSE',
  approved: 'Approved by you',
  rejected: 'Turned down by you',
  undone: 'Undone by you',
};
const READS = { get_progress: 'Looked at your progress.', show_support_message: 'Showed help.' };

const formatTime = (instant) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(instant),
  );

export function CoachLog({ request, onUndone }) {
  const { state, retry, reload } = useResource(request, '/coach/log');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function undo(id) {
    setBusy(true);
    setError(null);
    try {
      await request(`/coach/log/${id}/undo`, { method: 'POST' });
      reload();
      onUndone();
    } catch (failure) {
      setError(failure.message);
    }
    setBusy(false);
  }

  return (
    <Card aria-label="What the Coach did">
      <h2 className="text-lg font-extrabold">What the Coach did</h2>
      {state.status === 'loading' && (
        <Skeleton label="Loading what the Coach did…">
          <CoachLogShape />
        </Skeleton>
      )}
      {state.status === 'failed' && <LoadFailed message={state.message} onRetry={retry} />}
      <ErrorText>{error}</ErrorText>
      {state.status === 'ready' && state.data.entries.length === 0 && (
        <Hint className="pt-2">Nothing yet. Every action and every refusal will be listed here.</Hint>
      )}
      {state.status === 'ready' && state.data.entries.length > 0 && (
        <ul className="divide-y divide-line">
          {state.data.entries.map((entry) => (
            <li key={entry.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0 text-sm font-semibold text-muted">
                <p className="text-base font-bold break-words text-paper">
                  {entry.summary || entry.why || READS[entry.tool] || entry.tool}
                </p>
                <p>
                  {DECISIONS[entry.decision]}
                  {entry.decision === 'approved' && entry.status === 'failed' && ', but it failed'}
                  {entry.undone && ', undone later'} · {formatTime(entry.createdAt)}
                </p>
                {entry.reason && <p className="break-words">Why: {entry.reason}</p>}
              </div>
              {entry.canUndo && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  aria-label={`Undo: ${entry.summary}`}
                  onClick={() => undo(entry.id)}
                >
                  Undo
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
