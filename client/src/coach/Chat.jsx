import { SendHorizontal } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, Card, ErrorText, FIELD, Hint } from '../components/ui.jsx';
import { plural } from '../lib/options.js';

const IDEAS = [
  'Set me up with a running goal',
  'I read 12 pages today',
  'How was my week?',
  'Plan my day tomorrow',
];

export function Chat({ messages, messagesLeft, onSend, onClear }) {
  const [text, setText] = useState('');
  // The message on its way, shown until the answer is there.
  const [sending, setSending] = useState(null);
  const [error, setError] = useState(null);
  const end = useRef(null);

  useEffect(() => {
    if (messages.length > 0 || sending) end.current?.scrollIntoView?.({ block: 'nearest' });
  }, [messages, sending]);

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

  const shown = sending
    ? [...messages, { id: 'sending', role: 'user', text: sending }]
    : messages;
  return (
    <Card aria-label="Conversation" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold">Conversation</h2>
        {messages.length > 0 && (
          <Button variant="quiet" size="sm" disabled={Boolean(sending)} onClick={onClear}>
            Clear
          </Button>
        )}
      </div>
      {shown.length === 0 ? (
        <div className="flex flex-wrap gap-2">
          {IDEAS.map((idea) => (
            <Button key={idea} variant="secondary" size="sm" onClick={() => send(idea)}>
              {idea}
            </Button>
          ))}
        </div>
      ) : (
        <ol aria-live="polite" className="flex max-h-[32rem] flex-col gap-3 overflow-y-auto pr-1">
          {shown.map(({ id, role, text: message }) => (
            <li
              key={id}
              className={`max-w-[85%] rounded-2xl px-4 py-3 font-semibold break-words whitespace-pre-wrap ${
                role === 'user'
                  ? 'self-end rounded-br-md bg-star text-ink'
                  : 'self-start rounded-bl-md bg-raised'
              }`}
            >
              <span className="sr-only">{role === 'user' ? 'You: ' : 'Coach: '}</span>
              {message}
            </li>
          ))}
          {sending && <li className="self-start font-bold text-muted">Thinking…</li>}
          <li ref={end} aria-hidden="true" />
        </ol>
      )}
      <ErrorText>{error}</ErrorText>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          send(text.trim());
        }}
        className="flex items-end gap-2"
      >
        <textarea
          rows={2}
          maxLength={1000}
          aria-label="Message to the Coach"
          placeholder="Ask or tell the Coach something"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            if (text.trim() && !sending) send(text.trim());
          }}
          className={FIELD}
        />
        <Button
          type="submit"
          icon={SendHorizontal}
          aria-label="Send"
          disabled={Boolean(sending) || !text.trim()}
        />
      </form>
      <Hint>
        {plural(messagesLeft, 'message')} left today. The Coach can be wrong, and it is not a doctor,
        therapist or financial adviser.
      </Hint>
    </Card>
  );
}
