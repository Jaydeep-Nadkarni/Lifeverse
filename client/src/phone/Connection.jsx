import { CloudOff, Hourglass, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../components/ui.jsx';
import { plural } from '../lib/options.js';
import { callApp } from './bridge.js';

const BOX = 'mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-note px-5 py-3 font-bold';

const kept = (waiting) => (waiting > 0 ? `${plural(waiting, 'change')} saved on this phone.` : '');

// Says when the page shows what the phone saved instead of what the server has.
export function Connection({ connection, notice, onDismiss }) {
  const { isOffline, isSlow, waiting } = connection;
  const [sending, setSending] = useState(false);
  const Icon = isOffline ? CloudOff : Hourglass;
  const text = isOffline ? 'You are offline.' : isSlow ? 'The server is waking up.' : '';

  async function send() {
    setSending(true);
    await callApp('sync').catch(() => {});
    setSending(false);
  }

  return (
    <div role="status">
      {(text || waiting > 0) && (
        <div className={BOX}>
          <Icon aria-hidden="true" className="size-5 shrink-0 text-star" />
          <p className="min-w-0 flex-1">{`${text} ${kept(waiting)}`.trim()}</p>
          {waiting > 0 && !isSlow && (
            <Button variant="secondary" size="sm" disabled={sending} onClick={send}>
              Send now
            </Button>
          )}
        </div>
      )}
      {notice && (
        <div className={BOX}>
          <p className="min-w-0 flex-1">{notice}</p>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={onDismiss}
            className="grid size-9 place-items-center rounded-full hover:bg-line"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
      )}
    </div>
  );
}
