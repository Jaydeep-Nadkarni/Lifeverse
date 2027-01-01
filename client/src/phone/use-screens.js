import { useEffect, useState } from 'react';
import { callApp, onApp } from './bridge.js';

export const askScreens = (action) => callApp('screens', { action });

// Whether the app has the newest version of these screens. Null in an app that cannot update them.
// status: idle, checking, latest, ready, needsApp, failed
export function useScreens() {
  const [screens, setScreens] = useState(null);
  useEffect(() => {
    const stop = onApp('screens', setScreens);
    askScreens('status')
      .then(setScreens)
      .catch(() => {});
    return stop;
  }, []);
  return screens;
}
