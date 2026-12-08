import { config } from '../config.js';
import { AppError } from '../lib/errors.js';

// CSRF defence in depth (cookies are SameSite=Lax + httpOnly): reject state-changing requests
// whose Origin header is present but is not our own front end.
export function originCheck(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (origin && origin !== config.clientOrigin) return next(new AppError(403, 'Request origin not allowed.', 'bad_origin'));
  next();
}
