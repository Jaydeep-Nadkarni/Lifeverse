import { useCallback, useState } from 'react';
import { GoogleButton } from './GoogleButton.jsx';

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
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">LIFEVERSE</h1>
        <p className="mt-2 text-slate-600">
          Small, steady progress in health, wealth, career and wellness.
        </p>
      </div>
      {CLIENT_ID ? (
        <GoogleButton clientId={CLIENT_ID} onCredential={handleCredential} />
      ) : (
        <p role="alert" className="text-amber-700">
          Sign-in is not set up. Add VITE_GOOGLE_CLIENT_ID to the client settings.
        </p>
      )}
      {busy && (
        <p role="status" className="text-slate-600">
          Signing you in…
        </p>
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
