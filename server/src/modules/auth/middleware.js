import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { findSession } from './service.js';

export async function requireAuth(req, res, next) {
  const [, token] = /^Bearer ([\w-]{43})$/.exec(req.get('Authorization') ?? '') ?? [];
  const session = token && (await findSession(token));
  if (!session) throw new AppError(401, ERROR_CODES.UNAUTHENTICATED, 'Sign in to continue.');
  req.auth = session;
  next();
}
