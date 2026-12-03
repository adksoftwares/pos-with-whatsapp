import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../core/ApiError';
import { ApiResponse } from '../core/ApiResponse';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { env } from '../config/env';

export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  if (err instanceof ApiError) {
    return ApiResponse.error(res, err.message, err.code, err.statusCode, err.details);
  }

  const codedErr = err as any;
  if (codedErr?.statusCode && codedErr?.code) {
    return ApiResponse.error(res, err.message, codedErr.code, codedErr.statusCode, codedErr.details);
  }

  if (err instanceof ZodError) {
    const details = err.errors.map((e) => ({
      path: e.path.join('.'),
      message: e.message,
    }));
    return ApiResponse.error(res, details[0]?.message || 'Validation failed', 'VALIDATION_ERROR', 400, details);
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = (err.meta?.target as string[] | undefined)?.join(', ') || 'field';
      return ApiResponse.error(res, `Duplicate record: ${target} already exists.`, 'DUPLICATE_RECORD', 409);
    }
    if (err.code === 'P2025') {
      return ApiResponse.error(res, 'Requested record was not found.', 'NOT_FOUND', 404);
    }
    if (err.code === 'P2003') {
      return ApiResponse.error(res, 'Invalid reference or record is in use.', 'FOREIGN_KEY_CONSTRAINT', 400);
    }
  }

  console.error('Unhandled Error:', err);
  const message = env.NODE_ENV === 'production' ? 'Internal Server Error' : err.message;
  return ApiResponse.error(res, message, 'INTERNAL_ERROR', 500);
};
