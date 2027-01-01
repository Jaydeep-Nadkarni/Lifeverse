import { Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../components/ui.jsx';
import { askScreens, useScreens } from './use-screens.js';

// Says that a new version was downloaded. It also comes by itself at the next start of the app.
export function UpdateNotice() {
  const status = useScreens()?.status;
  const [dismissed, setDismissed] = useState(null);
  if (!['ready', 'needsApp'].includes(status) || dismissed === status) return null;
  return (
    <div
      role="status"
      className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-note px-5 py-3 font-bold"
    >
      <Sparkles aria-hidden="true" className="size-5 shrink-0 text-star" />
      <p className="min-w-0 flex-1">
        {status === 'ready'
          ? 'A new version is ready.'
          : 'The newest version needs the new LIFEVERSE app. Please install it.'}
      </p>
      {status === 'ready' && (
        <Button size="sm" onClick={() => askScreens('show')}>
          Show it
        </Button>
      )}
      <button
        type="button"
        aria-label="Later"
        onClick={() => setDismissed(status)}
        className="grid size-9 place-items-center rounded-full hover:bg-line"
      >
        <X aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}
