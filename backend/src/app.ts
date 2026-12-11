import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { IDatabaseAdapter } from './db/interfaces';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createAuthRouter } from './routes/authRoutes';
import { AuthService } from './services/authService';

export interface AppDependencies {
  db: IDatabaseAdapter;
  jwtSecret: string;
  jwtExpiresIn?: string;
  corsOrigins?: string[];
}

function parseCorsOrigins(origins?: string[]): string[] | boolean {
  if (origins && origins.length > 0) return origins;
  const envOrigins = process.env.CORS_ORIGIN?.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (envOrigins && envOrigins.length > 0) return envOrigins;
  return true;
}

/**
 * Builds the configured Express application with injected database and security dependencies.
 */
export function createApp(deps: AppDependencies): Express {
  const app = express();
  const authService = new AuthService(deps.db.users, {
    jwtSecret: deps.jwtSecret,
    jwtExpiresIn: deps.jwtExpiresIn ?? '7d',
  });

  app.use(helmet());
  app.use(
    cors({
      origin: parseCorsOrigins(deps.corsOrigins),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (_req, res) => {
    const healthy = await deps.db.healthCheck();
    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      database: deps.db.dialect,
    });
  });

  app.use('/api/auth', createAuthRouter(authService));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
