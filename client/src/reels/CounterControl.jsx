import { Check } from 'lucide-react';
import { useState } from 'react';
import { Switch } from '../components/Switch.jsx';
import { Button, Card, Hint, Segments } from '../components/ui.jsx';
import { COLORS, SIZES } from './counter.js';
import { Planet } from './Planet.jsx';

const LOOKS = [
  { value: 'planet', label: 'With planet' },
  { value: 'number', label: 'Only number' },
];
const SIZE_OPTIONS = [
  { value: 's', label: 'Small' },
  { value: 'm', label: 'Medium' },
  { value: 'l', label: 'Large' },
];
const LEAST_SOLID = 40;
const TITLE = 'font-extrabold';

function Preview({ counter, solid, watched, mood }) {
  const { back, front } = COLORS[counter.color];
  const height = SIZES[counter.size];
  return (
    <div
      role="img"
      aria-label={`Preview: ${watched}`}
      className="grid h-28 place-items-center rounded-2xl bg-linear-to-br from-career via-health to-wealth"
    >
      <span
        className="flex items-center rounded-full font-bold tabular-nums shadow-lg"
        style={{
          height,
          fontSize: height / 2,
          gap: height * 0.14,
          padding: `0 ${height * 0.4}px 0 ${height * (counter.planet ? 0.12 : 0.4)}px`,
          background: back,
          color: front,
          opacity: solid / 100,
        }}
      >
        {counter.planet && <Planet mood={mood} className="h-4/5" />}
        {watched}
      </span>
    </div>
  );
}

// How the counter above the videos looks. The phone keeps it, and each choice is saved at once.
export function CounterControl({ counter, watched, mood, onChange }) {
  const [solid, setSolid] = useState(counter.solid);
  const saveSolid = () => solid !== counter.solid && onChange({ solid });
  return (
    <Card aria-label="Counter" className="flex flex-col gap-5">
      <Switch
        label="Counter above the videos"
        hint="How many you watched today"
        checked={counter.shown}
        onChange={(shown) => onChange({ shown })}
      />
      {counter.shown && (
        <>
          {counter.hiddenToday && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-note px-4 py-2.5">
              <p className="text-sm font-bold">You closed it for today.</p>
              <Button size="sm" onClick={() => onChange({ hiddenToday: false })}>
                Show it again
              </Button>
            </div>
          )}
          <Preview counter={counter} solid={solid} watched={watched} mood={mood} />
          <div className="flex flex-col gap-2">
            <h3 className={TITLE}>Look</h3>
            <Segments
              label="Look"
              options={LOOKS}
              value={counter.planet ? 'planet' : 'number'}
              onChange={(look) => onChange({ planet: look === 'planet' })}
            />
            {counter.planet && <Hint>The planet gets sleepy as you watch more.</Hint>}
          </div>
          <div className="flex flex-col gap-2">
            <h3 className={TITLE}>Size</h3>
            <Segments
              label="Size"
              options={SIZE_OPTIONS}
              value={counter.size}
              onChange={(size) => onChange({ size })}
            />
          </div>
          <div className="flex flex-col gap-2">
            <h3 className={TITLE}>Colour</h3>
            <div role="group" aria-label="Colour" className="flex flex-wrap gap-3">
              {Object.entries(COLORS).map(([id, { name, back, front }]) => (
                <button
                  key={id}
                  type="button"
                  aria-label={name}
                  aria-pressed={counter.color === id}
                  onClick={() => onChange({ color: id })}
                  className={`grid size-11 place-items-center rounded-full border border-line ${
                    counter.color === id ? 'ring-3 ring-paper ring-offset-3 ring-offset-dusk' : ''
                  }`}
                  style={{ background: back, color: front }}
                >
                  {counter.color === id && (
                    <Check aria-hidden="true" className="size-5" strokeWidth={3} />
                  )}
                </button>
              ))}
            </div>
          </div>
          <label className="flex flex-col gap-1 font-extrabold">
            See-through
            <input
              type="range"
              min={0}
              max={100 - LEAST_SOLID}
              step={10}
              value={100 - solid}
              aria-valuetext={`${100 - solid} percent`}
              onChange={(event) => setSolid(100 - Number(event.target.value))}
              onPointerUp={saveSolid}
              // The finger only scrolled the page.
              onPointerCancel={() => setSolid(counter.solid)}
              onKeyUp={saveSolid}
              onBlur={saveSolid}
              style={{ '--share': (100 - solid) / (100 - LEAST_SOLID) }}
              className="slider slider-small"
            />
          </label>
          <Hint>
            Above a video, drag the counter where you like it. To close it for today, tap it and
            then the cross, or drag it down onto the cross.
          </Hint>
          {counter.moved && (
            <Button
              variant="secondary"
              size="sm"
              className="self-start"
              onClick={() => onChange({ moved: false })}
            >
              Put it back at the top
            </Button>
          )}
        </>
      )}
    </Card>
  );
}
