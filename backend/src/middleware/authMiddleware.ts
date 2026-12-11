import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { IUserRepository } from '../db/interfaces';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError';
import type { AuthService } from '../services/authService';
import type { UserRole } from '../types/domain';

export interface AuthenticatedPrincipal {
  id: string;
  email: string;
  role: UserRole;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthenticatedPrincipal;
    }
  }
}

export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

export function createAuthenticateMiddleware(
  authService: AuthService,
  users: IUserRepository
): RequestHandler {
  return asyncHandler(async (req, _res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or invalid Authorization header');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new UnauthorizedError('Authentication token cannot be empty');
    }

    const payload = authService.verifyToken(token);
    const user = await users.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedError('Account associated with this token no longer exists');
    }

    req.auth = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    next();
  });
}

export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      return next(new UnauthorizedError());
    }
    if (!allowedRoles.includes(req.auth.role)) {
      return next(new ForbiddenError('Admin privileges are required for this action'));
    }
    return next();
  };
}
