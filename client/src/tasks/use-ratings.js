import { useEffect, useRef, useState } from 'react';

const needsRating = ({ status, parentId, difficulty }) =>
  status === 'open' && !parentId && difficulty === null;

/**
 * Has the AI choose a difficulty for the tasks on the screen that have none yet, and hands the
 * rated tasks to `onRated`. Returns whether the Coach, who does this, is switched off.
 */
export function useRatings(request, tasks, onRated) {
  const [isCoachOff, setIsCoachOff] = useState(false);
  // Asked once for the same tasks, however often the screen changes.
  const unrated = tasks
    .filter(needsRating)
    .map(({ id, title }) => `${id} ${title}`)
    .sort()
    .join('\n');
  const latest = useRef(onRated);
  useEffect(() => {
    latest.current = onRated;
  }, [onRated]);

  useEffect(() => {
    if (!unrated) return undefined;
    let current = true;
    request('/tasks/rate', { method: 'POST' })
      .then(({ enabled, rated }) => {
        if (!current) return;
        setIsCoachOff(!enabled);
        if (rated.length > 0) latest.current(rated);
      })
      .catch(() => {}); // Only extra. An unrated task pays like an easy one.
    return () => {
      current = false;
    };
  }, [request, unrated]);

  return isCoachOff && Boolean(unrated);
}
