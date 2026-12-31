import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError } from '../utils/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  if (!req.session) {
    next(new ForbiddenError('Missing authenticated session for CSRF verification', 'CSRF_ERROR'));
    return;
  }

  const headerToken = req.get('x-csrf-token');
  if (!headerToken) {
    next(new ForbiddenError('Missing CSRF token', 'CSRF_ERROR'));
    return;
  }

  const expected = Buffer.from(req.session.csrfToken, 'utf8');
  const provided = Buffer.from(headerToken, 'utf8');

  if (expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) {
    next(new ForbiddenError('Invalid CSRF token', 'CSRF_ERROR'));
    return;
  }

  next();
}
