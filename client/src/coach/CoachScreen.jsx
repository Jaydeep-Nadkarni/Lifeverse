import { useState } from 'react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { Card, PageHeader, Segments } from '../components/ui.jsx';
import { useResource } from '../lib/use-resource.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { CoachShape } from '../skeletons/pages.jsx';
import { Chat } from './Chat.jsx';
import { CoachLog } from './CoachLog.jsx';
import { CoachSettings } from './CoachSettings.jsx';
import { Memories } from './Memories.jsx';
import { Proposals } from './Proposals.jsx';
import { Welcome } from './Welcome.jsx';

const TABS = [
  { value: 'chat', label: 'Chat' },
  { value: 'log', label: 'Activity' },
  { value: 'settings', label: 'Settings' },
];

// Everything but the chat also works without the model.
const WithoutChat = ({ summary, children }) => (
  <>
    <Card aria-label="Your week" className="font-bold">
      {summary.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </Card>
    {children}
  </>
);

export function CoachScreen({ request }) {
  const { state, retry, reload, setData } = useResource(request, '/coach');
  const [tab, setTab] = useState('chat');

  if (state.status === 'loading') {
    return (
      <Skeleton label="Waking the Coach…">
        <CoachShape />
      </Skeleton>
    );
  }
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;

  const coach = state.data;
  const { available, settings, summary, proposals, memories, messages } = coach;

  const show = (next) => setData(() => next);
  async function changeSettings(changes) {
    const next = await request('/coach/settings', { method: 'PATCH', body: changes });
    setData((old) => ({ ...old, settings: next }));
  }
  async function send(text) {
    try {
      show(await request('/coach/messages', { method: 'POST', body: { text } }));
    } catch (error) {
      reload(); // Something may have been done before it failed.
      throw error;
    }
  }
  const answer = async (id, choice) =>
    show(await request(`/coach/proposals/${id}/${choice}`, { method: 'POST' }));
  const undo = async (id) => {
    await request(`/coach/log/${id}/undo`, { method: 'POST' });
    reload();
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Coach">
        {settings.enabled && (
          <Segments label="Show" options={TABS} value={tab} onChange={setTab} />
        )}
      </PageHeader>
      {!settings.enabled && (
        <WithoutChat summary={summary}>
          <Welcome onTurnOn={() => changeSettings({ enabled: true })} />
          <Proposals proposals={proposals} onAnswer={answer} />
        </WithoutChat>
      )}
      {settings.enabled && tab === 'chat' && available && (
        <Chat coach={coach} onSend={send} onAnswer={answer} onUndo={undo} />
      )}
      {settings.enabled && tab === 'chat' && !available && (
        <WithoutChat summary={summary}>
          <p role="status" className="rounded-2xl bg-note px-5 py-3 font-bold">
            Chatting is not set up on this server yet. Your summary and suggestions still work.
          </p>
          <Proposals proposals={proposals} onAnswer={answer} />
        </WithoutChat>
      )}
      {settings.enabled && tab === 'log' && <CoachLog request={request} onUndone={reload} />}
      {settings.enabled && tab === 'settings' && (
        <>
          <CoachSettings
            settings={settings}
            hasMessages={messages.length > 0}
            onChange={changeSettings}
            onClear={async () => {
              await request('/coach/messages', { method: 'DELETE' });
              reload();
            }}
          />
          <Memories
            memories={memories}
            onAdd={async (text) => {
              const memory = await request('/coach/memories', { method: 'POST', body: { text } });
              setData((old) => ({ ...old, memories: [...old.memories, memory] }));
            }}
            onRemove={async (id) => {
              await request(`/coach/memories/${id}`, { method: 'DELETE' });
              setData((old) => ({
                ...old,
                memories: old.memories.filter((memory) => memory.id !== id),
              }));
            }}
          />
        </>
      )}
    </div>
  );
}
