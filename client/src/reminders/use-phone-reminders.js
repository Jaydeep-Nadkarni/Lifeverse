import { useEffect, useState } from 'react';
import { callApp, onApp } from '../phone/bridge.js';

// How things stand on the phone: { allowed, exact, kinds }, or null while that is not known.
export function usePhoneReminders(active = true) {
  const [status, setStatus] = useState(null);
  useEffect(() => {
    if (!active) return undefined;
    const ask = () =>
      callApp('reminders', { action: 'status' })
        .then(setStatus)
        .catch(() => {});
    ask();
    // The user may come back from the phone's settings.
    return onApp('fresh', ask);
  }, [active]);

  const set = (kind, on, minutes) =>
    callApp('reminders', {
      action: 'set',
      options: { kind, on, ...(minutes !== undefined && { minutes }) },
    })
      .then(setStatus)
      .catch(() => {});
  return { status, set };
}
