import { z } from 'zod';
import { isValidLocalDate, isValidTimezone } from './local-date.js';

export const localDateSchema = z.string().refine(isValidLocalDate, 'Must be a date like 2027-01-31.');
export const timezoneSchema = z
  .string()
  .refine(isValidTimezone, 'Must be a timezone like Asia/Kolkata.');
