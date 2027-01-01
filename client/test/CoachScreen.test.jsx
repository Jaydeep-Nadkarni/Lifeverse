import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CoachScreen } from '../src/coach/CoachScreen.jsx';

const on = { enabled: true, autoGoals: true, autoTasks: true };
const coach = {
  available: true,
  settings: on,
  summary: ['In the last seven days: 3 habits tended.'],
  proposals: [],
  messages: [],
  messagesLeft: 20,
};
const proposal = { id: 'p1', summary: 'Delete the task “Rent”.', reason: 'You asked for it.' };
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
let request;
let entries;

async function open(data) {
  entries = [];
  request = vi.fn(async () => data);
  // The log loads at its own time, so it must not use up an answer meant for something else.
  const send = (path, options) =>
    path.startsWith('/coach/log')
      ? Promise.resolve({ entries, nextCursor: null })
      : request(path, options);
  render(<CoachScreen request={send} />);
  await screen.findByRole('heading', { name: 'Coach' });
}
afterEach(cleanup);

describe('CoachScreen', () => {
  it('explains what is sent before it can be turned on', async () => {
    await open({ ...coach, settings: { ...on, enabled: false } });
    expect(screen.getByText(/sends it to the AI service Groq/)).toBeTruthy();
    expect(screen.queryByLabelText('Message to the Coach')).toBeNull();
    request.mockResolvedValueOnce(on);
    click('Turn on the Coach');
    expect(await screen.findByLabelText('Message to the Coach')).toBeTruthy();
  });

  it('shows answers as plain text', async () => {
    await open(coach);
    const messages = [
      { id: 'm1', role: 'user', text: 'Hi' },
      { id: 'm2', role: 'coach', text: '<img src=x onerror=alert(1)>' },
    ];
    request.mockResolvedValueOnce({ ...coach, messages });
    fireEvent.change(screen.getByLabelText('Message to the Coach'), { target: { value: 'Hi' } });
    click('Send');
    expect(await screen.findByText('<img src=x onerror=alert(1)>')).toBeTruthy();
    expect(document.querySelector('img')).toBeNull();
  });

  it('gives the message back when sending fails', async () => {
    await open(coach);
    const field = screen.getByLabelText('Message to the Coach');
    fireEvent.change(field, { target: { value: 'Plan my day' } });
    request.mockRejectedValueOnce(new Error('The Coach is unavailable right now.'));
    click('Send');
    expect(await screen.findByText('The Coach is unavailable right now.')).toBeTruthy();
    expect(field.value).toBe('Plan my day');
  });

  it('does nothing until a suggestion is answered', async () => {
    await open({ ...coach, proposals: [proposal] });
    expect(screen.getByText(proposal.summary)).toBeTruthy();
    request.mockResolvedValueOnce(coach);
    click('Yes, do it');
    await waitFor(() => expect(screen.queryByText(proposal.summary)).toBeNull());
    expect(request).toHaveBeenCalledWith('/coach/proposals/p1/approve', { method: 'POST' });
  });

  it('keeps the summary when the server has no model', async () => {
    await open({ ...coach, available: false });
    expect(screen.getByText(/not set up on this server/)).toBeTruthy();
    expect(screen.getByText(coach.summary[0])).toBeTruthy();
    expect(screen.queryByLabelText('Message to the Coach')).toBeNull();
  });
});
