import { Coins } from 'lucide-react';
import { plural } from '../lib/options.js';

const LEVELS = {
  easy: { name: 'Easy', color: 'text-wellness' },
  medium: { name: 'Medium', color: 'text-star' },
  hard: { name: 'Hard', color: 'text-health' },
};

// How hard a task is and what it pays. Its steps pay nothing of their own.
export function Worth({ task }) {
  if (!task.coins) return null;
  const level = LEVELS[task.difficulty];
  return (
    <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-raised px-2.5 py-0.5 text-xs font-extrabold">
      {level && <span className={level.color}>{level.name}</span>}
      <Coins aria-hidden="true" className="size-3.5 text-star" strokeWidth={2.5} />
      <span aria-hidden="true">{task.coins}</span>
      <span className="sr-only">{plural(task.coins, 'coin')}</span>
    </span>
  );
}
