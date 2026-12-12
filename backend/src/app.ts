import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { IDatabaseAdapter } from './db/interfaces';
import { openApiSpec } from './docs/openapi';
import { createAuthenticateMiddleware } from './middleware/authMiddleware';
import { correlationMiddleware } from './middleware/correlationMiddleware';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createRateLimiter } from './middleware/rateLimitMiddleware';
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
  authRateLimitMax?: number;
  authRateLimitWindowMs?: number;
}

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

function parseCorsOrigins(origins?: string[]): string[] | boolean {
  if (origins && origins.length > 0) {
    return origins.map(normalizeOrigin).filter(Boolean);
  }
  const envOrigins = process.env.CORS_ORIGIN?.split(',')
    .map(normalizeOrigin)
    .filter(Boolean);
  if (envOrigins && envOrigins.length > 0) return envOrigins;
  return true;
}

/**
 * Builds the configured Express application with injected database and security dependencies.
 */
export function createApp(deps: AppDependencies): Express {
  const app = express();
  app.set('trust proxy', 1);
  const clock = deps.now ?? (() => new Date());

  const authService = new AuthService(deps.db.users, {
    jwtSecret: deps.jwtSecret,
    jwtExpiresIn: deps.jwtExpiresIn ?? '7d',
  });
  const eventService = new EventService(deps.db.events, clock);
  const bookingService = new BookingService(deps.db, clock);
  const authenticate = createAuthenticateMiddleware(authService, deps.db.users);
  const authRateLimiter = createRateLimiter({
    windowMs: deps.authRateLimitWindowMs ?? 15 * 60 * 1000,
    maxRequests: deps.authRateLimitMax ?? 60,
  });

  app.use(helmet());
  app.use(correlationMiddleware);
  app.use(
    cors({
      origin: parseCorsOrigins(deps.corsOrigins),
      credentials: true,
      exposedHeaders: ['X-Correlation-Id'],
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/', (_req, res) => {
    res.status(200).json({
      service: 'EventCraft REST API',
      status: 'ok',
      health: '/api/health',
      docs: '/api/docs',
      openapi: '/api/openapi.json',
    });
  });

  app.get('/api/health', async (_req, res) => {
    const healthy = await deps.db.healthCheck();
    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      database: deps.db.dialect,
    });
  });

  app.get('/api/openapi.json', (_req, res) => {
    res.status(200).json(openApiSpec);
  });

  app.get('/api/docs', (_req, res) => {
    res.status(200).type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>EventCraft API Documentation</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f7f4ee; color: #1c1917; margin: 0; padding: 2rem; }
    main { max-width: 900px; margin: 0 auto; }
    h1 { margin: 0 0 0.5rem; font-size: 1.75rem; }
    p { color: #57534e; margin-top: 0; }
    .endpoint { background: #fdfbf7; border: 1px solid rgba(28,25,23,0.12); border-radius: 12px; padding: 1rem 1.25rem; margin-bottom: 0.75rem; }
    .method { display: inline-block; font-family: monospace; font-weight: 600; font-size: 0.75rem; padding: 0.2rem 0.5rem; border-radius: 6px; background: #c2410c; color: #fff; text-transform: uppercase; margin-right: 0.5rem; }
    .path { font-family: monospace; font-weight: 600; font-size: 0.95rem; }
    .summary { color: #57534e; font-size: 0.875rem; margin-top: 0.4rem; }
  </style>
</head>
<body>
  <main>
    <h1>EventCraft REST API</h1>
    <p>OpenAPI 3.0.3 Specification: <a href="/api/openapi.json">/api/openapi.json</a></p>
    <div id="routes">Loading endpoints...</div>
  </main>
  <script>
    fetch('/api/openapi.json').then(r => r.json()).then(spec => {
      const container = document.getElementById('routes');
      container.innerHTML = '';
      for (const [path, methods] of Object.entries(spec.paths || {})) {
        for (const [method, details] of Object.entries(methods)) {
          const card = document.createElement('div');
          card.className = 'endpoint';
          card.innerHTML = '<span class="method">' + method + '</span><span class="path">' + path + '</span><div class="summary">' + (details.summary || '') + '</div>';
          container.appendChild(card);
        }
      }
    });
  </script>
</body>
</html>`);
  });

  app.use('/api/auth', authRateLimiter, createAuthRouter(authService, deps.db.users, authenticate));
  app.use('/api/events', authenticate, createEventRouter(eventService, bookingService));
  app.use('/api/bookings', authenticate, createBookingRouter(bookingService));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
