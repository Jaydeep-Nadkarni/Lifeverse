import { useCallback, useEffect, useState } from 'react';

// Reading these closes a focus session whose time ran out, or pays out new achievements.
const READS_THAT_PAY = ['/focus', '/achievements'];

// Coins and level for the header. Reads them again after anything was changed.
export function useWallet(send) {
  const [wallet, setWallet] = useState(null);

  const refresh = useCallback(
    () =>
      send('/rewards')
        .then(setWallet)
        .catch(() => {}), // The header keeps what it had. Pages show their own errors.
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
  return { wallet, request };
}
