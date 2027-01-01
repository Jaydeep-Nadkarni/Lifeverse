import { useState } from 'react';
import { Button, Card, Hint } from '../components/ui.jsx';
import { askForNotifications, notificationState } from './notify.js';

const TEXT = {
  granted: 'On. To turn them off, change the permission for this site in your browser.',
  denied: 'Blocked. To turn them on, change the permission for this site in your browser.',
  default: 'Off. Reminders then show only inside the page.',
  unsupported: 'This browser has no notifications, so reminders show inside the page.',
};

export function NotificationSettings() {
  const [state, setState] = useState(notificationState);
  return (
    <Card aria-label="Notifications" className="flex flex-col items-start gap-3">
      <h2 className="text-lg font-extrabold">Notifications</h2>
      <Hint>
        For tasks with a time and for the end of the timer. They work while LIFEVERSE is open
        in a tab.
      </Hint>
      <p className="font-bold">{TEXT[state]}</p>
      {state === 'default' && (
        <Button
          variant="secondary"
          size="sm"
          onClick={async () => setState(await askForNotifications())}
        >
          Turn on notifications
        </Button>
      )}
    </Card>
  );
}
