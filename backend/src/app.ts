import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { IDatabaseAdapter } from './db/interfaces';
import { createAuthenticateMiddleware } from './middleware/authMiddleware';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createAuthRouter } from './routes/authRoutes';
import { createBookingRouter } from './routes/bookingRoutes';
import { createEventRouter } from './routes/eventRoutes';
import { AuthService } from './services/authService';
import { BookingService } from './services/bookingService';
import { EventService } from './services/eventService';

export interface AppDependencies {
  db: IDatabaseAdapter;
  jwtSecret: string;
  jwtExpiresIn?: string;
  corsOrigins?: string[];
  now?: () => Date;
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
  const clock = deps.now ?? (() => new Date());

  const authService = new AuthService(deps.db.users, {
    jwtSecret: deps.jwtSecret,
    jwtExpiresIn: deps.jwtExpiresIn ?? '7d',
  });
  const eventService = new EventService(deps.db.events, clock);
  const bookingService = new BookingService(deps.db, clock);
  const authenticate = createAuthenticateMiddleware(authService, deps.db.users);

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

  app.use('/api/auth', createAuthRouter(authService, deps.db.users, authenticate));
  app.use('/api/events', authenticate, createEventRouter(eventService, bookingService));
  app.use('/api/bookings', authenticate, createBookingRouter(bookingService));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
