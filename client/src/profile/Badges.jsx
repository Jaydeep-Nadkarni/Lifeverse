import { useState } from 'react';
import { Link } from 'react-router';
import { Card, Hint } from '../components/ui.jsx';
import { dayOf, formatDate } from '../lib/dates.js';
import { Medal } from '../rewards/Medal.jsx';
import { useAchievements } from '../rewards/Achievements.jsx';
import { Bone, times } from '../skeletons/parts.jsx';

const NEXT = 3;

// What is earned, newest first, and what is closest.
function sortBadges(achievements) {
  const earned = achievements
    .filter(({ earnedAt }) => earnedAt)
    .toSorted((a, b) => b.earnedAt.localeCompare(a.earnedAt));
  const next = achievements
    .filter(({ earnedAt }) => !earnedAt)
    .toSorted((a, b) => b.progress / b.goal - a.progress / a.goal)
    .slice(0, NEXT);
  return { earned, next };
}

function Row({ label, badges, chosen, onChoose }) {
  return (
    <ul aria-label={label} className="flex flex-wrap gap-2">
      {badges.map(({ code, title, earnedAt }) => (
        <li key={code}>
          <button
            type="button"
            aria-label={title}
            aria-pressed={chosen === code}
            title={title}
            onClick={() => onChoose(chosen === code ? null : code)}
            className={`rounded-full p-0.5 transition hover:scale-105 ${chosen === code ? 'ring-2 ring-paper' : ''}`}
          >
            <Medal code={code} earned={Boolean(earnedAt)} />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Badges({ request }) {
  const { state } = useAchievements(request);
  const [chosen, setChosen] = useState(null);
  if (state.status === 'failed') return null; // The Rewards page says what went wrong.

  const all = state.data?.achievements ?? [];
  const { earned, next } = sortBadges(all);
  const badge = all.find(({ code }) => code === chosen);
  return (
    <Card aria-label="Badges" className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-extrabold">Badges</h2>
        {all.length > 0 && (
          <Link to="/rewards" className="text-sm font-semibold text-muted underline">
            {earned.length} of {all.length}, see all
          </Link>
        )}
      </div>
      {state.status === 'loading' ? (
        <div className="flex flex-wrap gap-2">
          {times(5, (index) => (
            <Bone key={index} className="size-17" />
          ))}
        </div>
      ) : (
        <>
          {earned.length > 0 ? (
            <Row label="Earned" badges={earned} chosen={chosen} onChoose={setChosen} />
          ) : (
            <Hint>Your first badge is one finished goal away.</Hint>
          )}
          {next.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm text-muted">Coming up</h3>
              <Row label="Coming up" badges={next} chosen={chosen} onChoose={setChosen} />
            </div>
          )}
          {badge && (
            <p role="status" className="rounded-2xl bg-raised px-4 py-3">
              <strong className="block">{badge.title}</strong>
              <span className="text-sm text-muted">
                {badge.description}.{' '}
                {badge.earnedAt
                  ? `Earned on ${formatDate(dayOf(badge.earnedAt))}.`
                  : `${badge.progress.toLocaleString()} of ${badge.goal.toLocaleString()} so far.`}
              </span>
            </p>
          )}
        </>
      )}
    </Card>
  );
}
