import { LocateFixed, MapPin, Search } from 'lucide-react';
import { useState } from 'react';
import { Dialog } from '../components/Dialog.jsx';
import { Button, ErrorText, FIELD, Hint } from '../components/ui.jsx';
import { findPlace } from '../lib/location.js';
import { useAction } from '../lib/use-action.js';

// Where the user is, or a city by name for those who don't want to share that.
export function PlaceDialog({ request, current, onChoose, onClose }) {
  const [name, setName] = useState('');
  const [places, setPlaces] = useState(null);
  const { busy, error, run } = useAction();

  const choose = (place) =>
    run(async () => {
      await onChoose(place);
      onClose();
    });
  return (
    <Dialog label="Your city" onClose={onClose} className="w-[min(26rem,calc(100vw-1.5rem))]">
      <h2 className="text-2xl font-extrabold">Your city</h2>
      <p className="mt-1 font-medium text-muted">For the weather next to the date.</p>
      <Button
        icon={LocateFixed}
        disabled={busy}
        onClick={() =>
          run(async () => {
            await onChoose(await findPlace({ ask: true }));
            onClose();
          })
        }
        className="mt-4 w-full"
      >
        Use my location
      </Button>
      <p className="mt-2 text-sm text-muted">
        Only your approximate location is used, and only while LIFEVERSE is open.
      </p>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const query = new URLSearchParams({ name: name.trim() });
          run(async () => setPlaces(await request(`/weather/places?${query}`)));
        }}
      >
        <input
          required
          minLength={2}
          maxLength={80}
          aria-label="City"
          placeholder="Or search for a city"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={FIELD}
        />
        <Button type="submit" aria-label="Search" disabled={busy || name.trim().length < 2}>
          <Search aria-hidden="true" className="size-5" strokeWidth={2.5} />
        </Button>
      </form>
      {places?.length === 0 && (
        <p role="status" className="mt-4 font-bold">
          No city found. Check the spelling.
        </p>
      )}
      {places?.length > 0 && (
        <ul aria-label="Cities" className="mt-3 flex flex-col gap-1">
          {places.map(({ id, region, ...place }) => (
            <li key={id}>
              <button
                type="button"
                disabled={busy}
                onClick={() => choose(place)}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-raised"
              >
                <MapPin aria-hidden="true" className="size-5 shrink-0 text-star" />
                <span className="min-w-0">
                  <span className="block font-extrabold">{place.name}</span>
                  <span className="block text-sm text-muted">{region}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <ErrorText>{error}</ErrorText>
      <div className="mt-4 flex items-center justify-between gap-3">
        <Hint>Weather data by Open-Meteo.com</Hint>
        <span className="flex">
          {current && (
            <Button variant="quiet" size="sm" disabled={busy} onClick={() => choose(null)}>
              Remove
            </Button>
          )}
          <Button variant="quiet" size="sm" onClick={onClose}>
            Close
          </Button>
        </span>
      </div>
    </Dialog>
  );
}
