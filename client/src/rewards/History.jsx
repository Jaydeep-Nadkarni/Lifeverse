import { useState } from 'react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { useResource } from '../lib/use-resource.js';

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

  if (state.status === 'loading') return <p role="status">Loading history…</p>;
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
      <p className="py-2 text-sm text-slate-600">
        Nothing yet. Finish a habit, a task or a focus session to earn your first coins.
      </p>
    );
  }
  return (
    <>
      <ul className="divide-y divide-slate-100">
        {entries.map(({ id, title, coins, xp, createdAt }) => (
          <li key={id} className="flex justify-between gap-4 py-2">
            <div className="min-w-0">
              <p className="break-words">
                {title}
                {coins < 0 && <span className="text-slate-600"> (changed)</span>}
              </p>
              <p className="text-sm text-slate-600">{formatTime(createdAt)}</p>
            </div>
            <p className="text-right text-sm whitespace-nowrap">
              {signed(coins)} coins
              <span className="block text-slate-600">{signed(xp)} XP</span>
            </p>
          </li>
        ))}
      </ul>
      {moreError && (
        <p role="alert" className="text-sm text-red-700">
          {moreError}
        </p>
      )}
      {nextCursor && (
        <button
          type="button"
          disabled={loadingMore}
          onClick={loadMore}
          className="mt-2 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
        >
          {loadingMore ? 'Loading…' : 'Load more'}
        </button>
      )}
    </>
  );
}
