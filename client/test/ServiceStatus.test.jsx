import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ServiceStatus } from '../src/components/ServiceStatus.jsx';

const respondWith = (status) => async () => ({ json: async () => ({ data: { status } }) });

afterEach(cleanup);

describe('ServiceStatus', () => {
  it('shows a loading state first, then ready', async () => {
    vi.stubGlobal('fetch', vi.fn(respondWith('ready')));
    render(<ServiceStatus />);
    expect(screen.getByRole('status').textContent).toContain('Checking');
    expect(await screen.findByText('API and database are ready.')).toBeTruthy();
    expect(fetch.mock.calls[0][0]).toBe('http://api.test/api/v1/ready');
  });

  it('separates a missing database from a missing API, and retries', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockImplementationOnce(respondWith('not_ready'));
    vi.stubGlobal('fetch', fetchMock);

    render(<ServiceStatus />);
    expect(await screen.findByText('The API is not reachable.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
    expect(await screen.findByText(/cannot reach MongoDB/)).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('treats an unexpected response as unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn(respondWith('surprise')));
    render(<ServiceStatus />);
    expect(await screen.findByText('The API is not reachable.')).toBeTruthy();
  });
});
