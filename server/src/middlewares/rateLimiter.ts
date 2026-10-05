import rateLimit from 'express-rate-limit';

/**
 * Strict rate limiter for authentication endpoints.
 * 50 requests per 15 minutes per IP — prevents brute-force attacks.
 */
const isProduction = process.env.NODE_ENV === 'production';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isProduction ? 50 : 1000, // 50 in production, 1000 in dev
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Too many login attempts. Please wait 15 minutes before trying again.'
  }
});

export const clientRegistrationRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: isProduction ? 5 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { status: 'error', message: 'Too many account requests. Please try again later.' }
});

export const emailVerificationRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProduction ? 5 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { status: 'error', message: 'Too many verification requests. Please try again later.' }
});

export const clientRequestRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: isProduction ? 15 : 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { status: 'error', message: 'Too many service requests. Please try again later.' }
});

export const clientPortalReadRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProduction ? 120 : 2000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { status: 'error', message: 'Too many document workspace requests. Please try again shortly.' }
});

export const clientPortalDecisionRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProduction ? 10 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { status: 'error', message: 'Too many decision attempts. Please try again later.' }
});
