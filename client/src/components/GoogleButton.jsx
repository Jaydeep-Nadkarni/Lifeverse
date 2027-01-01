import { useEffect, useRef, useState } from 'react';
import { loadGoogle } from '../lib/google.js';
import { GOOGLE_LOOK, GoogleLabel } from './GoogleLook.jsx';

export function GoogleButton({ clientId, onCredential }) {
  const container = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    loadGoogle()
      .then((google) => {
        if (!current) return;
        google.initialize({
          client_id: clientId,
          callback: ({ credential }) => onCredential(credential),
        });
        google.renderButton(container.current, {
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          width: 280,
        });
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [clientId, onCredential]);

  if (failed) {
    return (
      <p role="alert" className="font-bold text-alert">
        Google sign-in could not load. Check your connection or ad blocker, then reload the page.
      </p>
    );
  }
  // Google draws its button in a frame that cannot be styled. It lies on top of ours, a little
  // larger, and so gets every press. Nobody sees it, but with no opacity at all it ignores presses.
  return (
    <div className="relative w-full overflow-hidden rounded-2xl focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-star hover:brightness-95">
      <span aria-hidden="true" className={GOOGLE_LOOK}>
        <GoogleLabel />
      </span>
      <div
        ref={container}
        className="absolute inset-0 grid place-items-center opacity-1 scheme-light [zoom:1.5]"
      />
    </div>
  );
}
