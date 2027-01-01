import { RefreshCw } from 'lucide-react';
import { Button, Card, Hint } from '../components/ui.jsx';
import { formatMoment } from '../lib/dates.js';
import { askScreens, useScreens } from './use-screens.js';

const TEXT = {
  idle: 'The app looks for a new version when you open it.',
  checking: 'Looking for a new version…',
  latest: 'You have the newest version.',
  ready: 'A new version is ready. It comes by itself the next time the app starts.',
  needsApp: 'The newest version needs the new LIFEVERSE app. Please install it.',
  failed: 'Could not look for a new version. The app tries again later.',
};

// The screens update themselves. Only what the phone itself does needs a new app.
export function AppVersion() {
  const screens = useScreens();
  if (!screens) return null;
  const { status, changedAt } = screens;
  return (
    <Card aria-label="Updates" className="flex flex-col items-start gap-3">
      <h2 className="text-xl font-extrabold">Updates</h2>
      <p role="status" className="font-bold">
        {TEXT[status]}
      </p>
      {changedAt && <Hint>This version is from {formatMoment(changedAt * 1000)}.</Hint>}
      {status === 'ready' ? (
        <Button size="sm" onClick={() => askScreens('show')}>
          Show it now
        </Button>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          icon={RefreshCw}
          disabled={status === 'checking'}
          onClick={() => askScreens('check')}
        >
          Look for updates
        </Button>
      )}
    </Card>
  );
}
