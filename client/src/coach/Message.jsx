import { Check, Copy, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { RichText } from '../components/RichText.jsx';
import { ErrorText } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';
import { Avatar } from './Avatar.jsx';

const formatTime = (instant) =>
  new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(new Date(instant));

const SMALL = 'inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-bold';

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  if (!navigator.clipboard) return null;
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard.writeText(text).then(
          () => setCopied(true),
          () => {},
        )
      }
      className={`${SMALL} text-muted hover:bg-raised hover:text-paper`}
    >
      {copied ? (
        <Check aria-hidden="true" className="size-3.5" />
      ) : (
        <Copy aria-hidden="true" className="size-3.5" />
      )}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

// Something the Coach did while answering.
function Action({ action, onUndo }) {
  const { busy, error, run } = useAction();
  const { summary, undone, canUndo } = action;
  return (
    <li className="rounded-xl bg-wellness/10 px-3 py-2 text-sm">
      <div className="flex items-start gap-2">
        {undone ? (
          <Undo2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted" />
        ) : (
          <Check
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-wellness"
            strokeWidth={3}
          />
        )}
        <span className={`min-w-0 flex-1 font-bold break-words ${undone ? 'text-muted' : ''}`}>
          {summary}
          {undone && ' Undone.'}
        </span>
        {canUndo && (
          <button
            type="button"
            disabled={busy}
            aria-label={`Undo: ${summary}`}
            onClick={() => run(() => onUndo(action.id))}
            className={`${SMALL} -my-1 text-star hover:bg-raised`}
          >
            Undo
          </button>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

export function Message({ message, onUndo }) {
  const { role, text, createdAt, actions = [] } = message;
  if (role === 'user') {
    return (
      <li className="flex animate-pop flex-col items-end gap-1">
        <p className="max-w-[85%] rounded-3xl rounded-br-lg bg-star px-4 py-2.5 font-bold break-words whitespace-pre-wrap text-ink">
          <span className="sr-only">You: </span>
          {text}
        </p>
        {createdAt && (
          <time dateTime={createdAt} className="px-2 text-xs font-semibold text-muted">
            {formatTime(createdAt)}
          </time>
        )}
      </li>
    );
  }
  return (
    <li className="flex animate-pop items-start gap-2.5">
      <Avatar />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <div className="card flex max-w-[40rem] flex-col gap-3 rounded-3xl rounded-tl-lg px-4 py-3 font-semibold">
          <span className="sr-only">Coach: </span>
          <RichText text={text} />
          {actions.length > 0 && (
            <ul aria-label="Done by the Coach" className="flex flex-col gap-1.5">
              {actions.map((action) => (
                <Action key={action.id} action={action} onUndo={onUndo} />
              ))}
            </ul>
          )}
        </div>
        {createdAt && (
          <div className="flex items-center gap-1 pl-2">
            <time dateTime={createdAt} className="text-xs font-semibold text-muted">
              {formatTime(createdAt)}
            </time>
            <CopyButton text={text} />
          </div>
        )}
      </div>
    </li>
  );
}

export const Thinking = () => (
  <li className="flex animate-pop items-center gap-2.5">
    <Avatar />
    <p className="card flex items-center gap-1.5 rounded-3xl rounded-tl-lg px-4 py-4">
      <span className="sr-only">The Coach is thinking…</span>
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          aria-hidden="true"
          style={{ animationDelay: `${delay}ms` }}
          className="size-2 animate-bounce rounded-full bg-star"
        />
      ))}
    </p>
  </li>
);
