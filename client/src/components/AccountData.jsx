import { Download, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { callApp, inApp } from '../phone/bridge.js';
import { Button, Card, ErrorText, FIELD, Hint, LABEL } from './ui.jsx';

const CONFIRMATION = 'DELETE';

async function save(data) {
  const name = `lifeverse-${data.exportedAt.slice(0, 10)}.json`;
  const text = JSON.stringify(data, null, 2);
  if (inApp()) {
    await callApp('saveFile', { name, text });
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

// `onDeleted` runs once the account is gone.
export function AccountData({ request, onDeleted }) {
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState(null);

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(failure.message);
    }
    setBusy(false);
  }

  async function remove(event) {
    event.preventDefault();
    await run(async () => {
      await request('/me', { method: 'DELETE', body: { confirm: CONFIRMATION } });
      onDeleted();
    });
  }

  return (
    <Card aria-label="Your data" className="flex flex-col items-start gap-4">
      <h2 className="text-lg font-extrabold">Your data</h2>
      <Hint>Everything LIFEVERSE stores about you, in one file that you can keep.</Hint>
      <Button
        variant="secondary"
        size="sm"
        icon={Download}
        disabled={busy}
        onClick={() => run(async () => save(await request('/me/export')))}
      >
        Download my data
      </Button>
      {deleting ? (
        <form
          onSubmit={remove}
          className="flex w-full flex-col items-start gap-3 rounded-2xl border border-alert/50 p-4"
        >
          <p className="font-bold">
            This deletes your account, goals, tasks, timer history, coins and city for good. It
            cannot be undone.
          </p>
          <label className={LABEL}>
            Type {CONFIRMATION} to confirm
            <input
              autoComplete="off"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              className={FIELD}
            />
          </label>
          <div className="flex gap-2">
            <Button
              type="submit"
              variant="danger"
              size="sm"
              disabled={busy || typed !== CONFIRMATION}
            >
              Delete my account
            </Button>
            <Button variant="quiet" size="sm" onClick={() => setDeleting(false)}>
              Keep it
            </Button>
          </div>
        </form>
      ) : (
        <Button variant="danger" size="sm" icon={Trash2} onClick={() => setDeleting(true)}>
          Delete account…
        </Button>
      )}
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
