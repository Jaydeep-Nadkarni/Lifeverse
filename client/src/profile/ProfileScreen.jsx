import { useState } from 'react';
import { inApp } from '../phone/bridge.js';
import { AppVersion } from '../phone/AppVersion.jsx';
import { FocusAlertSettings } from '../phone/FocusAlertSettings.jsx';
import { PhoneReminders } from '../reminders/PhoneReminders.jsx';
import { NotificationSettings } from '../reminders/NotificationSettings.jsx';
import { AccountData } from '../components/AccountData.jsx';
import { Button, Card, ErrorText, FIELD, Hint, LABEL, PageHeader } from '../components/ui.jsx';
import { BirthField, GenderField } from './AboutFields.jsx';
import { Select } from '../fields/Select.jsx';
import { Badges } from './Badges.jsx';
import { HeightField } from './HeightField.jsx';
import { LookSettings } from './LookSettings.jsx';
import { ProfileCard } from './ProfileCard.jsx';

export function ProfileScreen({ user, onSave, request, accountRequest, onDeleted }) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [motto, setMotto] = useState(user.motto ?? '');
  const [heightCm, setHeightCm] = useState(user.heightCm ?? null);
  const [birthDate, setBirthDate] = useState(user.birthDate ?? null);
  const [gender, setGender] = useState(user.gender ?? null);
  const [timezone, setTimezone] = useState(user.timezone);
  const [save, setSave] = useState({ status: 'idle' });

  // The saved zone may be missing from this browser's list, so it is always added.
  const [timezones] = useState(() =>
    [...new Set(['UTC', user.timezone, ...Intl.supportedValuesOf('timeZone')])].sort(),
  );
  const unchanged =
    displayName.trim() === user.displayName &&
    motto.trim() === (user.motto ?? '') &&
    heightCm === (user.heightCm ?? null) &&
    birthDate === (user.birthDate ?? null) &&
    gender === (user.gender ?? null) &&
    timezone === user.timezone;

  const change = (setter) => (value) => {
    setter(value);
    setSave({ status: 'idle' });
  };
  const edit = (setter) => (event) => change(setter)(event.target.value);

  async function handleSubmit(event) {
    event.preventDefault();
    setSave({ status: 'saving' });
    try {
      await onSave({ displayName, motto, birthDate, gender, heightCm, timezone });
      setSave({ status: 'saved' });
    } catch (error) {
      setSave({ status: 'failed', message: error.message });
    }
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader title="Profile" />
      <ProfileCard user={user} request={request} onSave={onSave} />
      <Badges request={request} />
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
        <label className={LABEL}>
          Motto
          <input
            maxLength={100}
            placeholder="A few words that keep you going"
            value={motto}
            onChange={edit(setMotto)}
            className={FIELD}
          />
        </label>
        <div className="grid gap-5 sm:grid-cols-2">
          <BirthField value={birthDate} onChange={change(setBirthDate)} />
          <GenderField value={gender} onChange={change(setGender)} />
        </div>
        <HeightField
          key={user.weightUnit}
          cm={heightCm}
          weightUnit={user.weightUnit}
          onChange={change(setHeightCm)}
        />
        <div className="flex flex-col gap-1.5">
          <Select
            label="Timezone"
            options={timezones.map((name) => ({ value: name, label: name.replaceAll('_', ' ') }))}
            value={timezone}
            onChange={change(setTimezone)}
          />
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
      <LookSettings user={user} onSave={onSave} />
      {inApp() ? (
        <PhoneReminders>
          <FocusAlertSettings />
        </PhoneReminders>
      ) : (
        <NotificationSettings />
      )}
      {inApp() && <AppVersion />}
      <AccountData request={accountRequest} onDeleted={onDeleted} />
    </div>
  );
}
