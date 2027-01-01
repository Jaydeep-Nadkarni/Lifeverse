import { Card } from '../components/ui.jsx';
import { plural } from '../lib/options.js';
import { todayHere, yearsBetween } from '../lib/dates.js';
import { formatMinutes } from '../lib/time.js';
import { useResource } from '../lib/use-resource.js';
import { Bone } from '../skeletons/parts.jsx';
import { formatHeight } from '../lib/height.js';
import { Portrait } from './Portrait.jsx';

const Stat = ({ name, children }) => (
  <li className="rounded-2xl bg-raised px-4 py-3">
    <span className="block text-xl font-extrabold">{children}</span>
    <span className="text-sm font-bold text-muted">{name}</span>
  </li>
);

// Who the user is here, and everything they did so far. Without a connection, only who.
export function ProfileCard({ user, request, onSave }) {
  const { state } = useResource(request, '/me/stats');
  const stats = state.data;
  const share = stats
    ? (stats.xp - stats.levelStartsAt) / (stats.nextLevelAt - stats.levelStartsAt)
    : 0;
  const facts = [
    user.birthDate && plural(yearsBetween(user.birthDate, todayHere()), 'year') + ' old',
    user.heightCm && `${formatHeight(user.heightCm, user.weightUnit)} tall`,
  ].filter(Boolean);
  return (
    <Card aria-label="About you" className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <Portrait user={user} onSave={onSave} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-2xl font-extrabold">{user.displayName}</h2>
          {user.motto && <p className="font-semibold break-words text-muted">{user.motto}</p>}
          {facts.length > 0 && <p className="text-sm text-muted">{facts.join(' · ')}</p>}
          {stats && (
            <p className="mt-2 flex items-center gap-3 text-sm font-extrabold">
              Level {stats.level}
              <progress
                aria-label={`Level ${stats.level}`}
                value={share}
                max={1}
                className="h-2 flex-1"
              />
              <span className="text-muted">
                {plural(stats.nextLevelAt - stats.xp, 'point')} to go
              </span>
            </p>
          )}
        </div>
      </div>
      {state.status === 'loading' && <Bone className="h-36 rounded-2xl sm:h-[4.75rem]" />}
      {stats && (
        <ul aria-label="So far" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Stat name="days in a row now">{stats.runs.current}</Stat>
          <Stat name="days in a row at best">{stats.runs.longest}</Stat>
          <Stat name="days with a goal done">{stats.activeDays}</Stat>
          <Stat name="goals done">{stats.goalsDone.toLocaleString()}</Stat>
          <Stat name="tasks done">{stats.tasksDone.toLocaleString()}</Stat>
          <Stat name="focused">{formatMinutes(stats.focusMinutes)}</Stat>
          {stats.bmi !== null && stats.bmi !== undefined && (
            <Stat name="BMI, from your height and weight">{stats.bmi}</Stat>
          )}
        </ul>
      )}
    </Card>
  );
}
