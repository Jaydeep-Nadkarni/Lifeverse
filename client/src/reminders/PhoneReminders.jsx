import { BellRing } from 'lucide-react';
import { useState } from 'react';
import { Switch } from '../components/Switch.jsx';
import { Button, Card, FIELD, Hint } from '../components/ui.jsx';
import { fromTimeText } from '../lib/time.js';
import { callApp, inApp } from '../phone/bridge.js';
import { usePhoneReminders } from './use-phone-reminders.js';

const KINDS = [
  { id: 'tasks', label: 'Tasks with a time', hint: 'At the time you planned.' },
  { id: 'morning', label: 'Plan of the day', hint: 'In the morning.', hasTime: true },
  {
    id: 'evening',
    label: 'How was your day',
    hint: 'In the evening, unless everything is already noted.',
    hasTime: true,
  },
  {
    id: 'wake',
    label: 'Time to get up',
    hint: 'At the time of your wake-up goal. It is a notification and not a loud alarm.',
  },
  { id: 'report', label: 'Weekly report', hint: 'On Sunday.', hasTime: true },
];
const toTimeText = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

// Given by the phone itself, so they also come while LIFEVERSE is closed.
export function PhoneReminders({ children }) {
  const { status, set } = usePhoneReminders();
  const isAnyOn = status && Object.values(status.kinds).some(({ on }) => on);
  return (
    <Card aria-label="Notifications" className="flex flex-col gap-4">
      <h2 className="text-lg font-extrabold">Notifications</h2>
      {children}
      {status &&
        KINDS.map(({ id, label, hint, hasTime }) => {
          const { on, minutes } = status.kinds[id];
          return (
            <div key={id} className="flex flex-col gap-2">
              <Switch label={label} hint={hint} checked={on} onChange={(next) => set(id, next)} />
              {on && hasTime && (
                <input
                  type="time"
                  required
                  aria-label={`${label}: time`}
                  defaultValue={toTimeText(minutes)}
                  onBlur={({ target: { value } }) =>
                    value && value !== toTimeText(minutes) && set(id, true, fromTimeText(value))
                  }
                  className={`${FIELD} self-start`}
                />
              )}
            </div>
          );
        })}
      {isAnyOn && !status.allowed && (
        <div className="flex flex-col items-start gap-2">
          <p className="font-bold">Notifications are off for LIFEVERSE, so none of these come.</p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => callApp('alert', { action: 'openNotificationSettings' })}
          >
            Open notification settings
          </Button>
        </div>
      )}
      {isAnyOn && status.allowed && !status.exact && (
        <div className="flex flex-col items-start gap-2">
          <Hint>
            They may come some minutes late. Allow alarms and reminders to get them on time.
          </Hint>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => callApp('alert', { action: 'openExactAlarmSettings' })}
          >
            Allow alarms and reminders
          </Button>
        </div>
      )}
    </Card>
  );
}

const ASKED = 'lifeverse.remindersAsked';

// Asked once on Today. Everything can be changed in the profile later.
export function RemindersInvite() {
  const [open, setOpen] = useState(() => inApp() && !localStorage.getItem(ASKED));
  const { status, set } = usePhoneReminders(open);
  if (!open || !status || Object.values(status.kinds).some(({ on }) => on)) return null;

  const close = () => {
    localStorage.setItem(ASKED, 'yes');
    setOpen(false);
  };
  async function turnOn() {
    for (const { id } of KINDS) await set(id, true);
    close();
  }
  return (
    <Card aria-label="Reminders" className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <BellRing aria-hidden="true" className="size-7 shrink-0 text-star" />
        <h2 className="text-lg font-extrabold">Shall I remind you?</h2>
      </div>
      <p className="text-muted">
        Of tasks with a time, your morning plan, getting up, a short look back in the evening and
        the weekly report. You can change each of them in your profile.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={turnOn}>Turn on</Button>
        <Button variant="quiet" onClick={close}>
          No, thanks
        </Button>
      </div>
    </Card>
  );
}
