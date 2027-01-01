// The weather service open-meteo.com: free, and without an account. It is asked by the server, so it
// learns a place, but not who wants to know.
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';
const PLACES_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const TIMEOUT_MS = 6000;
const FRESH_MS = 30 * 60_000;
const MAX_KEPT = 500;
const MAX_PLACES = 6;

// The numbers of the World Meteorological Organization, each up to the named one.
const KINDS = [
  [1, 'clear'],
  [2, 'partly'],
  [3, 'cloudy'],
  [48, 'fog'],
  [57, 'drizzle'],
  [67, 'rain'],
  [77, 'snow'],
  [82, 'rain'],
  [86, 'snow'],
  [99, 'storm'],
];
const kindOf = (code) => KINDS.find(([last]) => code <= last)?.[1] ?? 'cloudy';
const round = (degrees) => Math.round(degrees * 100) / 100;

export function createWeather({ fetch = globalThis.fetch } = {}) {
  const kept = new Map();

  async function ask(url, query) {
    const response = await fetch(`${url}?${new URLSearchParams(query)}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`The weather service answered ${response.status}.`);
    return response.json();
  }

  return {
    async findPlaces(name) {
      const { results = [] } = await ask(PLACES_URL, { name, count: MAX_PLACES, language: 'en' });
      return results.map(({ id, name: city, admin1, country, latitude, longitude }) => ({
        id,
        name: city,
        region: [admin1, country].filter(Boolean).join(', '),
        latitude: round(latitude),
        longitude: round(longitude),
      }));
    },

    async readNow({ latitude, longitude }) {
      const key = `${latitude},${longitude}`;
      const known = kept.get(key);
      if (known && Date.now() - known.at < FRESH_MS) return known.now;
      const { current } = await ask(WEATHER_URL, {
        latitude,
        longitude,
        current: 'temperature_2m,weather_code,is_day',
      });
      const now = {
        kind: kindOf(current.weather_code),
        celsius: Math.round(current.temperature_2m),
        isDay: current.is_day === 1,
      };
      kept.delete(key);
      if (kept.size >= MAX_KEPT) kept.delete(kept.keys().next().value);
      kept.set(key, { at: Date.now(), now });
      return now;
    },
  };
}
