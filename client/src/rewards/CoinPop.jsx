import { Coins } from 'lucide-react';
import { useEffect } from 'react';
import { plural } from '../lib/options.js';

const SHOWN_MS = 2_500;

// `gain` is { id, coins } for what was just earned, or null.
export function CoinPop({ gain, onDone }) {
  useEffect(() => {
    if (!gain) return undefined;
    const timer = setTimeout(onDone, SHOWN_MS);
    return () => clearTimeout(timer);
  }, [gain, onDone]);

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[calc(4rem+var(--space-top))] z-30 flex justify-center lg:top-6 lg:pl-60"
    >
      {gain && (
        <p
          key={gain.id}
          className="flex animate-pop items-center gap-2 rounded-full bg-star px-5 py-2.5 text-lg font-extrabold text-ink shadow-card"
        >
          <Coins aria-hidden="true" className="size-5" strokeWidth={2.5} />+
          {plural(gain.coins, 'coin')}
        </p>
      )}
    </div>
  );
}
