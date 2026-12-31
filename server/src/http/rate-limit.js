import { rateLimit } from 'express-rate-limit';
import { ERROR_CODES } from '../constants.js';
import { AppError } from './errors.js';

// Counts are kept in memory, so each server process has its own.
export function createRateLimit({ windowMs, limit }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) => {
      next(new AppError(429, ERROR_CODES.RATE_LIMITED, 'Too many requests. Try again shortly.'));
    },
  });
}
