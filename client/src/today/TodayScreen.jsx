import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Card, PillarIcon } from '../components/ui.jsx';
import { pillarName } from '../lib/options.js';
import { useResource } from '../lib/use-resource.js';
import { useRatings } from '../tasks/use-ratings.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { TodayShape } from '../skeletons/pages.jsx';
import { DayHeader } from './DayHeader.jsx';
import { DueTasks } from './DueTasks.jsx';
import { GoalRow } from './GoalRow.jsx';
import { MoodCard } from './MoodCard.jsx';
import { ReportInvite } from './ReportInvite.jsx';
import { WeightCard } from './WeightCard.jsx';

const areaId = (pillar) => `area-${pillar}`;

function goToArea(pillar) {
  if (!pillar) return;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const behavior = calm ? 'auto' : 'smooth';
  document.getElementById(areaId(pillar))?.scrollIntoView({ behavior, block: 'start' });
}

export function TodayScreen({ request, user }) {
  // null means today, whatever day that is for the user when the page loads.
  const [date, setDate] = useState(null);
  // New users get a first set of goals before their day is shown.
  const load = useCallback(
    async (path) => {
      const day = await request(path);
      if (!day.needsStarterGoals) return day;
      await request('/habits/starter', { method: 'POST' });
      return request(path);
    },
    [request],
  );
  const { state, reload, retry } = useResource(load, date ? `/dashboard?date=${date}` : '/dashboard');
  const localDate = state.data?.localDate;
  const dayTasks = state.data?.tasks;
  useRatings(request, dayTasks ? [...dayTasks.due, ...dayTasks.overdue] : [], reload);

  const actions = useMemo(() => {
    const change = async (path, options) => {
      const result = await request(path, options);
      reload();
      return result;
    };
    return {
      save: (id, body) => change(`/habits/${id}/records/${localDate}`, { method: 'PUT', body }),
      clear: (id) => change(`/habits/${id}/records/${localDate}`, { method: 'DELETE' }),
      submitProof: (id, url) => change(`/habits/${id}/proofs`, { method: 'POST', body: { url } }),
      removeProof: (id, proofId) => change(`/habits/${id}/proofs/${proofId}`, { method: 'DELETE' }),
      saveMood: (body) => change(`/journal/${localDate}`, { method: 'PUT', body }),
      clearMood: () => change(`/journal/${localDate}`, { method: 'DELETE' }),
      completeTask: (id) =>
        change(`/tasks/${id}`, { method: 'PATCH', body: { status: 'completed' } }),
    };
  }, [request, reload, localDate]);

  if (state.status === 'loading') {
    return (
      <Skeleton label="Loading your day…">
        <TodayShape />
      </Skeleton>
    );
  }
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;

  const { today, timezone, pillars, tasks, journal } = state.data;
  const isShown = (card) => !user.hiddenCards?.includes(card);
  return (
    <div className="flex flex-col gap-5">
      <DayHeader
        name={user.displayName}
        day={state.data}
        withPicture={isShown('picture')}
        withTimer={isShown('timer')}
        onGoTo={(next) => setDate(next === today ? null : next)}
        onPick={goToArea}
      />
      {localDate === today && <ReportInvite request={request} today={today} />}
      <div className="gap-5 *:mb-5 *:break-inside-avoid md:columns-2">
        {pillars.map(({ pillar, habits: goals }) => (
          <Card
            key={pillar}
            id={areaId(pillar)}
            aria-label={pillarName(pillar)}
            className="scroll-mt-4"
          >
            <div className="flex items-center gap-3">
              <PillarIcon pillar={pillar} />
              <h2 className="text-xl font-extrabold">{pillarName(pillar)}</h2>
            </div>
            {goals.length === 0 ? (
              <p className="pt-3 font-semibold text-muted">
                Nothing planned.{' '}
                <Link to="/goals" className="font-extrabold text-star underline">
                  Manage goals
                </Link>
              </p>
            ) : (
              <ul className="-mb-4 divide-y divide-line/60">
                {goals.map((goal) => (
                  <GoalRow
                    key={`${localDate}-${goal.id}`}
                    goal={goal}
                    pillar={pillar}
                    isToday={localDate === today}
                    timezone={timezone}
                    actions={actions}
                  />
                ))}
              </ul>
            )}
          </Card>
        ))}
        {isShown('tasks') && <DueTasks tasks={tasks} onComplete={actions.completeTask} />}
        {isShown('weight') && (
          <WeightCard request={request} localDate={localDate} unit={user.weightUnit ?? 'kg'} />
        )}
        {isShown('mood') && (
          <MoodCard
            key={localDate}
            entry={journal}
            isToday={localDate === today}
            onSave={actions.saveMood}
            onClear={actions.clearMood}
          />
        )}
      </div>
    </div>
  );
}
