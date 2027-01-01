import { useCallback, useEffect, useRef, useState } from 'react';

// Reading these closes a focus session whose time ran out, or pays out new achievements.
const READS_THAT_PAY = ['/focus', '/achievements'];

// Coins and level for the header. Reads them again after anything was changed. `gain` is what was
// just earned, until it is dismissed.
export function useWallet(send) {
  // undefined while it loads, null if it could not be read
  const [wallet, setWallet] = useState();
  const [gain, setGain] = useState(null);
  const known = useRef(null);

  const refresh = useCallback(
    () =>
      send('/rewards')
        .then((next) => {
          const coins = known.current ? next.coins - known.current.coins : 0;
          known.current = next;
          setWallet(next);
          if (coins > 0) setGain((old) => ({ id: (old?.id ?? 0) + 1, coins }));
        })
        .catch(() => setWallet((old) => old ?? null)), // The header keeps what it had. Pages show their own errors.
    [send],
  );
  useEffect(() => {
    refresh();
  }, [refresh]);

  const request = useCallback(
    async (path, options) => {
      const result = await send(path, options);
      if ((options?.method ?? 'GET') !== 'GET' || READS_THAT_PAY.includes(path)) refresh();
      return result;
    },
    [send, refresh],
  );
  const dismissGain = useCallback(() => setGain(null), []);
  return { wallet, gain, dismissGain, request };
}
