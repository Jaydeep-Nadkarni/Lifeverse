import { LoadFailed } from '../components/LoadFailed.jsx';
import { Card } from '../components/ui.jsx';
import { useResource } from '../lib/use-resource.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { AchievementsShape } from '../skeletons/pages.jsx';
import { Medal } from './Medal.jsx';

function Achievement({ achievement, isNew }) {
  const { code, title, description, goal, progress, coins, earnedAt } = achievement;
  return (
    <li
      className={`flex items-center gap-3 rounded-2xl p-3 ${earnedAt ? 'bg-raised ring-1 ring-star/25' : 'bg-raised/40'}`}
    >
      <Medal code={code} earned={Boolean(earnedAt)} className="size-14" />
      <div className="min-w-0 flex-1">
        <p className="font-extrabold">
          {title}
          {isNew && <span className="ml-2 rounded-full bg-star px-2 text-sm text-ink">New</span>}
        </p>
        <p className="text-sm font-semibold text-muted">{description}</p>
        {earnedAt ? (
          <p className="text-sm font-bold text-muted">Earned · {coins} coins</p>
        ) : (
          <p className="flex items-center gap-2 text-sm font-bold text-muted">
            <progress
              aria-label={`Progress of ${title}`}
              value={progress}
              max={goal}
              className="h-2 min-w-0 flex-1"
            />
            {progress} of {goal}
          </p>
        )}
      </div>
    </li>
  );
}

export function Achievements({ resource }) {
  const { state, retry } = resource;
  return (
    <Card aria-label="Achievements" className="flex flex-col gap-4">
      <h2 className="text-xl font-extrabold">Achievements</h2>
      {state.status === 'loading' && (
        <Skeleton label="Loading achievements…">
          <AchievementsShape />
        </Skeleton>
      )}
      {state.status === 'failed' && <LoadFailed message={state.message} onRetry={retry} />}
      {state.status === 'ready' && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {state.data.achievements.map((achievement) => (
            <Achievement
              key={achievement.code}
              achievement={achievement}
              isNew={state.data.newlyEarned.includes(achievement.code)}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

export const useAchievements = (request) => useResource(request, '/achievements');
