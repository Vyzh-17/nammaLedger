import type { NextFunction, Request, Response } from 'express';
import { BadRequestError } from '../utils/errors.js';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function containsUnsafeKey(value: unknown, depth = 0): boolean {
  if (depth > 20 || value === null || typeof value !== 'object') {
    return false;
  }

  if (Array.isArray(value)) {
    return value.some((item) => containsUnsafeKey(item, depth + 1));
  }

  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (key.startsWith('$') || key.includes('.') || FORBIDDEN_KEYS.has(key)) {
      return true;
    }
    if (containsUnsafeKey((value as Record<string, unknown>)[key], depth + 1)) {
      return true;
    }
  }

  return false;
}

export function noSqlSanitizer(req: Request, _res: Response, next: NextFunction): void {
  if (containsUnsafeKey(req.body) || containsUnsafeKey(req.query) || containsUnsafeKey(req.params)) {
    next(new BadRequestError('Request contains prohibited characters or keys', 'INVALID_INPUT'));
    return;
  }
  next();
}
