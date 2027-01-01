import { Check } from 'lucide-react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Card, Hint } from '../components/ui.jsx';
import { plural } from '../lib/options.js';
import { formatMinutes } from '../lib/time.js';
import { useResource } from '../lib/use-resource.js';
import { Scene3D } from '../scenes/Scene3D.jsx';
import { Skeleton } from '../skeletons/parts.jsx';
import { FocusCityShape } from '../skeletons/pages.jsx';
import { CityShape } from '../skeletons/scenes.jsx';

const load = () => import('../scenes/focus-city.js').then(({ createFocusCity }) => createFocusCity);

function Landmarks({ landmarks, totalMinutes }) {
  const next = landmarks.find(({ built }) => !built);
  return (
    <div className="flex flex-col gap-3">
      <p className="font-extrabold">
        {next
          ? `${next.name} in ${formatMinutes(next.atMinutes - totalMinutes)} of focus`
          : 'Every landmark stands. Your city keeps growing with each session.'}
      </p>
      {next && (
        <progress
          aria-label={`Progress to ${next.name}`}
          value={totalMinutes}
          max={next.atMinutes}
          className="h-2.5 w-full"
        />
      )}
      <ul aria-label="Landmarks" className="flex flex-wrap gap-2">
        {landmarks.map(({ id, name, atMinutes, built }) => (
          <li
            key={id}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold ${
              built ? 'bg-star/15 text-star' : 'bg-raised text-muted'
            }`}
          >
            {built && <Check aria-hidden="true" className="size-3.5" strokeWidth={3.5} />}
            {name}
            <span className={built ? 'sr-only' : ''}>
              {built ? 'built' : formatMinutes(atMinutes)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// The city that focused time builds. Each session is a building, and nothing is ever torn down.
export function FocusCity({ request }) {
  const { state, retry } = useResource(request, '/focus/city');
  if (state.status === 'loading') {
    return (
      <Skeleton label="Loading your city…">
        <FocusCityShape />
      </Skeleton>
    );
  }
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;

  const city = state.data;
  return (
    <Card aria-label="Focus city" className="flex flex-col gap-4 overflow-hidden">
      <div>
        <h2 className="text-xl font-extrabold">Your focus city</h2>
        <Hint>
          {city.buildings.length === 0
            ? 'Empty for now. Your first session puts up the first building.'
            : `${plural(city.buildings.length, 'building')} from ${formatMinutes(city.totalMinutes)} of focus. Every session adds one, and nothing is ever torn down.`}
        </Hint>
      </div>
      <Scene3D
        load={load}
        data={{ city }}
        className="-mx-5 h-80 sm:-mx-6 sm:h-[28rem]"
        placeholder={<CityShape />}
        fallback={<Hint>This device cannot show the city in 3D.</Hint>}
      />
      <Landmarks landmarks={city.landmarks} totalMinutes={city.totalMinutes} />
    </Card>
  );
}
