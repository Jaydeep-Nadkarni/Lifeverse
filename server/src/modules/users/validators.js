import { z } from 'zod';

// Intl also accepts offsets such as "+05:30", which cannot follow daylight saving.
export function isTimezone(value) {
  if (!/^[A-Za-z]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const timezoneSchema = z.string().refine(isTimezone, 'Must be a timezone like Asia/Kolkata.');

export const updateProfileSchema = z
  .strictObject({
    displayName: z.string().trim().min(1).max(80).optional(),
    timezone: timezoneSchema.optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, 'Send at least one field to change.');
