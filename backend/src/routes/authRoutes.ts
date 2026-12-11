import { Router, type RequestHandler } from 'express';
import type { IUserRepository } from '../db/interfaces';
import { UnauthorizedError } from '../errors/AppError';
import { asyncHandler } from '../middleware/authMiddleware';
import { toPublicUser, type AuthService } from '../services/authService';
import { loginSchema, parseWithSchema, registerSchema } from '../validation/schemas';

export function createAuthRouter(
  authService: AuthService,
  users: IUserRepository,
  authenticate: RequestHandler
): Router {
  const router = Router();

  router.post(
    '/register',
    asyncHandler(async (req, res) => {
      const input = parseWithSchema(registerSchema, req.body);
      const result = await authService.register(input);
      res.status(201).json(result);
    })
  );

  router.post(
    '/login',
    asyncHandler(async (req, res) => {
      const input = parseWithSchema(loginSchema, req.body);
      const result = await authService.login(input);
      res.status(200).json(result);
    })
  );

  router.get(
    '/me',
    authenticate,
    asyncHandler(async (req, res) => {
      if (!req.auth) throw new UnauthorizedError();
      const user = await users.findById(req.auth.id);
      if (!user) throw new UnauthorizedError();
      res.status(200).json({ user: toPublicUser(user) });
    })
  );

  return router;
}
