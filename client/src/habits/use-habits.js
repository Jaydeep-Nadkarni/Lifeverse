import { useCallback } from 'react';
import { useResource } from '../lib/use-resource.js';

// Archived habits are included.
export function useHabits(request) {
  const { state, retry, setData } = useResource(request, '/habits?includeArchived=true');

  const create = useCallback(
    async (input) => {
      const created = await request('/habits', { method: 'POST', body: input });
      setData((habits) => [...habits, created]);
    },
    [request, setData],
  );

  const update = useCallback(
    async (id, changes) => {
      const updated = await request(`/habits/${id}`, { method: 'PATCH', body: changes });
      setData((habits) => habits.map((habit) => (habit.id === id ? updated : habit)));
    },
    [request, setData],
  );

  return { state, retry, create, update };
}
