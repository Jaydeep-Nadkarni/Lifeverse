import { useState } from 'react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Button, ErrorText, Hint } from '../components/ui.jsx';
import { useResource } from '../lib/use-resource.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { HistoryShape } from '../skeletons/pages.jsx';

const PATH = '/rewards/history';
const signed = (amount) => (amount > 0 ? `+${amount}` : `${amount}`);
const formatTime = (instant) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(instant),
  );

export function History({ request }) {
  const { state, retry, setData } = useResource(request, PATH);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(null);

  if (state.status === 'loading') {
    return (
      <Skeleton label="Loading history…">
        <HistoryShape />
      </Skeleton>
    );
  }
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;

  const { entries, nextCursor } = state.data;

  async function loadMore() {
    setLoadingMore(true);
    setMoreError(null);
    try {
      const next = await request(`${PATH}?cursor=${nextCursor}`);
      setData((page) => ({ ...next, entries: [...page.entries, ...next.entries] }));
    } catch (error) {
      setMoreError(error.message);
    }
    setLoadingMore(false);
  }

  if (entries.length === 0) {
    return (
      <Hint className="pt-3">
        Nothing yet. Finish a goal, a task or a focus session to earn your first coins.
      </Hint>
    );
  }
  return (
    <>
      <ul className="mt-1 divide-y divide-line">
        {entries.map(({ id, title, coins, xp, createdAt }) => (
          <li key={id} className="flex justify-between gap-4 py-3">
            <div className="min-w-0">
              <p className="font-bold break-words">
                {title}
                {coins < 0 && <span className="text-muted"> (changed)</span>}
              </p>
              <p className="text-sm font-semibold text-muted">{formatTime(createdAt)}</p>
            </div>
            <p className="text-right font-extrabold whitespace-nowrap">
              {signed(coins)} coins
              <span className="block text-sm text-muted">{signed(xp)} XP</span>
            </p>
          </li>
        ))}
      </ul>
      <ErrorText>{moreError}</ErrorText>
      {nextCursor && (
        <Button
          variant="secondary"
          size="sm"
          disabled={loadingMore}
          onClick={loadMore}
          className="mt-2"
        >
          {loadingMore ? 'Loading…' : 'Load more'}
        </Button>
      )}
    </>
  );
}
