import { useEffect, useRef, useState } from 'react';
import { loadGoogle } from '../lib/google.js';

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
        google.renderButton(container.current, { theme: 'outline', size: 'large', shape: 'pill', width: 280 });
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
  return <div ref={container} className="min-h-11" />;
}
