import { ArrowUp } from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { ErrorText } from '../components/ui.jsx';
import { dayOf, formatDate } from '../lib/dates.js';
import { plural } from '../lib/options.js';
import { AreaScores } from './AreaScores.jsx';
import { Message, Thinking } from './Message.jsx';
import { PROMPTS } from './prompts.js';
import { Proposals } from './Proposals.jsx';

const LONGEST = 1000;

const DayLine = ({ day, today }) => (
  <li className="self-center rounded-full bg-raised px-3 py-1 text-xs font-bold text-muted">
    {day === today ? 'Today' : formatDate(day)}
  </li>
);

function Composer({ text, setText, field, busy, onSend }) {
  const ready = Boolean(text.trim()) && !busy;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) onSend(text.trim());
      }}
      className="flex items-end gap-2 rounded-[1.75rem] border border-line bg-popup p-1.5 pl-5 shadow-card focus-within:border-star"
    >
      <textarea
        ref={field}
        rows={1}
        maxLength={LONGEST}
        aria-label="Message to the Coach"
        placeholder="Ask or tell me something"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
          event.preventDefault();
          if (ready) onSend(text.trim());
        }}
        className="field-sizing-content max-h-36 min-h-11 flex-1 resize-none bg-transparent py-2.5 font-semibold placeholder:text-muted/70 focus:outline-none"
      />
      <button
        type="submit"
        aria-label="Send"
        disabled={!ready}
        className="grid size-11 shrink-0 place-items-center rounded-full bg-star text-ink transition disabled:opacity-40"
      >
        <ArrowUp aria-hidden="true" className="size-5" strokeWidth={3} />
      </button>
    </form>
  );
}

const CHIP =
  'inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-line bg-popup px-3.5 text-sm font-bold transition hover:border-star disabled:opacity-50';

// One row, so that it takes no room from the conversation. On a phone the row can be swiped, and on
// a wide screen "More" shows the rest.
function Prompts({ busy, onPick }) {
  const [showsAll, setShowsAll] = useState(false);
  return (
    <div className="flex items-start gap-2 pb-2">
      <div
        role="group"
        aria-label="Ideas"
        className={`-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-1 sm:flex-wrap sm:px-0 ${showsAll ? '' : 'sm:max-h-9 sm:overflow-hidden'}`}
      >
        {PROMPTS.map((prompt) => (
          <button
            key={prompt.label}
            type="button"
            disabled={busy}
            onClick={() => {
              setShowsAll(false);
              onPick(prompt);
            }}
            className={CHIP}
          >
            <prompt.icon aria-hidden="true" className="size-4 text-star" />
            {prompt.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-expanded={showsAll}
        onClick={() => setShowsAll(!showsAll)}
        className={`${CHIP} max-sm:hidden`}
      >
        {showsAll ? 'Less' : 'More'}
      </button>
    </div>
  );
}

export function Chat({ coach, onSend, onAnswer, onUndo }) {
  const { summary, areas, messages, proposals, messagesLeft } = coach;
  const [text, setText] = useState('');
  // The message on its way, shown until the answer is there.
  const [sending, setSending] = useState(null);
  const [error, setError] = useState(null);
  const [today] = useState(() => dayOf(Date.now()));
  const field = useRef(null);
  const end = useRef(null);
  const lastId = messages.at(-1)?.id;
  const isBusy = Boolean(sending);

  useEffect(() => {
    if (lastId || sending) end.current?.scrollIntoView?.({ block: 'end' });
  }, [lastId, sending]);

  async function send(message) {
    setSending(message);
    setText('');
    setError(null);
    try {
      await onSend(message);
    } catch (failure) {
      setError(failure.message);
      setText(message);
    }
    setSending(null);
  }

  function pick({ send: message, start }) {
    if (message) {
      send(message);
      return;
    }
    setText(start);
    field.current?.focus();
  }

  return (
    <section aria-label="Conversation" className="flex flex-col gap-5">
      <AreaScores
        areas={areas}
        disabled={isBusy}
        onAsk={(area) => send(`What is one good next step for my ${area} goals?`)}
      />
      <ol aria-live="polite" className="flex flex-col gap-4">
        {/* Worked out by LIFEVERSE itself, so it is there without the model. */}
        <Message message={{ role: 'coach', text: summary.join('\n') }} />
        {messages.map((message, index) => {
          const day = dayOf(message.createdAt);
          const isNewDay = index === 0 || dayOf(messages[index - 1].createdAt) !== day;
          return (
            <Fragment key={message.id}>
              {isNewDay && <DayLine day={day} today={today} />}
              <Message message={message} onUndo={onUndo} />
            </Fragment>
          );
        })}
        {sending && <Message message={{ role: 'user', text: sending }} />}
        {sending && <Thinking />}
      </ol>
      <Proposals proposals={proposals} onAnswer={onAnswer} />
      <ErrorText>{error}</ErrorText>
      {/* Solid down to the edge of the screen, so that the conversation never shows through. */}
      <div className="sticky bottom-[calc(4.25rem+var(--space-bottom))] z-10 -mx-4 bg-linear-to-b from-transparent to-ink to-[1.25rem] px-4 pt-5 pb-2 after:absolute after:inset-x-0 after:top-full after:h-24 after:bg-ink in-data-keyboard:bottom-0 sm:-mx-8 sm:px-8 lg:bottom-0">
        <Prompts busy={isBusy} onPick={pick} />
        <Composer text={text} setText={setText} field={field} busy={isBusy} onSend={send} />
        <p className="pt-2 text-center text-xs font-medium text-muted">
          {plural(messagesLeft, 'message')} left today. The Coach can be wrong, and it is not a
          doctor, therapist or financial adviser.
        </p>
      </div>
      <div ref={end} className="-mt-5 scroll-mb-28" />
    </section>
  );
}
