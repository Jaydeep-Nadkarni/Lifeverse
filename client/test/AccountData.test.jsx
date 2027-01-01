import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AccountData } from '../src/components/AccountData.jsx';

afterEach(cleanup);

it('deletes the account only after the word was typed', async () => {
  const request = vi.fn().mockRejectedValueOnce(new Error('Cannot reach LIFEVERSE.'));
  const onDeleted = vi.fn();
  render(<AccountData request={request} onDeleted={onDeleted} />);
  fireEvent.click(screen.getByRole('button', { name: 'Delete account…' }));
  const button = screen.getByRole('button', { name: 'Delete my account' });
  expect(button.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Type DELETE to confirm'), { target: { value: 'DELETE' } });

  fireEvent.click(button);
  expect(await screen.findByText('Cannot reach LIFEVERSE.')).toBeTruthy();
  expect(onDeleted).not.toHaveBeenCalled();
  request.mockResolvedValueOnce(null);
  fireEvent.click(button);
  await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
  expect(request).toHaveBeenLastCalledWith('/me', { method: 'DELETE', body: { confirm: 'DELETE' } });
});
