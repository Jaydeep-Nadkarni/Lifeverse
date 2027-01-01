import { useState } from 'react';
import { inApp } from '../phone/bridge.js';
import { FocusAlertSettings } from '../phone/FocusAlertSettings.jsx';
import { NotificationSettings } from '../reminders/NotificationSettings.jsx';
import { AccountData } from './AccountData.jsx';
import { Button, Card, ErrorText, FIELD, Hint, LABEL, PageHeader } from './ui.jsx';

export function ProfileScreen({ user, onSave, request, onDeleted }) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [timezone, setTimezone] = useState(user.timezone);
  const [save, setSave] = useState({ status: 'idle' });

  // The saved zone may be missing from this browser's list, so it is always added.
  const [timezones] = useState(() =>
    [...new Set(['UTC', user.timezone, ...Intl.supportedValuesOf('timeZone')])].sort(),
  );
  const unchanged = displayName.trim() === user.displayName && timezone === user.timezone;

  function edit(setter) {
    return (event) => {
      setter(event.target.value);
      setSave({ status: 'idle' });
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSave({ status: 'saving' });
    try {
      await onSave({ displayName, timezone });
      setSave({ status: 'saved' });
    } catch (error) {
      setSave({ status: 'failed', message: error.message });
    }
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader title="Profile" />
      <Card as="form" onSubmit={handleSubmit} className="flex flex-col gap-5">
        <label className={LABEL}>
          Display name
          <input
            required
            maxLength={80}
            autoComplete="name"
            value={displayName}
            onChange={edit(setDisplayName)}
            className={FIELD}
          />
        </label>
        <div className="flex flex-col gap-1.5">
          <label className={LABEL}>
            Timezone
            <select value={timezone} onChange={edit(setTimezone)} className={FIELD}>
              {timezones.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <Hint>Decides when your day starts and ends.</Hint>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Button
            type="submit"
            disabled={unchanged || !displayName.trim() || save.status === 'saving'}
          >
            {save.status === 'saving' ? 'Saving…' : 'Save changes'}
          </Button>
          {save.status === 'saved' && (
            <p role="status" className="text-sm font-bold text-muted">
              Saved
            </p>
          )}
          <ErrorText>{save.status === 'failed' && save.message}</ErrorText>
        </div>
      </Card>
      {inApp() ? <FocusAlertSettings /> : <NotificationSettings />}
      <AccountData request={request} onDeleted={onDeleted} />
    </div>
  );
}
