import { z } from 'zod';
import { isValidLocalDate, isValidTimezone } from './local-date.js';

export const localDateSchema = z
  .string()
  .refine(isValidLocalDate, 'Must be a date like 2027-01-31.');
export const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Must be a time like 09:30.');
export const timezoneSchema = z
  .string()
  .refine(isValidTimezone, 'Must be a timezone like Asia/Kolkata.');
