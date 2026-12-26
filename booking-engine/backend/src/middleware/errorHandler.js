import { ZodError } from 'zod';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export class AppError extends Error {
  constructor(statusCode, message, code = 'APP_ERROR', details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed.',
      code: 'VALIDATION_ERROR',
      details: err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err?.code === '22P02') {
    return res.status(400).json({
      error: 'Invalid identifier format.',
      code: 'INVALID_ID',
    });
  }

  if (err?.code === '23505') {
    return res.status(409).json({
      error: 'A conflicting record already exists.',
      code: 'CONFLICT',
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Malformed JSON body.',
      code: 'INVALID_JSON',
    });
  }

  logger.error('Unhandled request error', {
    requestId: req.requestId,
    method: req.method,
    path: req.originalUrl,
    error: err?.message || String(err),
    stack: env.isProduction ? undefined : err?.stack,
  });

  return res.status(500).json({
    error: 'Internal server error.',
    code: 'INTERNAL_ERROR',
    requestId: req.requestId,
  });
}
