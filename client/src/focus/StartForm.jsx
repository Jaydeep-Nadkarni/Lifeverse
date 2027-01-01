import { Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, ErrorText } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';
import { TimerPanel } from './TimerPanel.jsx';

const MIN = 5;
const MAX = 120;
const STEP = 5;
const PRESETS = [15, 25, 45, 60];
const MARKS = [5, 30, 60, 90, 120];
const CLOCK_MS = 15_000;
const shareOf = (minutes) => (minutes - MIN) / (MAX - MIN);

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CLOCK_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function LengthSlider({ minutes, onChange }) {
  return (
    <div>
      <input
        type="range"
        min={MIN}
        max={MAX}
        step={STEP}
        value={minutes}
        aria-label="Length"
        aria-valuetext={`${minutes} minutes`}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ '--share': shareOf(minutes) }}
        className="slider"
      />
      <div aria-hidden="true" className="slider-marks relative h-5 text-xs font-bold text-muted">
        {MARKS.map((mark) => (
          <span key={mark} style={{ '--share': shareOf(mark) }} className="absolute tabular-nums">
            {mark}
          </span>
        ))}
      </div>
    </div>
  );
}

export function StartForm({ onStart }) {
  const [minutes, setMinutes] = useState(25);
  const { busy, error, run } = useAction();
  const end = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(
    useNow() + minutes * 60_000,
  );

  return (
    <TimerPanel progress={0} minutes={minutes}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          run(() => onStart({ plannedMinutes: minutes }));
        }}
        className="flex w-full flex-col gap-4 sm:gap-6"
      >
        <div className="text-center">
          <p className="font-display leading-none font-extrabold tracking-tight">
            <span className="text-8xl tabular-nums">{minutes}</span>
            <span className="ml-2 text-3xl text-muted">min</span>
          </p>
          <p className="mt-2 font-bold text-muted">Ends at about {end}</p>
        </div>
        <LengthSlider minutes={minutes} onChange={setMinutes} />
        <div role="group" aria-label="Common lengths" className="grid grid-cols-4 gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              aria-pressed={minutes === preset}
              onClick={() => setMinutes(preset)}
              className={`min-h-10 rounded-full text-sm font-extrabold transition ${
                minutes === preset
                  ? 'bg-star/15 text-star ring-1 ring-star/60'
                  : 'bg-raised text-muted hover:text-paper'
              }`}
            >
              {preset} min
            </button>
          ))}
        </div>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" icon={Play} disabled={busy} className="min-h-14 w-full text-lg">
          {busy ? 'Starting…' : 'Start'}
        </Button>
      </form>
    </TimerPanel>
  );
}
