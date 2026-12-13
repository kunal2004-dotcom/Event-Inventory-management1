import type { NextFunction, Request, Response } from 'express';
import type { AuthService } from '../services/authService';
import type { AuthTokenPayload } from '../types';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';

declare global {
  namespace Express {
    interface Request {
      user?: AuthTokenPayload;
    }
  }
}

/**
 * Extracts and verifies a Bearer JWT from the Authorization header.
 */
export function createAuthMiddleware(authService: AuthService) {
  function authenticate(req: Request, _res: Response, next: NextFunction): void {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new UnauthorizedError('Missing or malformed Authorization header'));
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      return next(new UnauthorizedError('Missing authentication token'));
    }

    try {
      req.user = authService.verifyToken(token);
      next();
    } catch (err) {
      next(err);
    }
  }

  function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }
    if (req.user.role !== 'admin') {
      return next(new ForbiddenError('Admin privileges are required for this action'));
    }
    next();
  }

  return { authenticate, requireAdmin };
}
