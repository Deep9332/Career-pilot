import type { NextFunction, Request, Response } from 'express';
import type { AnyZodObject, ZodTypeAny } from 'zod';
import { AppError } from './error.js';

interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: AnyZodObject | ZodTypeAny;
  params?: AnyZodObject | ZodTypeAny;
}

/** Validates request body, query, and/or route params against Zod schemas. */
export function validateRequest(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (schemas.body) {
        const parsedBody = schemas.body.safeParse(req.body);
        if (!parsedBody.success) {
          return next(
            new AppError(400, 'VALIDATION_ERROR', 'Invalid request body', parsedBody.error.flatten().fieldErrors)
          );
        }
        req.body = parsedBody.data;
      }

      if (schemas.query) {
        const parsedQuery = schemas.query.safeParse(req.query);
        if (!parsedQuery.success) {
          return next(
            new AppError(400, 'VALIDATION_ERROR', 'Invalid query parameters', parsedQuery.error.flatten().fieldErrors)
          );
        }
        req.query = parsedQuery.data;
      }

      if (schemas.params) {
        const parsedParams = schemas.params.safeParse(req.params);
        if (!parsedParams.success) {
          return next(
            new AppError(400, 'VALIDATION_ERROR', 'Invalid route parameters', parsedParams.error.flatten().fieldErrors)
          );
        }
        req.params = parsedParams.data;
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}
