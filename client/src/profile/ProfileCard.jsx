import { Card } from '../components/ui.jsx';
import { plural } from '../lib/options.js';
import { formatMinutes } from '../lib/time.js';
import { useResource } from '../lib/use-resource.js';
import { Bone } from '../skeletons/parts.jsx';
import { AVATARS } from './looks.js';

const Stat = ({ name, children }) => (
  <li className="rounded-2xl bg-raised px-4 py-3">
    <span className="block text-xl font-extrabold tabular-nums">{children}</span>
    <span className="text-sm font-bold text-muted">{name}</span>
  </li>
);

// Who the user is here, and everything they did so far. Without a connection, only who.
export function ProfileCard({ user, request }) {
  const { state } = useResource(request, '/me/stats');
  const stats = state.data;
  const Avatar = AVATARS[user.avatar] ?? AVATARS.planet;
  const share = stats
    ? (stats.xp - stats.levelStartsAt) / (stats.nextLevelAt - stats.levelStartsAt)
    : 0;
  return (
    <Card aria-label="About you" className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="grid size-20 shrink-0 place-items-center rounded-full bg-star text-ink"
        >
          <Avatar className="size-10" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-2xl font-extrabold">{user.displayName}</h2>
          {user.motto && <p className="font-semibold break-words text-muted">{user.motto}</p>}
          {stats && (
            <p className="mt-2 flex items-center gap-3 text-sm font-extrabold">
              Level {stats.level}
              <progress
                aria-label={`Level ${stats.level}`}
                value={share}
                max={1}
                className="h-2 flex-1"
              />
              <span className="text-muted">{plural(stats.nextLevelAt - stats.xp, 'point')} to go</span>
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
        </ul>
      )}
    </Card>
  );
}
