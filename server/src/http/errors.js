import { ERROR_CODES } from '../constants.js';

export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function toAppError(error) {
  if (error instanceof AppError) return error;
  if (error?.type === 'entity.parse.failed') {
    return new AppError(400, ERROR_CODES.INVALID_JSON, 'Request body is not valid JSON.');
  }
  if (error?.type === 'entity.too.large') {
    return new AppError(413, ERROR_CODES.PAYLOAD_TOO_LARGE, 'Request body is too large.');
  }
  return new AppError(500, ERROR_CODES.INTERNAL_ERROR, 'Something went wrong.');
}

export function notFoundHandler(req, res, next) {
  next(new AppError(404, ERROR_CODES.NOT_FOUND, 'Route not found.'));
}

// Express recognises error handlers by their four parameters.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const { status, code, message, details } = toAppError(error);
  if (status >= 500) req.log.error({ err: error }, 'Request failed');
  res.status(status).json({ error: { code, message, requestId: req.id, details } });
}
