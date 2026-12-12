import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { createDatabaseAdapter } from '../../src/db/factory';
import type { IDatabaseAdapter } from '../../src/db/interfaces';

describe('Deployment Readiness (Proxy Rate-Limiting, CORS & Render Blueprint) (RED -> GREEN)', () => {
  let tempDir: string;
  let db: IDatabaseAdapter;
  const previousCorsOrigin = process.env.CORS_ORIGIN;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'etbs-deploy-'));
    db = createDatabaseAdapter(`file:${path.join(tempDir, 'deploy.db')}`);
    await db.initialize();
  });

  afterEach(async () => {
    if (previousCorsOrigin === undefined) {
      delete process.env.CORS_ORIGIN;
    } else {
      process.env.CORS_ORIGIN = previousCorsOrigin;
    }
    await db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('normalizes trailing slashes in CORS_ORIGIN env values for Vercel/Render integration', async () => {
    process.env.CORS_ORIGIN = 'https://eventcraft-app.vercel.app/, https://preview.vercel.app/';

    const app = createApp({
      db,
      jwtSecret: 'deploy-readiness-secret-min-32-chars',
    });

    const allowed = await request(app)
      .get('/api/health')
      .set('Origin', 'https://eventcraft-app.vercel.app');

    expect(allowed.status).toBe(200);
    expect(allowed.headers['access-control-allow-origin']).toBe(
      'https://eventcraft-app.vercel.app'
    );

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://untrusted.example.com');

    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('trusts reverse-proxy X-Forwarded-For headers so distinct clients get independent auth rate-limit buckets', async () => {
    const app = createApp({
      db,
      jwtSecret: 'deploy-readiness-secret-min-32-chars',
      authRateLimitMax: 2,
      authRateLimitWindowMs: 60_000,
    });

    for (let i = 0; i < 2; i++) {
      await request(app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', '203.0.113.10')
        .send({ email: 'missing@example.com', password: 'wrong' });
    }

    const firstClientBlocked = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.10')
      .send({ email: 'missing@example.com', password: 'wrong' });
    expect(firstClientBlocked.status).toBe(429);

    const secondClientAllowed = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '198.51.100.77')
      .send({ email: 'missing@example.com', password: 'wrong' });
    expect(secondClientAllowed.status).toBe(401);
  });

  it('configures render.yaml buildCommand to install devDependencies cleanly under NODE_ENV=production', () => {
    const renderYamlPath = path.resolve(process.cwd(), '../render.yaml');
    const content = fs.readFileSync(renderYamlPath, 'utf8');
    expect(content).toContain('--include=dev');
    expect(content).toContain('healthCheckPath: /api/health');
  });

  it('serves an API discovery payload on GET / so Render service URLs return 200 instead of 404', async () => {
    const app = createApp({
      db,
      jwtSecret: 'deploy-readiness-secret-min-32-chars',
    });

    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      service: 'EventCraft REST API',
      status: 'ok',
      health: '/api/health',
      docs: '/api/docs',
      openapi: '/api/openapi.json',
    });
  });
});
