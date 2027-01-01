import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CityScreen } from '../src/city/CityScreen.jsx';
import { createWorlds } from '../src/scenes/worlds.js';

vi.mock('../src/scenes/worlds.js', () => ({ createWorlds: vi.fn() }));

const district = (name) => ({
  district: name,
  level: 2,
  points: 25,
  levelStartsAt: 20,
  nextLevelAt: 60,
  buildings: [
    { plot: 0, stage: 1 },
    { plot: 1, stage: 1 },
  ],
  decorations: [],
});
const city = {
  coins: 12,
  square: district('none'),
  districts: ['health', 'wealth', 'career', 'wellness'].map(district),
  shop: [
    { type: 'bench', name: 'Park bench', price: 10 },
    { type: 'fountain', name: 'Fountain', price: 40 },
  ],
  maxDecorations: 10,
};
let renderer;
let request;

beforeEach(() => {
  renderer = { update: vi.fn(), dispose: vi.fn() };
  createWorlds.mockReset().mockReturnValue(renderer);
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  request = vi.fn().mockResolvedValueOnce(city);
});
afterEach(cleanup);

// The focus city comes first, and has its own tests.
function openWorlds() {
  const send = (path, options) =>
    path === '/focus/city' ? new Promise(() => {}) : request(path, options);
  const view = render(<CityScreen request={send} />);
  fireEvent.click(screen.getByRole('button', { name: 'Four worlds' }));
  return view;
}

describe('CityScreen', () => {
  it('draws the city, flies to a district and cleans up', async () => {
    const { unmount } = openWorlds();
    await waitFor(() => expect(renderer.update).toHaveBeenCalled());
    const shown = () => renderer.update.mock.lastCall[0];
    expect(shown().worlds.health.district).toEqual(city.districts[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Visit Career' }));
    await waitFor(() => expect(shown().focus).toBe('career'));
    unmount();
    expect(renderer.dispose).toHaveBeenCalledTimes(1);
  });

  it('still shows every district when 3D is not possible', async () => {
    createWorlds.mockImplementation(() => {
      throw new Error('No WebGL');
    });
    openWorlds();
    expect(await screen.findByText(/cannot show the city in 3D/)).toBeTruthy();
    expect(screen.getAllByText('Level 2 · 2 buildings')).toHaveLength(4);
  });

  it('buys only what there are coins for, and retries with the same ID', async () => {
    openWorlds();
    fireEvent.click(await screen.findByRole('button', { name: 'Visit Health' }));
    expect(screen.getByRole('button', { name: 'Buy Fountain for 40 coins' }).disabled).toBe(true);
    const bench = screen.getByRole('button', { name: 'Buy Park bench for 10 coins' });
    request.mockRejectedValueOnce(new Error('Cannot reach LIFEVERSE.'));
    fireEvent.click(bench);
    expect(await screen.findByText('Cannot reach LIFEVERSE.')).toBeTruthy();
    request.mockResolvedValueOnce({ ...city, coins: 2 });
    fireEvent.click(bench);
    await waitFor(() => expect(bench.disabled).toBe(true));
    const [, first, second] = request.mock.calls.map(([, options]) => options?.body);
    expect(first).toMatchObject({ type: 'bench', district: 'health' });
    expect(second).toEqual(first);
  });
});
