import { LogOut } from 'lucide-react';
import { useState } from 'react';

const FIELD = 'rounded-md border border-slate-300 bg-white px-3 py-2';

export function ProfileScreen({ user, onSave, onSignOut }) {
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
    <section className="flex flex-col gap-6">
      <header className="flex items-center justify-between gap-4">
        <h1 className="min-w-0 truncate text-2xl font-semibold tracking-tight">
          Hello, {user.displayName}
        </h1>
        <button
          type="button"
          onClick={onSignOut}
          className="flex shrink-0 items-center gap-2 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
        >
          <LogOut aria-hidden="true" className="size-4" />
          Sign out
        </button>
      </header>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm font-medium">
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
        <label className="flex flex-col gap-1 text-sm font-medium">
          Timezone
          <select value={timezone} onChange={edit(setTimezone)} className={FIELD}>
            {timezones.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <span className="font-normal text-slate-600">Decides when your day starts and ends.</span>
        </label>
        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={unchanged || !displayName.trim() || save.status === 'saving'}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {save.status === 'saving' ? 'Saving…' : 'Save changes'}
          </button>
          {save.status === 'saved' && (
            <p role="status" className="text-sm text-emerald-700">
              Saved
            </p>
          )}
          {save.status === 'failed' && (
            <p role="alert" className="text-sm text-red-700">
              {save.message}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
