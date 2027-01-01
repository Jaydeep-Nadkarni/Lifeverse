import { Coins } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, ErrorText, Hint, PillarIcon } from '../components/ui.jsx';
import { pillarName, plural } from '../lib/options.js';

function LevelBar({ district }) {
  const { level, points, levelStartsAt, nextLevelAt } = district;
  const name = pillarName(district.district);
  return (
    <div>
      <progress
        aria-label={`${name}: progress to level ${level + 1}`}
        style={{ '--bar': `var(--color-${district.district})` }}
        value={points - levelStartsAt}
        max={nextLevelAt - levelStartsAt}
        className="h-2.5 w-full"
      />
      <Hint>
        {nextLevelAt - points} XP to level {level + 1}
      </Hint>
    </div>
  );
}

export function DistrictCard({ district, onOpen }) {
  const name = pillarName(district.district);
  return (
    <Card as="li" pillar={district.district} className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <PillarIcon pillar={district.district} />
        <div>
          <h2 className="font-extrabold">{name}</h2>
          <p className="text-sm font-bold text-muted">
            Level {district.level} · {plural(district.buildings.length, 'building')}
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="ml-auto"
          aria-label={`Visit ${name}`}
          onClick={() => onOpen(district.district)}
        >
          Visit
        </Button>
      </div>
      <LevelBar district={district} />
    </Card>
  );
}

// One district up close, with the shop for its decorations.
export function DistrictPanel({ district, city, onBuy, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  // Kept after a failure, so that trying again cannot buy the same thing twice.
  const [purchase, setPurchase] = useState(null);
  const name = pillarName(district.district);
  const { shop, coins, maxDecorations } = city;
  const full = district.decorations.length >= maxDecorations;

  async function buy(type) {
    const next = purchase?.type === type ? purchase : { type, clientId: crypto.randomUUID() };
    setPurchase(next);
    setBusy(true);
    setError(null);
    try {
      await onBuy({ ...next, district: district.district });
      setPurchase(null);
    } catch (failure) {
      setError(failure.message);
    }
    setBusy(false);
  }

  return (
    <Card pillar={district.district} aria-label={`${name} district`} className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <PillarIcon pillar={district.district} />
        <div>
          <h2 className="text-lg font-extrabold">{name}</h2>
          <p className="text-sm font-bold text-muted">
            Level {district.level} · {plural(district.buildings.length, 'building')}
          </p>
        </div>
        <Button variant="secondary" size="sm" className="ml-auto" onClick={onClose}>
          Whole city
        </Button>
      </div>
      <LevelBar district={district} />
      <div>
        <h3 className="font-extrabold">Decorate</h3>
        <Hint>
          {full
            ? 'This district is full.'
            : `You have ${plural(coins, 'coin')} and room for ${maxDecorations - district.decorations.length} more. Decorations are only for fun.`}
        </Hint>
      </div>
      <ErrorText>{error}</ErrorText>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {shop.map(({ type, name: item, price }) => (
          <li key={type}>
            <button
              type="button"
              disabled={busy || full || coins < price}
              aria-label={`Buy ${item} for ${plural(price, 'coin')}`}
              onClick={() => buy(type)}
              className="flex h-full w-full flex-col items-center gap-1 rounded-2xl bg-raised p-3 text-center font-extrabold transition hover:bg-line disabled:opacity-50 disabled:hover:bg-line"
            >
              {item}
              <span className="flex items-center gap-1 text-sm text-star">
                <Coins aria-hidden="true" className="size-4" />
                {price}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
