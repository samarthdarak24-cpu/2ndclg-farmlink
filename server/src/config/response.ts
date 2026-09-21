import { Request, Response, NextFunction } from 'express';

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  errorCode?: string;
  timestamp: string;
}

export function ok<T>(data: T, message?: string): ApiResponse<T> {
  return { success: true, data, message, timestamp: new Date().toISOString() };
}

export function fail(message: string, errorCode?: string): ApiResponse<never> {
  return { success: false, message, errorCode, timestamp: new Date().toISOString() };
}

export function errorHandler(
  err: Error & { statusCode?: number; errorCode?: string },
  _req: Request,
  res: Response<ApiResponse>,
  _next: NextFunction
) {
  console.error('[Error]', err.message, err.errorCode);
  const statusCode = err.statusCode || 500;
  const errorCode = err.errorCode || 'INTERNAL_ERROR';
  res.status(statusCode).json(fail(err.message || 'Internal server error', errorCode));
}

export function asyncHandler(
  // Loosen return type so handlers can early-return `res.json(...)`.
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
