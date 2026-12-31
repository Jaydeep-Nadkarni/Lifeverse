import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api.js';
import { tokenStore } from './token-store.js';

const SIGNED_OUT = { status: 'signedOut' };

// status: loading | signedOut | signedIn (with user) | failed (with message)
export function useSession() {
  const [state, setState] = useState(() => (tokenStore.get() ? { status: 'loading' } : SIGNED_OUT));
  const [attempt, setAttempt] = useState(0);

  // Only a rejected session signs the user out. An outage must not.
  const handleError = useCallback((error) => {
    if (error.code !== 'UNAUTHENTICATED') return false;
    tokenStore.clear();
    setState(SIGNED_OUT);
    return true;
  }, []);

  useEffect(() => {
    const token = tokenStore.get();
    if (!token) return undefined;
    let current = true;
    apiRequest('/me', { token })
      .then((user) => current && setState({ status: 'signedIn', user }))
      .catch((error) => {
        if (!current || handleError(error)) return;
        setState({ status: 'failed', message: error.message });
      });
    return () => {
      current = false;
    };
  }, [attempt, handleError]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((value) => value + 1);
  }, []);

  const signIn = useCallback(async (credential) => {
    const { timeZone: timezone } = Intl.DateTimeFormat().resolvedOptions();
    const body = { credential, timezone };
    const { token, user } = await apiRequest('/auth/google', { method: 'POST', body });
    tokenStore.set(token);
    setState({ status: 'signedIn', user });
  }, []);

  const updateProfile = useCallback(
    async (changes) => {
      try {
        const options = { method: 'PATCH', body: changes, token: tokenStore.get() };
        const user = await apiRequest('/me', options);
        setState({ status: 'signedIn', user });
      } catch (error) {
        handleError(error);
        throw error;
      }
    },
    [handleError],
  );

  const signOut = useCallback(async () => {
    const token = tokenStore.get();
    tokenStore.clear();
    setState(SIGNED_OUT);
    // This device is signed out either way. If this fails, the session expires by itself.
    await apiRequest('/auth/session', { method: 'DELETE', token }).catch(() => {});
  }, []);

  return { state, retry, signIn, signOut, updateProfile };
}
