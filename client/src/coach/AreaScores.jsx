import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { PillarIcon } from '../components/ui.jsx';
import { pillarName } from '../lib/options.js';

function trendOf({ score, previousScore }) {
  if (score === null || previousScore === null || score === previousScore) return [Minus, 'same'];
  return score > previousScore ? [TrendingUp, 'up'] : [TrendingDown, 'down'];
}

// The last seven days at a glance. A tap asks the Coach about that area.
export function AreaScores({ areas, disabled, onAsk }) {
  return (
    <ul aria-label="Your last seven days" className="grid grid-cols-4 gap-2">
      {areas.map((area) => {
        const [Trend, direction] = trendOf(area);
        const name = pillarName(area.pillar);
        const score = area.score ?? '–';
        return (
          <li key={area.pillar}>
            <button
              type="button"
              disabled={disabled}
              aria-label={`${name}: ${area.score ?? 'no score yet'}, ${direction}. Ask the Coach about it.`}
              onClick={() => onAsk(area.pillar)}
              className="card flex w-full flex-col items-center gap-1 rounded-2xl px-1 py-3 transition hover:border-star"
            >
              <PillarIcon pillar={area.pillar} className="size-8 rounded-lg" />
              <span className="text-xs font-bold text-muted">{name}</span>
              <span className="flex items-center gap-1 text-lg leading-none font-extrabold tabular-nums">
                {score}
                <Trend aria-hidden="true" className="size-3.5 text-muted" />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
