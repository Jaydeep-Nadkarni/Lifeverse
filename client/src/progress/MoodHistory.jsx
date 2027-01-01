import { LoadFailed } from '../components/LoadFailed.jsx';
import { Card, Hint } from '../components/ui.jsx';
import { addDays, formatDate } from '../lib/dates.js';
import { MOODS } from '../lib/moods.js';
import { useResource } from '../lib/use-resource.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { MoodShape } from '../skeletons/pages.jsx';

const MAX_NOTES = 5;
const moodOf = (value) => MOODS.find((mood) => mood.value === value);

// One column per day. The better the day felt, the taller it is. Days without an entry stay empty.
export function MoodHistory({ request, days }) {
  const { state, retry } = useResource(request, `/journal?days=${days}`);
  if (state.status === 'loading') {
    return (
      <Skeleton label="Loading your moods…">
        <MoodShape />
      </Skeleton>
    );
  }
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;

  const { from, entries } = state.data;
  const byDate = new Map(entries.map((entry) => [entry.localDate, entry]));
  const dates = Array.from({ length: days }, (_, index) => addDays(from, index));
  const notes = entries
    .filter(({ note }) => note)
    .slice(-MAX_NOTES)
    .reverse();
  return (
    <Card aria-label="Mood" className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-extrabold">How your days felt</h2>
        <Hint>
          {entries.length === 0
            ? 'Choose a mood on the Today page, and it shows up here.'
            : `${entries.length} of ${days} days noted. It does not change any score.`}
        </Hint>
      </div>
      {entries.length > 0 && (
        <ol
          aria-label="Mood of each day"
          className="flex h-24 items-end justify-between gap-0.5 sm:gap-1"
        >
          {dates.map((localDate) => {
            const mood = byDate.get(localDate)?.mood;
            const text = `${formatDate(localDate)}: ${mood ? moodOf(mood).name : 'not noted'}`;
            return (
              <li
                key={localDate}
                title={text}
                className="flex h-full max-w-8 min-w-0 flex-1 items-end rounded-md bg-raised"
              >
                <span className="sr-only">{text}</span>
                {mood && (
                  <span
                    aria-hidden="true"
                    className="w-full rounded-md bg-star"
                    style={{ height: `${mood * 20}%` }}
                  />
                )}
              </li>
            );
          })}
        </ol>
      )}
      {notes.length > 0 && (
        <ul aria-label="Notes" className="divide-y divide-line/60">
          {notes.map(({ localDate, mood, note }) => {
            const { icon: Icon, name } = moodOf(mood);
            return (
              <li key={localDate} className="flex gap-3 py-3 last:pb-0">
                <Icon aria-label={name} className="size-6 shrink-0 text-star" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-muted">{formatDate(localDate)}</p>
                  <p className="font-semibold break-words whitespace-pre-wrap">{note}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
