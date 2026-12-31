import { CircleAlert, CircleCheck, LoaderCircle, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fetchServiceStatus } from '../lib/service-status.js';

const VIEWS = {
  loading: { Icon: LoaderCircle, tone: 'text-slate-500', text: 'Checking the API…' },
  ready: { Icon: CircleCheck, tone: 'text-emerald-700', text: 'API and database are ready.' },
  not_ready: {
    Icon: CircleAlert,
    tone: 'text-amber-700',
    text: 'The API is running, but it cannot reach MongoDB.',
  },
  unreachable: { Icon: CircleAlert, tone: 'text-red-700', text: 'The API is not reachable.' },
};

export function ServiceStatus() {
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchServiceStatus(controller.signal)
      .then((next) => {
        if (!controller.signal.aborted) setStatus(next);
      })
      .catch(() => {}); // Only aborted requests reject.
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setStatus('loading');
    setAttempt((value) => value + 1);
  }

  const { Icon, tone, text } = VIEWS[status];
  return (
    <section
      aria-label="Service status"
      className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-4"
    >
      <p role="status" className={`flex items-center gap-2 ${tone}`}>
        <Icon aria-hidden="true" className="size-5 shrink-0" />
        {text}
      </p>
      <button
        type="button"
        onClick={retry}
        disabled={status === 'loading'}
        className="flex items-center gap-2 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
      >
        <RefreshCw aria-hidden="true" className="size-4" />
        Check again
      </button>
    </section>
  );
}
