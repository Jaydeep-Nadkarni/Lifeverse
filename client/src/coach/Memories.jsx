import { X } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, ErrorText, FIELD, Hint } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';

export function Memories({ memories, onAdd, onRemove }) {
  const [text, setText] = useState('');
  const { busy, error, run } = useAction();
  return (
    <Card aria-label="What the Coach remembers" className="flex flex-col gap-3">
      <h2 className="text-lg font-extrabold">What the Coach remembers</h2>
      <Hint>It uses this in every answer. Add something, or just tell it in the chat.</Hint>
      {memories.length > 0 && (
        <ul className="flex flex-col gap-2">
          {memories.map((memory) => (
            <li
              key={memory.id}
              className="flex items-center gap-2 rounded-xl bg-raised py-1 pr-1 pl-4"
            >
              <span className="min-w-0 flex-1 font-semibold break-words">{memory.text}</span>
              <Button
                variant="quiet"
                size="icon"
                icon={X}
                disabled={busy}
                aria-label={`Forget: ${memory.text}`}
                onClick={() => run(() => onRemove(memory.id))}
              />
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          if (await run(() => onAdd(text.trim()))) setText('');
        }}
      >
        <input
          maxLength={200}
          aria-label="Something to remember"
          placeholder="I study best in the evening"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className={FIELD}
        />
        <Button type="submit" variant="secondary" disabled={busy || !text.trim()}>
          Add
        </Button>
      </form>
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
