import { Router } from 'express';
import { asyncHandler } from '../middleware/authMiddleware';
import type { AuthService } from '../services/authService';
import { loginSchema, parseWithSchema, registerSchema } from '../validation/schemas';

export function createAuthRouter(authService: AuthService): Router {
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

  return router;
}
