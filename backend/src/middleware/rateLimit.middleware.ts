import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const isTest = env.NODE_ENV === 'test';

export function createApiLimiter(maxRequests = 300) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? 10000 : maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests, please try again later.',
      },
    },
  });
}

export function createAuthLimiter(maxAttempts = 10) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: maxAttempts,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: false,
    message: {
      error: {
        code: 'TOO_MANY_AUTH_ATTEMPTS',
        message: 'Too many authentication attempts. Please wait 15 minutes and try again.',
      },
    },
  });
}

export const apiRateLimiter = createApiLimiter(300);
export const authRateLimiter = createAuthLimiter(isTest ? 1000 : 12);
export const strictAuthRateLimiter = createAuthLimiter(isTest ? 1000 : 6);
