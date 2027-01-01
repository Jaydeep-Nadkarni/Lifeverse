import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CoachScreen } from '../src/coach/CoachScreen.jsx';

const on = { enabled: true, autoGoals: true, autoTasks: true, tone: 'gentle' };
const coach = {
  available: true,
  settings: on,
  summary: ['In the last seven days: 3 habits tended.'],
  areas: ['health', 'wealth', 'career', 'wellness'].map((pillar, index) => ({
    pillar,
    score: index === 0 ? 60 : null,
    previousScore: index === 0 ? 40 : null,
  })),
  proposals: [],
  memories: [],
  messages: [],
  messagesLeft: 60,
};
const createdAt = '2027-01-04T10:00:00Z';
const proposal = { id: 'p1', summary: 'Delete the task “Rent”.', reason: 'You asked for it.' };
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
let request;
let entries;

async function open(data) {
  entries = [];
  request = vi.fn(async () => data);
  // The log loads at its own time, so it must not use up an answer meant for something else.
  const send = (path, options) =>
    /^\/coach\/log(\?|$)/.test(path)
      ? Promise.resolve({ entries, nextCursor: null })
      : request(path, options);
  render(<CoachScreen request={send} />);
  await screen.findByRole('heading', { name: 'Coach' });
}
afterEach(cleanup);

describe('CoachScreen', () => {
  it('explains what is sent before it can be turned on', async () => {
    await open({ ...coach, settings: { ...on, enabled: false } });
    expect(screen.getByText(/to the AI service Groq, or to OpenRouter/)).toBeTruthy();
    expect(screen.queryByLabelText('Message to the Coach')).toBeNull();
    request.mockResolvedValueOnce(on);
    click('Turn on the Coach');
    expect(await screen.findByLabelText('Message to the Coach')).toBeTruthy();
  });

  it('shows answers as plain text', async () => {
    await open(coach);
    const messages = [
      { id: 'm1', role: 'user', text: 'Hi', createdAt, actions: [] },
      { id: 'm2', role: 'coach', text: '<img src=x onerror=alert(1)>', createdAt, actions: [] },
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

  it('turns the marks in an answer into real bold text and lists', async () => {
    const text = '**Two** things:\n- *Walk* for 10 minutes\n- Call [home](https://evil.example)';
    await open({ ...coach, messages: [{ id: 'm', role: 'coach', text, createdAt, actions: [] }] });
    expect(screen.getByText('Two').tagName).toBe('STRONG');
    expect(screen.getByText('Walk').closest('li')).toBeTruthy();
    expect(screen.getByText('Call home').tagName).toBe('LI');
    expect(screen.queryByRole('link')).toBeNull();
    expect(document.body.textContent).not.toContain('**');
  });

  it('shows what the Coach did, and undoes it there', async () => {
    const action = { id: 'l1', summary: 'Add the task “Walk”.', undone: false, canUndo: true };
    const message = { id: 'm', role: 'coach', text: 'Done.', createdAt, actions: [action] };
    await open({ ...coach, messages: [message] });
    request.mockResolvedValueOnce(null);
    request.mockResolvedValue({
      ...coach,
      messages: [{ ...message, actions: [{ ...action, undone: true, canUndo: false }] }],
    });
    click(`Undo: ${action.summary}`);
    expect(await screen.findByText(/Undone/)).toBeTruthy();
    expect(request).toHaveBeenCalledWith('/coach/log/l1/undo', { method: 'POST' });
  });

  it('sends an idea at once, or fills in its beginning', async () => {
    await open(coach);
    click('Break it down');
    const field = screen.getByLabelText('Message to the Coach');
    expect(field.value).toBe('Break this into small steps: ');
    expect(request).toHaveBeenCalledTimes(1);
    click('Review my week');
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    expect(request.mock.calls[1][1].body.text).toMatch(/How was my week/);
  });

  it('lets the user see, add and remove what it remembers', async () => {
    await open({ ...coach, memories: [{ id: 'r1', text: 'Likes tea' }] });
    click('Settings');
    request.mockResolvedValueOnce({ id: 'r2', text: 'Studies late' });
    fireEvent.change(screen.getByLabelText('Something to remember'), {
      target: { value: 'Studies late' },
    });
    click('Add');
    expect(await screen.findByText('Studies late')).toBeTruthy();
    click('Forget: Likes tea');
    await waitFor(() => expect(screen.queryByText('Likes tea')).toBeNull());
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
