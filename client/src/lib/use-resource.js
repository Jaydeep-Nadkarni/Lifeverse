import { useCallback, useEffect, useState } from 'react';
import { onApp } from '../phone/bridge.js';

// Loads `path`. status: loading | ready (with data) | failed (with message)
// `reload` keeps showing the current data; `retry` goes back to loading.
export function useResource(request, path) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    request(path)
      .then((data) => current && setResult({ path, status: 'ready', data }))
      .catch((error) => current && setResult({ path, status: 'failed', message: error.message }));
    return () => {
      current = false;
    };
  }, [request, path, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  // The user came back to the app, or a slow server has answered.
  useEffect(() => onApp('fresh', reload), [reload]);
  const retry = useCallback(() => {
    setResult(null);
    reload();
  }, [reload]);
  const setData = useCallback(
    (change) => setResult((state) => ({ ...state, data: change(state.data) })),
    [],
  );

  const state = result?.path === path ? result : { status: 'loading' };
  return { state, reload, retry, setData };
}
