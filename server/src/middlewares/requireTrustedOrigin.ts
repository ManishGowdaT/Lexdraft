import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';
import { AppError } from './errorHandler';

/** Cookie-bearing authentication endpoints must come from an exact configured origin. */
export const requireTrustedOrigin = (req: Request, _res: Response, next: NextFunction): void => {
  const origin = req.get('origin');
  const trusted = env.ALLOWED_ORIGIN.split(',').map(value => value.trim()).filter(value => value && value !== '*');
  if (!origin && req.get('sec-fetch-site') === 'same-origin') return next();
  if (origin && trusted.includes(origin)) return next();
  if (origin && env.NODE_ENV === 'development' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return next();
  next(new AppError('Request origin is not authorized.', 403));
};
