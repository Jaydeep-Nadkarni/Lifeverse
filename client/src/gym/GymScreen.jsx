import { Dumbbell } from 'lucide-react';
import { Link } from 'react-router';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Button, Card, ErrorText, Hint, PageHeader } from '../components/ui.jsx';
import { formatDay } from '../lib/dates.js';
import { plural } from '../lib/options.js';
import { useAction } from '../lib/use-action.js';
import { useResource } from '../lib/use-resource.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { GymShape } from '../skeletons/pages.jsx';
import { ExerciseLine } from './ExerciseLine.jsx';

const PATH = '/workouts/gym';

// Every day at the gym. What was done at home is not listed here.
export function GymScreen({ request }) {
  const { state, retry, setData } = useResource(request, PATH);
  const { busy, error, run } = useAction();

  if (state.status === 'loading') {
    return (
      <Skeleton label="Loading your gym history…">
        <GymShape />
      </Skeleton>
    );
  }
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;

  const { total, days, nextSkip } = state.data;
  const loadMore = () =>
    run(async () => {
      const next = await request(`${PATH}?skip=${nextSkip}`);
      setData((page) => ({ ...next, days: [...page.days, ...next.days] }));
    });
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Gym history" />
      {days.length === 0 ? (
        <Card className="flex flex-col items-start gap-3">
          <Dumbbell aria-hidden="true" className="size-9 text-health" />
          <h2 className="text-xl font-extrabold">No gym days yet</h2>
          <Hint>
            On{' '}
            <Link to="/" className="font-extrabold text-star underline">
              Today
            </Link>
            , choose “I went to the gym” and add what you did. It is kept here.
          </Hint>
        </Card>
      ) : (
        <>
          <p className="font-bold text-muted">{plural(total, 'day')} at the gym so far</p>
          <ul aria-label="Days at the gym" className="flex flex-col gap-4">
            {days.map(({ id, localDate, exercises }) => (
              <Card as="li" key={id} className="flex flex-col gap-3">
                <h2 className="font-extrabold">{formatDay(localDate)}</h2>
                <ul className="divide-y divide-line/60">
                  {exercises.map((exercise, index) => (
                    <li key={index} className="py-2.5">
                      <ExerciseLine exercise={exercise} />
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </ul>
          <ErrorText>{error}</ErrorText>
          {nextSkip !== null && (
            <Button variant="secondary" disabled={busy} onClick={loadMore}>
              {busy ? 'Loading…' : 'Earlier days'}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
