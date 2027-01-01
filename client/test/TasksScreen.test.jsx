import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TasksScreen } from '../src/tasks/TasksScreen.jsx';

const rent = {
  id: 't1',
  parentId: null,
  title: 'Pay rent',
  notes: '',
  pillar: 'wealth',
  dueDate: null,
  dueTime: null,
  status: 'open',
  subtasks: [],
};
const page = (tasks, nextCursor = null) => ({ tasks, nextCursor });
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
let request;

beforeEach(() => {
  request = vi.fn();
});
afterEach(cleanup);

async function open(first) {
  request.mockResolvedValueOnce(first);
  render(<TasksScreen request={request} />, { wrapper: MemoryRouter });
  await screen.findByRole('button', { name: 'Add task' });
}

describe('TasksScreen', () => {
  it('reuses the same ID when a failed task is sent again', async () => {
    await open(page([]));
    click('Add task');
    fireEvent.change(screen.getByLabelText('Task'), { target: { value: 'Pay rent' } });
    request.mockRejectedValueOnce(new Error('Cannot reach LIFEVERSE.'));
    click('Save task');
    expect(await screen.findByText('Cannot reach LIFEVERSE.')).toBeTruthy();

    request.mockResolvedValueOnce(rent);
    click('Save task');
    expect(await screen.findByText('Pay rent')).toBeTruthy();
    const [, first, second] = request.mock.calls.map(([, options]) => options?.body);
    expect(first.clientId).toMatch(/^[0-9a-f-]{36}$/);
    expect(second).toEqual(first);
  });

  it('moves a completed task out of the list', async () => {
    await open(page([rent]));
    request.mockResolvedValueOnce({ ...rent, status: 'completed' });
    fireEvent.click(screen.getByLabelText('Complete Pay rent'));
    expect(await screen.findByText('Nothing to do.')).toBeTruthy();
  });

  it('adds subtasks and keeps completed ones under their task', async () => {
    await open(page([rent]));
    click('Add a subtask to Pay rent');
    const field = screen.getByLabelText('New subtask of Pay rent');
    fireEvent.change(field, { target: { value: 'Find the bill' } });
    const bill = { ...rent, id: 't2', parentId: 't1', title: 'Find the bill' };
    request.mockResolvedValueOnce(bill);
    click('Add');
    expect(await screen.findByText('Find the bill')).toBeTruthy();
    expect(request.mock.lastCall[1].body).toMatchObject({ title: 'Find the bill', parentId: 't1' });

    request.mockResolvedValueOnce({ ...bill, status: 'completed' });
    fireEvent.click(screen.getByLabelText('Complete Find the bill'));
    expect(await screen.findByText(/1 of 1 steps/)).toBeTruthy();
    expect(screen.getByLabelText('Reopen Find the bill')).toBeTruthy();
  });

  it('shows the difficulty the AI chose and what the task pays', async () => {
    const unrated = { ...rent, difficulty: null, coins: 2 };
    request.mockResolvedValueOnce(page([unrated]));
    request.mockResolvedValueOnce({
      enabled: true,
      rated: [{ ...unrated, difficulty: 'hard', coins: 8 }],
    });
    render(<TasksScreen request={request} />, { wrapper: MemoryRouter });
    expect(await screen.findByText('Hard')).toBeTruthy();
    expect(screen.getByText('8 coins')).toBeTruthy();
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith('/tasks/rate', { method: 'POST' });
  });

  it('points to the Coach when nobody can rate the tasks', async () => {
    request.mockResolvedValueOnce(page([{ ...rent, difficulty: null, coins: 2 }]));
    request.mockResolvedValueOnce({ enabled: false, rated: [] });
    render(<TasksScreen request={request} />, { wrapper: MemoryRouter });
    expect((await screen.findByRole('link')).textContent).toMatch(/Turn on the Coach/);
  });

  it('asks before deleting', async () => {
    await open(page([rent]));
    click('Delete Pay rent');
    expect(request).toHaveBeenCalledTimes(1);
    click('Keep');
    click('Delete Pay rent');
    request.mockResolvedValueOnce(null);
    click('Delete');
    await waitFor(() => expect(screen.queryByText('Pay rent')).toBeNull());
    expect(request).toHaveBeenLastCalledWith('/tasks/t1', { method: 'DELETE' });
  });

  it('loads further pages', async () => {
    await open(page([rent], 'abc'));
    request.mockResolvedValueOnce(page([{ ...rent, id: 't2', title: 'Older' }]));
    click('Load more');
    expect(await screen.findByText('Older')).toBeTruthy();
    expect(screen.getByText('Pay rent')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });
});
