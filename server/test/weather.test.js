import mongoose from 'mongoose';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createWeather } from '../src/modules/weather/open-meteo.js';
import { data, openTestApp } from './helpers.js';

const PLACE = { name: 'Pune', latitude: 18.52, longitude: 73.86 };
const fetch = vi.fn();
const answer = (body, ok = true) =>
  fetch.mockResolvedValueOnce({ ok, status: ok ? 200 : 500, json: async () => body });
let t;

beforeAll(async () => {
  t = await openTestApp('weather-test', { weather: createWeather({ fetch }) });
});
afterAll(() => mongoose.disconnect());

it('finds places by name', async () => {
  answer({
    results: [
      {
        id: 1,
        name: 'Pune',
        admin1: 'Maharashtra',
        country: 'India',
        latitude: 18.51957,
        longitude: 73.85535,
      },
    ],
  });
  expect(await data(t.asAsha('get', '/weather/places?name=pune'))).toEqual([
    { id: 1, name: 'Pune', region: 'Maharashtra, India', latitude: 18.52, longitude: 73.86 },
  ]);
  expect(new URL(fetch.mock.lastCall[0]).searchParams.get('name')).toBe('pune');
  answer({}); // How it says that there is none.
  expect(await data(t.asAsha('get', '/weather/places?name=zzzz'))).toEqual([]);
  expect((await t.asAsha('get', '/weather/places?name=x')).status).toBe(400);
  expect((await t.anyone('get', '/weather/places?name=pune')).status).toBe(401);
});

it('tells the weather of the chosen place, and asks for it only now and then', async () => {
  fetch.mockClear();
  expect(await data(t.asAsha('get', '/weather'))).toEqual({ place: null, now: null });
  expect(fetch).not.toHaveBeenCalled();

  expect((await data(t.asAsha('patch', '/me', { place: PLACE }))).place).toEqual({
    ...PLACE,
    live: false,
  });
  answer({}, false);
  expect((await t.asAsha('get', '/weather')).status).toBe(503);

  answer({ current: { temperature_2m: 27.6, weather_code: 63, is_day: 0 } });
  const now = { kind: 'rain', celsius: 28, isDay: false };
  expect(await data(t.asAsha('get', '/weather'))).toEqual({ place: 'Pune', now });
  expect(await data(t.asAsha('get', '/weather'))).toEqual({ place: 'Pune', now });
  expect(fetch).toHaveBeenCalledTimes(2);

  expect((await data(t.asBen('get', '/weather'))).place).toBeNull();
  for (const wrong of [{ ...PLACE, latitude: 91 }, { name: 'Pune' }, { ...PLACE, url: 'x' }]) {
    expect((await t.asAsha('patch', '/me', { place: wrong })).status).toBe(400);
  }
  expect((await data(t.asAsha('patch', '/me', { place: null }))).place).toBeNull();
  expect((await t.anyone('get', '/weather')).status).toBe(401);
});

it.each([
  [0, 'clear'],
  [2, 'partly'],
  [3, 'cloudy'],
  [45, 'fog'],
  [55, 'drizzle'],
  [75, 'snow'],
  [81, 'rain'],
  [86, 'snow'],
  [95, 'storm'],
])('weather number %i is %s', async (code, kind) => {
  answer({ current: { temperature_2m: 20, weather_code: code, is_day: 1 } });
  const now = await createWeather({ fetch }).readNow({ latitude: 1, longitude: 1 });
  expect(now).toEqual({ kind, celsius: 20, isDay: true });
});
