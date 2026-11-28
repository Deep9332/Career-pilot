import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { captureServerException } from '../lib/sentry.js';

export class AppError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

/** Handles unmatched API routes with a structured 404 JSON response. */
export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`,
    },
  });
}

/** Centralized Express error handler mapping AppError, ZodError, and Prisma errors cleanly. */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the 5 MB size limit'
        : err.message;
    return res.status(400).json({
      error: {
        code: 'UPLOAD_ERROR',
        message,
      },
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: err.flatten().fieldErrors,
      },
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return res.status(409).json({
        error: {
          code: 'CONFLICT',
          message: 'A record with this unique value already exists',
        },
      });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Requested record was not found',
        },
      });
    }
  }

  const message = err instanceof Error ? err.message : 'Internal server error';
  const errName = err instanceof Error ? err.name : '';

  if (
    message.includes('insufficient_quota') ||
    message.includes('credit_balance_exhausted') ||
    message.includes('exceeded your current quota')
  ) {
    return res.status(503).json({
      error: {
        code: 'AI_PROVIDER_UNAVAILABLE',
        message:
          'AI provider quota or credits are exhausted. Add OpenAI billing credits or configure a free AI provider key.',
      },
    });
  }

  if (errName === 'AI_RetryError' || errName === 'AI_APICallError') {
    return res.status(503).json({
      error: {
        code: 'AI_PROVIDER_UNAVAILABLE',
        message: env.NODE_ENV === 'production' ? 'AI provider request failed.' : message,
      },
    });
  }

  console.error('Unhandled error:', err);
  captureServerException(err);

  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: env.NODE_ENV === 'production' ? 'Internal server error' : message,
    },
  });
}
