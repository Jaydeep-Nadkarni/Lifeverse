import { ExternalLink, X } from 'lucide-react';
import { useState } from 'react';
import { Button, ErrorText, FIELD, Hint } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';

export function ProofControl({ goal, isToday, actions }) {
  const [url, setUrl] = useState('');
  const [verdict, setVerdict] = useState(null);
  const { busy, error, run } = useAction();
  const { title, proofs } = goal;

  async function submit(event) {
    event.preventDefault();
    setVerdict(null);
    await run(async () => {
      const result = await actions.submitProof(goal.id, url.trim());
      if (result.accepted) setUrl('');
      else setVerdict(result);
    });
  }

  return (
    <>
      {proofs.length > 0 && (
        <ul className="flex flex-col gap-2">
          {proofs.map((proof) => (
            <li key={proof.id} className="flex items-start gap-3 rounded-xl bg-raised p-3">
              <div className="min-w-0 flex-1">
                <a
                  href={proof.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-extrabold break-words underline"
                >
                  {proof.problem}
                  <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                </a>
                <p className="text-sm font-semibold break-words text-muted">{proof.comment}</p>
              </div>
              <button
                type="button"
                aria-label={`Remove ${proof.problem}`}
                disabled={busy}
                onClick={() => run(() => actions.removeProof(goal.id, proof.id))}
                className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-line hover:text-paper"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {isToday && (
        <form onSubmit={submit} className="flex gap-2">
          <input
            type="url"
            required
            maxLength={500}
            aria-label={`${title}: GitHub link`}
            placeholder="GitHub link to your solution"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            className={FIELD}
          />
          <Button type="submit" disabled={busy}>
            {busy ? 'Checking…' : 'Check'}
          </Button>
        </form>
      )}
      {verdict && (
        <p role="status" className="rounded-xl bg-note p-3 text-sm font-semibold">
          <strong className="block font-extrabold">Not counted yet</strong>
          {verdict.comment}
        </p>
      )}
      <ErrorText>{error}</ErrorText>
      {isToday && proofs.length === 0 && (
        <Hint>
          Link to the file, folder or commit in a public repository. Its code is read and sent to the
          AI service Groq, or to OpenRouter when Groq is busy, which checks it.
        </Hint>
      )}
    </>
  );
}
