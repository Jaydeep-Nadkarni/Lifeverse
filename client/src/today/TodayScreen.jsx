import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { addDays, formatDate } from '../lib/dates.js';
import { pillarName } from '../lib/options.js';
import { useResource } from '../lib/use-resource.js';
import { DueTasks } from './DueTasks.jsx';
import { HabitRow } from './HabitRow.jsx';

const ARROW = 'rounded-md p-2 hover:bg-slate-100 disabled:opacity-30';

function describeSummary({ scheduled, completed, partial }) {
  if (scheduled === 0 && completed + partial === 0) return null;
  return `${completed} done${partial > 0 ? `, ${partial} partly` : ''} · ${scheduled} planned`;
}

export function TodayScreen({ request }) {
  // null means today, whatever day that is for the user when the page loads.
  const [date, setDate] = useState(null);
  const path = date ? `/dashboard?date=${date}` : '/dashboard';
  const { state, reload, retry } = useResource(request, path);

  if (state.status === 'loading') return <p role="status">Loading your day…</p>;
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;

  const { localDate, today, pillars, tasks } = state.data;
  const isToday = localDate === today;
  const goTo = (next) => setDate(next === today ? null : next);

  async function record(habitId, status) {
    const recordPath = `/habits/${habitId}/records/${localDate}`;
    await request(recordPath, status ? { method: 'PUT', body: { status } } : { method: 'DELETE' });
    reload();
  }

  async function completeTask(taskId) {
    await request(`/tasks/${taskId}`, { method: 'PATCH', body: { status: 'completed' } });
    reload();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="Previous day"
          onClick={() => goTo(addDays(localDate, -1))}
          className={ARROW}
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
        </button>
        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight">
            {isToday ? 'Today' : formatDate(localDate)}
          </h1>
          {isToday ? (
            <p className="text-sm text-slate-600">{formatDate(localDate)}</p>
          ) : (
            <button
              type="button"
              onClick={() => setDate(null)}
              className="text-sm font-medium underline"
            >
              Back to today
            </button>
          )}
        </div>
        <button
          type="button"
          aria-label="Next day"
          disabled={localDate >= today}
          onClick={() => goTo(addDays(localDate, 1))}
          className={ARROW}
        >
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
      </div>

      {pillars.map(({ pillar, habits, summary }) => (
        <section key={pillar} aria-label={pillarName(pillar)}>
          <div className="flex items-baseline justify-between border-b border-slate-200 pb-1">
            <h2 className="font-semibold">{pillarName(pillar)}</h2>
            <p className="text-sm text-slate-600">{describeSummary(summary)}</p>
          </div>
          {habits.length === 0 ? (
            <p className="py-2 text-sm text-slate-600">
              Nothing planned.{' '}
              <Link to="/habits" className="font-medium underline">
                Manage habits
              </Link>
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {habits.map((habit) => (
                <HabitRow key={`${localDate}-${habit.id}`} habit={habit} onRecord={record} />
              ))}
            </ul>
          )}
        </section>
      ))}
      <DueTasks tasks={tasks} onComplete={completeTask} />
    </div>
  );
}
