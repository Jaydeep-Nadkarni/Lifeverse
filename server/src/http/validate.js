import { ERROR_CODES } from '../constants.js';
import { AppError } from './errors.js';

export function validate(schema, input) {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const details = result.error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));
  throw new AppError(400, ERROR_CODES.VALIDATION_FAILED, 'Some values are not valid.', details);
}
