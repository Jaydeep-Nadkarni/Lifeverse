import { useCallback } from 'react';
import { useResource } from '../lib/use-resource.js';

// Archived goals are included.
export function useGoals(request) {
  const { state, retry, setData } = useResource(request, '/habits?includeArchived=true');

  const create = useCallback(
    async (input) => {
      const created = await request('/habits', { method: 'POST', body: input });
      setData((goals) => [...goals, created]);
    },
    [request, setData],
  );

  const update = useCallback(
    async (id, changes) => {
      const updated = await request(`/habits/${id}`, { method: 'PATCH', body: changes });
      setData((goals) => goals.map((goal) => (goal.id === id ? updated : goal)));
    },
    [request, setData],
  );

  return { state, retry, create, update };
}
