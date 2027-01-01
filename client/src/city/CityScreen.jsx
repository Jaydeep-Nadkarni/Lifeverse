import { useState } from 'react';
import { FocusCity } from '../focus/FocusCity.jsx';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Hint, PageHeader, Segments } from '../components/ui.jsx';
import { useResource } from '../lib/use-resource.js';
import { Scene3D } from '../scenes/Scene3D.jsx';
import { Skeleton } from '../skeletons/parts.jsx';
import { DistrictsShape } from '../skeletons/pages.jsx';
import { WorldsShape } from '../skeletons/scenes.jsx';
import { DistrictCard, DistrictPanel } from './District.jsx';

const loadWorlds = () => import('../scenes/worlds.js').then(({ createWorlds }) => createWorlds);

const VIEWS = [
  { value: 'focus', label: 'Focus city' },
  { value: 'worlds', label: 'Four worlds' },
];

export function CityScreen({ request }) {
  const [view, setView] = useState('focus');
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Your city">
        <Segments label="City" options={VIEWS} value={view} onChange={setView} />
      </PageHeader>
      {view === 'focus' ? <FocusCity request={request} /> : <WorldsCity request={request} />}
    </div>
  );
}

// The districts that the goals of each area build.
function WorldsCity({ request }) {
  const { state, retry, setData } = useResource(request, '/city');
  const [selected, setSelected] = useState(null);

  if (state.status === 'loading') {
    return (
      <Skeleton label="Loading your city…">
        <DistrictsShape />
      </Skeleton>
    );
  }
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;

  const city = state.data;
  const worlds = Object.fromEntries(
    city.districts.map((district) => [district.district, { district }]),
  );
  const open = city.districts.find(({ district }) => district === selected);

  async function buy(input) {
    const next = await request('/city/decorations', { method: 'POST', body: input });
    setData(() => next);
  }

  return (
    <div className="flex flex-col gap-5">
      <Scene3D
        load={loadWorlds}
        data={{ worlds, focus: selected, explore: true }}
        onSelect={(district) => district && setSelected(district)}
        className="h-[24rem] rounded-3xl border border-line/50 bg-ink/35 sm:h-[30rem]"
        placeholder={<WorldsShape />}
        fallback={
          <p role="status" className="rounded-2xl bg-note px-5 py-3 font-bold">
            This device cannot show the city in 3D. Your districts are below.
          </p>
        }
      />
      {open ? (
        <DistrictPanel
          key={selected}
          district={open}
          city={city}
          onBuy={buy}
          onClose={() => setSelected(null)}
        />
      ) : (
        <>
          <Hint>
            One city on four worlds, one for each area of your life. Every goal you reach builds the
            district of its area, and nothing is ever torn down for taking a break.
          </Hint>
          <ul className="grid gap-5 sm:grid-cols-2">
            {city.districts.map((district) => (
              <DistrictCard key={district.district} district={district} onOpen={setSelected} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
