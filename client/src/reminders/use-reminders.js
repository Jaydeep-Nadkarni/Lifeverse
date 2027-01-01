import { useCallback, useEffect, useState } from 'react';
import { notify } from './notify.js';

const REFRESH_MS = 5 * 60_000;
const changesTasks = (path, options) =>
  (options?.method ?? 'GET') !== 'GET' && /^\/(tasks|coach)/.test(path);

// Reminds of tasks with a time while LIFEVERSE is open. `due` holds the ones not yet dismissed.
export function useReminders(send) {
  const [upcoming, setUpcoming] = useState([]);
  const [due, setDue] = useState([]);

  const refresh = useCallback(
    () =>
      send('/tasks/reminders')
        .then(setUpcoming)
        .catch(() => {}), // Tried again in five minutes.
    [send],
  );
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    const timers = upcoming.map((task) =>
      setTimeout(() => {
        setDue((list) => [...list.filter(({ id }) => id !== task.id), task]);
        notify(task.title, `Planned for ${task.dueTime}`);
      }, task.inMs),
    );
    return () => timers.forEach(clearTimeout);
  }, [upcoming]);

  const request = useCallback(
    async (path, options) => {
      const result = await send(path, options);
      if (changesTasks(path, options)) refresh();
      return result;
    },
    [send, refresh],
  );
  const dismiss = useCallback((id) => setDue((list) => list.filter((task) => task.id !== id)), []);
  return { request, due, dismiss };
}
