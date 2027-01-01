import { callApp, inApp } from '../phone/bridge.js';

// About ten kilometres, which is enough for the weather and hides the exact place.
const rough = (degrees) => Math.round(degrees * 10) / 10;

const NOT_ALLOWED = 'Location is not allowed for LIFEVERSE. Allow it in the settings, or search.';
const NOT_FOUND = 'Your location was not found. Turn on location, or search for your city.';

async function askApp(ask) {
  let answer;
  try {
    answer = await callApp('location', { ask });
  } catch (error) {
    if (error.code !== 'NOT_FOUND') throw error;
    throw new Error('Install the newest LIFEVERSE app to use your location, or search.', {
      cause: error,
    });
  }
  if (answer?.status === 'found') return answer;
  throw new Error(answer?.status === 'denied' ? NOT_ALLOWED : NOT_FOUND);
}

async function askBrowser(ask) {
  if (!navigator.geolocation) throw new Error(NOT_FOUND);
  if (!ask) {
    const permission = await navigator.permissions?.query({ name: 'geolocation' });
    if (permission?.state !== 'granted') throw new Error(NOT_ALLOWED);
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve(coords),
      ({ code }) => reject(new Error(code === 1 ? NOT_ALLOWED : NOT_FOUND)),
      { timeout: 20_000, maximumAge: 10 * 60_000 },
    );
  });
}

// Where the user is now. Without `ask`, it only looks when that was already allowed.
export async function findPlace({ ask }) {
  const { latitude, longitude } = await (inApp() ? askApp(ask) : askBrowser(ask));
  return {
    name: 'your area',
    latitude: rough(latitude),
    longitude: rough(longitude),
    live: true,
  };
}
