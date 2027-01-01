import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  MapPin,
  Moon,
  Sun,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { findPlace } from '../lib/location.js';
import { useResource } from '../lib/use-resource.js';
import { PlaceDialog } from './PlaceDialog.jsx';

const KINDS = {
  clear: { name: 'Clear', icon: Sun, night: Moon },
  partly: { name: 'Partly cloudy', icon: CloudSun, night: CloudMoon },
  cloudy: { name: 'Cloudy', icon: Cloud },
  fog: { name: 'Fog', icon: CloudFog },
  drizzle: { name: 'Drizzle', icon: CloudDrizzle },
  rain: { name: 'Rain', icon: CloudRain },
  snow: { name: 'Snow', icon: CloudSnow },
  storm: { name: 'Thunderstorm', icon: CloudLightning },
};

// Only an extra, so without a connection there is simply nothing.
// `saved` is the place in the profile. One that is live is brought up to date when the page opens.
export function Weather({ request, saved, onSave }) {
  const { state, reload } = useResource(request, '/weather');
  const [choosing, setChoosing] = useState(false);

  useEffect(() => {
    if (!saved?.live) return undefined;
    let current = true;
    findPlace({ ask: false })
      .then(async (place) => {
        const isSame = place.latitude === saved.latitude && place.longitude === saved.longitude;
        if (!current || isSame) return;
        await onSave({ place });
        reload();
      })
      .catch(() => {}); // The weather of the last place stays.
    return () => {
      current = false;
    };
    // Once for each visit of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state.status !== 'ready') return null;

  const { place, now } = state.data;
  const kind = now && (KINDS[now.kind] ?? KINDS.cloudy);
  const Icon = (!now ? MapPin : !now.isDay && kind.night) || kind.icon;
  return (
    <>
      <button
        type="button"
        onClick={() => setChoosing(true)}
        aria-label={now && `${kind.name}, ${now.celsius} °C in ${place}. Change city`}
        title={now ? `${kind.name} in ${place}` : undefined}
        className="inline-flex min-h-8 items-center gap-1.5 font-extrabold text-paper transition hover:text-star"
      >
        <Icon aria-hidden="true" className="size-5 text-star" strokeWidth={2.25} />
        {now ? `${now.celsius}°` : 'Add your city'}
      </button>
      {choosing && (
        <PlaceDialog
          request={request}
          current={place}
          onClose={() => setChoosing(false)}
          onChoose={async (next) => {
            await onSave({ place: next });
            reload();
          }}
        />
      )}
    </>
  );
}
