import { CloudRain, VolumeX, Waves, Wind } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { playSound } from './sounds.js';

const SOUNDS = [
  { id: null, name: 'No sound', icon: VolumeX },
  { id: 'rain', name: 'Rain', icon: CloudRain },
  { id: 'waves', name: 'Waves', icon: Waves },
  { id: 'wind', name: 'Wind', icon: Wind },
];

// The sound stops when the timer page is left.
export function SoundPicker() {
  const [kind, setKind] = useState(null);
  const [volume, setVolume] = useState(0.5);
  const sound = useRef(null);

  useEffect(() => () => sound.current?.stop(), []);

  function choose(next) {
    sound.current?.stop();
    sound.current = next && playSound(next, volume);
    setKind(next);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div
        role="group"
        aria-label="Background sound"
        className="flex gap-1 rounded-full bg-raised p-1"
      >
        {SOUNDS.map(({ id, name, icon: Icon }) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            title={name}
            aria-pressed={kind === id}
            onClick={() => choose(id)}
            className={`grid size-10 place-items-center rounded-full transition ${
              kind === id ? 'bg-star text-ink' : 'text-muted hover:text-paper'
            }`}
          >
            <Icon aria-hidden="true" className="size-5" strokeWidth={2.5} />
          </button>
        ))}
      </div>
      {kind && (
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volume}
          aria-label="Volume"
          aria-valuetext={`${Math.round(volume * 100)} percent`}
          onChange={(event) => {
            const next = Number(event.target.value);
            setVolume(next);
            sound.current.setVolume(next);
          }}
          style={{ '--share': volume }}
          className="slider slider-small w-28"
        />
      )}
    </div>
  );
}
