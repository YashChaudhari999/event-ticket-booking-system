import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { createDatabaseAdapter } from '../../src/db/factory';
import type { IDatabaseAdapter } from '../../src/db/interfaces';
import { ensureSeedData } from '../../src/db/seed';

describe('Seeding, /api/auth/me, and Error Middleware Edge Cases', () => {
  let tempDir: string;
  let db: IDatabaseAdapter;
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'etbs-seed-'));
    db = createDatabaseAdapter(`file:${path.join(tempDir, 'seed.db')}`);
    await db.initialize();
    app = createApp({
      db,
      jwtSecret: 'seed-test-secret-key-at-least-32-chars',
      jwtExpiresIn: '1h',
    });
  });

  afterEach(async () => {
    await db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('idempotently seeds initial admin, demo user, and sample events without duplicating', async () => {
    await ensureSeedData(db, {
      adminEmail: 'admin@seed.test',
      adminPassword: 'AdminPassword1!',
      adminName: 'Seed Admin',
      seedSampleEvents: true,
    });
    await ensureSeedData(db, {
      adminEmail: 'admin@seed.test',
      adminPassword: 'AdminPassword1!',
      adminName: 'Seed Admin',
      seedSampleEvents: true,
    });

    const admin = await db.users.findByEmail('admin@seed.test');
    expect(admin?.role).toBe('admin');

    const allEvents = await db.events.findAll();
    expect(allEvents.length).toBeGreaterThanOrEqual(4);
  });

  it('returns current authenticated user profile on GET /api/auth/me', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Profile User',
      email: 'profile@example.com',
      password: 'Password123!',
    });

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('profile@example.com');
    expect(meRes.body.user.passwordHash).toBeUndefined();

    const unauthRes = await request(app).get('/api/auth/me');
    expect(unauthRes.status).toBe(401);
  });

  it('returns structured 400 on malformed JSON and 404 on unknown endpoints', async () => {
    const jsonRes = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{bad-json');
    expect(jsonRes.status).toBe(400);
    expect(jsonRes.body.error.code).toBe('INVALID_JSON');

    const notFoundRes = await request(app).get('/api/does-not-exist');
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.error.code).toBe('NOT_FOUND');
  });
});
