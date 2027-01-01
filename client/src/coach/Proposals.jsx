import { useState } from 'react';
import { Button, Card, ErrorText } from '../components/ui.jsx';

function Proposal({ proposal, onAnswer }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function answer(choice) {
    setBusy(true);
    setError(null);
    try {
      await onAnswer(proposal.id, choice);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return (
    <li className="flex flex-col gap-2 rounded-2xl bg-note p-4">
      <p className="font-extrabold break-words">{proposal.summary}</p>
      <p className="text-sm font-semibold break-words text-paper">{proposal.reason}</p>
      <ErrorText>{error}</ErrorText>
      <div className="flex gap-2">
        <Button size="sm" disabled={busy} onClick={() => answer('approve')}>
          Yes, do it
        </Button>
        <Button variant="quiet" size="sm" disabled={busy} onClick={() => answer('reject')}>
          No, thanks
        </Button>
      </div>
    </li>
  );
}

export function Proposals({ proposals, onAnswer }) {
  if (proposals.length === 0) return null;
  return (
    <Card aria-label="Waiting for your answer" className="flex flex-col gap-3">
      <h2 className="text-lg font-extrabold">Waiting for your answer</h2>
      <ul className="flex flex-col gap-3">
        {proposals.map((proposal) => (
          <Proposal key={proposal.id} proposal={proposal} onAnswer={onAnswer} />
        ))}
      </ul>
    </Card>
  );
}
