import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import { BadRequestError } from '../utils/errors.js';

interface ValidationSchemas {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schemas.body) {
        const result = schemas.body.safeParse(req.body);
        if (!result.success) {
          throw new BadRequestError('Validation failed', 'VALIDATION_ERROR', result.error.flatten().fieldErrors);
        }
        req.body = result.data;
      }

      if (schemas.query) {
        const result = schemas.query.safeParse(req.query);
        if (!result.success) {
          throw new BadRequestError('Invalid query parameters', 'VALIDATION_ERROR', result.error.flatten().fieldErrors);
        }
        req.query = result.data;
      }

      if (schemas.params) {
        const result = schemas.params.safeParse(req.params);
        if (!result.success) {
          throw new BadRequestError('Invalid route parameters', 'VALIDATION_ERROR', result.error.flatten().fieldErrors);
        }
        req.params = result.data;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
