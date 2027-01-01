import { useEffect, useState } from 'react';
import { Switch } from '../components/Switch.jsx';
import { Button, Card } from '../components/ui.jsx';
import { callApp, onApp } from './bridge.js';

function describe({ enabled, allowed, exact }) {
  if (enabled && !allowed) return 'Notifications are off for LIFEVERSE, so there is no alert.';
  if (enabled && !exact) {
    return 'The alert may come late. Allow alarms and reminders to get it on time.';
  }
  return 'Also with the screen off or the app closed.';
}

// The alert at the end of the timer, which the phone itself gives.
export function FocusAlertSettings() {
  const [status, setStatus] = useState(null);
  const ask = (action) =>
    callApp('alert', { action })
      .then(setStatus)
      .catch(() => {});

  useEffect(() => {
    ask('status');
    // The user may come back from the phone's settings.
    return onApp('fresh', () => ask('status'));
  }, []);

  if (!status) return null;
  const { enabled, allowed, exact } = status;
  return (
    <Card aria-label="Notifications" className="flex flex-col items-start gap-3">
      <h2 className="text-lg font-extrabold">Notifications</h2>
      <Switch
        label="Alert me when time is up"
        hint={describe(status)}
        checked={enabled && allowed}
        onChange={(on) => ask(on ? 'turnOn' : 'turnOff')}
      />
      {enabled && !allowed && (
        <Button variant="secondary" size="sm" onClick={() => ask('openNotificationSettings')}>
          Open notification settings
        </Button>
      )}
      {enabled && allowed && !exact && (
        <Button variant="secondary" size="sm" onClick={() => ask('openExactAlarmSettings')}>
          Allow alarms and reminders
        </Button>
      )}
    </Card>
  );
}
