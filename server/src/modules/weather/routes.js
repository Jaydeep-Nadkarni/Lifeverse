import { Router } from 'express';
import { z } from 'zod';
import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { validate } from '../../http/validate.js';
import { requireAuth } from '../auth/middleware.js';
import { getPlace } from '../users/service.js';

const placesSchema = z.strictObject({ name: z.string().trim().min(2).max(80) });

export function createWeatherRoutes({ weather }) {
  const router = Router();

  const unlessDown = async (answer) => {
    try {
      return await answer;
    } catch {
      throw new AppError(503, ERROR_CODES.SERVICE_UNAVAILABLE, 'The weather is not available now.');
    }
  };

  // Both are null until the user has chosen a place.
  router.get('/weather', requireAuth, async (req, res) => {
    const place = await getPlace(req.auth.userId);
    const now = place && (await unlessDown(weather.readNow(place)));
    res.json({ data: { place: place?.name ?? null, now } });
  });

  router.get('/weather/places', requireAuth, async (req, res) => {
    const { name } = validate(placesSchema, req.query);
    res.json({ data: await unlessDown(weather.findPlaces(name)) });
  });

  return router;
}
