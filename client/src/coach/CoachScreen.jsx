import { useState } from 'react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Button, Card, ErrorText, Hint, PageHeader } from '../components/ui.jsx';
import { useResource } from '../lib/use-resource.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { CoachShape } from '../skeletons/pages.jsx';
import { Chat } from './Chat.jsx';
import { CoachLog } from './CoachLog.jsx';
import { CoachSettings } from './CoachSettings.jsx';
import { Proposals } from './Proposals.jsx';

function Welcome({ onTurnOn }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  return (
    <Card aria-label="Turn on the Coach" className="flex flex-col items-start gap-3">
      <h2 className="text-lg font-extrabold">Meet your Coach</h2>
      <p className="font-semibold">
        It sets up goals for you, makes them harder or easier, writes down your progress and plans
        your tasks. Just tell it what you want. It is off until you turn it on.
      </p>
      <Hint>
        When you send a message, LIFEVERSE sends it to the AI service Groq together with your goals,
        their progress, your open tasks and your scores of up to the last 30 days. Your name,
        email address, notes and private goals are never added.
      </Hint>
      <ErrorText>{error}</ErrorText>
      <Button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await onTurnOn();
          } catch (failure) {
            setError(failure.message);
            setBusy(false);
          }
        }}
      >
        Turn on the Coach
      </Button>
    </Card>
  );
}

export function CoachScreen({ request }) {
  const { state, retry, reload, setData } = useResource(request, '/coach');
  // Changes whenever the log may have a new entry.
  const [logVersion, setLogVersion] = useState(0);

  if (state.status === 'loading') {
    return (
      <Skeleton label="Waking the Coach…">
        <CoachShape />
      </Skeleton>
    );
  }
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;

  const { available, settings, summary, proposals, messages, messagesLeft } = state.data;

  function show(next) {
    setData(() => next);
    setLogVersion((version) => version + 1);
  }
  async function changeSettings(changes) {
    const next = await request('/coach/settings', { method: 'PATCH', body: changes });
    setData((coach) => ({ ...coach, settings: next }));
  }
  async function send(text) {
    try {
      show(await request('/coach/messages', { method: 'POST', body: { text } }));
    } catch (error) {
      reload(); // Something may have been done before it failed.
      throw error;
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Coach" />
      <Card aria-label="Your week" className="font-bold">
        {summary.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Card>
      {!settings.enabled && <Welcome onTurnOn={() => changeSettings({ enabled: true })} />}
      {settings.enabled && !available && (
        <p role="status" className="rounded-2xl bg-note px-5 py-3 font-bold">
          Chatting is not set up on this server yet. Your summary and suggestions still work.
        </p>
      )}
      <Proposals
        proposals={proposals}
        onAnswer={async (id, choice) =>
          show(await request(`/coach/proposals/${id}/${choice}`, { method: 'POST' }))
        }
      />
      {settings.enabled && available && (
        <Chat
          messages={messages}
          messagesLeft={messagesLeft}
          onSend={send}
          onClear={async () => {
            await request('/coach/messages', { method: 'DELETE' });
            reload();
          }}
        />
      )}
      {settings.enabled && (
        <div className="grid items-start gap-5 md:grid-cols-2">
          <CoachSettings settings={settings} onChange={changeSettings} />
          <CoachLog key={logVersion} request={request} onUndone={reload} />
        </div>
      )}
    </div>
  );
}
