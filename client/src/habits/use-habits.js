import { useCallback, useEffect, useState } from 'react';

// status: loading | ready (with habits, archived ones included) | failed (with message)
export function useHabits(request) {
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    request('/habits?includeArchived=true')
      .then((habits) => current && setState({ status: 'ready', habits }))
      .catch((error) => current && setState({ status: 'failed', message: error.message }));
    return () => {
      current = false;
    };
  }, [request, attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((value) => value + 1);
  }, []);

  const create = useCallback(
    async (input) => {
      const created = await request('/habits', { method: 'POST', body: input });
      setState((state) => ({ ...state, habits: [...state.habits, created] }));
    },
    [request],
  );

  const update = useCallback(
    async (id, changes) => {
      const updated = await request(`/habits/${id}`, { method: 'PATCH', body: changes });
      setState((state) => ({
        ...state,
        habits: state.habits.map((habit) => (habit.id === id ? updated : habit)),
      }));
    },
    [request],
  );

  return { state, retry, create, update };
}
