import 'dotenv/config';
import { createApp } from './app';
import { createDatabaseAdapter } from './db/factory';
import { ensureSeedData } from './db/seed';

const DEV_FALLBACK_SECRET = 'dev-only-jwt-secret-change-in-production-32chars';

function resolveJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be configured with at least 16 characters in production');
  }
  return DEV_FALLBACK_SECRET;
}

async function startServer(): Promise<void> {
  const port = Number(process.env.PORT ?? 4000);
  const db = createDatabaseAdapter();
  await db.initialize();

  if (process.env.SEED_ON_START !== 'false') {
    await ensureSeedData(db, {
      seedSampleEvents: process.env.SEED_SAMPLE_EVENTS !== 'false',
    });
  }

  const app = createApp({
    db,
    jwtSecret: resolveJwtSecret(),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  });

  const server = app.listen(port, () => {
    console.log(`EventCraft API listening on port ${port} (${db.dialect})`);
  });

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await db.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
