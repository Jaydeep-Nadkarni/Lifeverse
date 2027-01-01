import { useCallback, useState } from 'react';
import { inApp } from '../phone/bridge.js';
import { PhoneSignIn } from '../phone/PhoneSignIn.jsx';
import { Scene3D } from '../scenes/Scene3D.jsx';
import { GoogleButton } from './GoogleButton.jsx';
import { ErrorText } from './ui.jsx';

const loadWorlds = () => import('../scenes/worlds.js').then(({ createWorlds }) => createWorlds);
const buildings = (count) =>
  Array.from({ length: count }, (_, plot) => ({ plot, stage: 1 + ((count + plot) % 3) }));
// An example of how the worlds can look.
const EXAMPLE = {
  worlds: {
    health: { share: 1, district: { buildings: buildings(6) } },
    wealth: { share: 0.4, district: { buildings: buildings(4) } },
    career: { share: 0.7, district: { buildings: buildings(7) } },
    wellness: { share: 0.55, district: { buildings: buildings(5) } },
  },
};
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export function SignInScreen({ onSignIn }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const handleCredential = useCallback(
    async (credential) => {
      setBusy(true);
      setError(null);
      try {
        await onSignIn(credential); // On success this screen is replaced.
      } catch (failure) {
        setError(failure.message);
        setBusy(false);
      }
    },
    [onSignIn],
  );

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-8">
      <Scene3D load={loadWorlds} data={EXAMPLE} className="h-96 w-full max-w-5xl sm:h-80" />
      <section className="flex max-w-xl flex-col items-center gap-6 text-center">
        <div>
          <h1 className="text-5xl font-extrabold tracking-tight sm:text-6xl">LIFEVERSE</h1>
          <p className="mt-3 text-lg font-semibold text-muted">
            Daily goals for health, wealth, career and wellness. Each area is a small world, and every
            goal you reach builds on it.
          </p>
        </div>
        <div className="flex flex-col items-center gap-3">
          {inApp() ? (
            <PhoneSignIn busy={busy} onPress={() => handleCredential()} />
          ) : CLIENT_ID ? (
            <GoogleButton clientId={CLIENT_ID} onCredential={handleCredential} />
          ) : (
            <p role="alert" className="font-bold text-star">
              Sign-in is not set up. Add VITE_GOOGLE_CLIENT_ID to the client settings.
            </p>
          )}
          {busy && (
            <p role="status" className="font-semibold text-muted">
              Signing you in…
            </p>
          )}
          <ErrorText>{error}</ErrorText>
        </div>
      </section>
    </main>
  );
}
