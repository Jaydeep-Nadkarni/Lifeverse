export const API_BASE_PATH = '/api/v1';

export const DIFFICULTIES = Object.freeze(['easy', 'medium', 'hard']);
export const PILLARS = Object.freeze(['health', 'wealth', 'career', 'wellness']);

export const ERROR_CODES = Object.freeze({
  INVALID_JSON: 'INVALID_JSON',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  RATE_LIMITED: 'RATE_LIMITED',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
});
