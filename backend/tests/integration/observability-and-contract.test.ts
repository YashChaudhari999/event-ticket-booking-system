import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { createDatabaseAdapter } from '../../src/db/factory';
import type { IDatabaseAdapter } from '../../src/db/interfaces';

describe('API Observability, Rate Limiting, and OpenAPI Contract (RED -> GREEN)', () => {
  let tempDir: string;
  let db: IDatabaseAdapter;
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'etbs-obs-'));
    db = createDatabaseAdapter(`file:${path.join(tempDir, 'obs.db')}`);
    await db.initialize();
    app = createApp({
      db,
      jwtSecret: 'observability-secret-key-min-32-chars',
      jwtExpiresIn: '1h',
      authRateLimitMax: 3,
      authRateLimitWindowMs: 60_000,
    });
  });

  afterEach(async () => {
    await db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('propagates incoming X-Correlation-Id or generates one and includes it on error payloads', async () => {
    const customRes = await request(app)
      .get('/api/health')
      .set('X-Correlation-Id', 'trace-abc-123');
    expect(customRes.headers['x-correlation-id']).toBe('trace-abc-123');

    const generatedRes = await request(app).get('/api/does-not-exist');
    expect(generatedRes.status).toBe(404);
    expect(typeof generatedRes.headers['x-correlation-id']).toBe('string');
    expect(generatedRes.body.error.correlationId).toBe(
      generatedRes.headers['x-correlation-id']
    );
  });

  it('enforces auth rate limiting with 429 and Retry-After header', async () => {
    for (let i = 0; i < 3; i++) {
      const res = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'wrong',
      });
      expect(res.status).toBe(401);
    }

    const throttled = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'wrong',
    });
    expect(throttled.status).toBe(429);
    expect(throttled.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(throttled.headers['retry-after']).toBeDefined();
  });

  it('serves OpenAPI 3.0 specification at GET /api/openapi.json', async () => {
    const res = await request(app).get('/api/openapi.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.paths['/api/events']).toBeDefined();
    expect(res.body.paths['/api/events/{id}/book']).toBeDefined();
    expect(res.body.paths['/api/bookings/{id}/cancel']).toBeDefined();
  });

  it('supports GET /api/events/:id for authenticated users and returns 404 when missing', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Detail User',
      email: 'detail@example.com',
      password: 'Password123!',
    });
    const token = reg.body.token;

    const event = await db.events.create({
      eventCode: 'DET-01',
      name: 'Single Detail Event',
      venue: 'Main Hall',
      category: 'concert',
      dateTime: new Date('2028-03-01T18:00:00.000Z'),
      ticketPrice: 40,
      seatsAvailable: 25,
    });

    const okRes = await request(app)
      .get(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(okRes.status).toBe(200);
    expect(okRes.body.event.eventCode).toBe('DET-01');

    const missRes = await request(app)
      .get('/api/events/non-existent-id')
      .set('Authorization', `Bearer ${token}`);
    expect(missRes.status).toBe(404);
  });
});
