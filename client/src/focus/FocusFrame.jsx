import { Maximize, Minimize } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '../components/ui.jsx';
import { useBackStep } from '../phone/bridge.js';
import { SoundPicker } from './SoundPicker.jsx';

const ignore = () => {};

// Holds the timer before, during and after a session, so that sound and full screen carry on.
export function FocusFrame({ children }) {
  const [full, setFull] = useState(false);
  useBackStep(full, () => setFull(false));

  // The timer fills the page. The browser also hides itself where that is allowed, which it is not
  // on every phone.
  useEffect(() => {
    if (!full) return undefined;
    const leave = () => setFull(false);
    const onKey = (event) => event.key === 'Escape' && leave();
    const onChange = () => !document.fullscreenElement && leave();
    document.documentElement.requestFullscreen?.().catch(ignore);
    document.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onChange);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onChange);
      if (document.fullscreenElement) document.exitFullscreen().catch(ignore);
    };
  }, [full]);

  return (
    <div className={`overflow-hidden p-5 sm:p-8 ${full ? 'focus-full' : 'card rounded-3xl'}`}>
      {children}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <SoundPicker />
        <Button
          variant="secondary"
          size="sm"
          icon={full ? Minimize : Maximize}
          onClick={() => setFull(!full)}
        >
          {full ? 'Leave full screen' : 'Full screen'}
        </Button>
      </div>
    </div>
  );
}
