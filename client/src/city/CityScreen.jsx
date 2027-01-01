import { useState } from 'react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Hint, Loading, PageHeader } from '../components/ui.jsx';
import { useResource } from '../lib/use-resource.js';
import { Scene3D } from '../scenes/Scene3D.jsx';
import { DistrictCard, DistrictPanel } from './District.jsx';

const loadWorlds = () => import('../scenes/worlds.js').then(({ createWorlds }) => createWorlds);

export function CityScreen({ request }) {
  const { state, retry, setData } = useResource(request, '/city');
  const [selected, setSelected] = useState(null);

  if (state.status === 'loading') return <Loading>Loading your city…</Loading>;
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
      <PageHeader title="Your city" />
      <Scene3D
        load={loadWorlds}
        data={{ worlds, focus: selected, explore: true }}
        onSelect={(district) => district && setSelected(district)}
        className="h-[24rem] rounded-3xl border border-white/7 bg-deep sm:h-[30rem]"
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
