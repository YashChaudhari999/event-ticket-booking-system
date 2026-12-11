import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { createDatabaseAdapter } from '../../src/db/factory';
import type { IDatabaseAdapter } from '../../src/db/interfaces';

describe('Auth API Routes (/api/auth/*)', () => {
  let tempDir: string;
  let db: IDatabaseAdapter;
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'etbs-auth-api-'));
    db = createDatabaseAdapter(`file:${path.join(tempDir, 'api.db')}`);
    await db.initialize();
    app = createApp({
      db,
      jwtSecret: 'integration-secret-key-min-32-chars',
      jwtExpiresIn: '1h',
    });
  });

  afterEach(async () => {
    await db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('POST /api/auth/register creates user, strips privilege escalation, and returns JWT', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Neha Patel',
      email: 'neha@example.com',
      password: 'StrongPassword9!',
      role: 'admin', // Must not allow self-promoting to admin
    });

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('neha@example.com');
    expect(res.body.user.role).toBe('user');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(typeof res.body.token).toBe('string');
  });

  it('POST /api/auth/register validates required fields and rejects duplicate email', async () => {
    const badRes = await request(app).post('/api/auth/register').send({
      name: '',
      email: 'not-an-email',
      password: '123',
    });
    expect(badRes.status).toBe(400);
    expect(badRes.body.error.code).toBe('VALIDATION_ERROR');

    await request(app).post('/api/auth/register').send({
      name: 'Kiran',
      email: 'kiran@example.com',
      password: 'StrongPassword9!',
    });

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Kiran Clone',
      email: 'kiran@example.com',
      password: 'StrongPassword9!',
    });
    expect(dupRes.status).toBe(409);
  });

  it('POST /api/auth/login returns 200 with token for valid credentials and 401 otherwise', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Arjun',
      email: 'arjun@example.com',
      password: 'StrongPassword9!',
    });

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'arjun@example.com',
      password: 'StrongPassword9!',
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.user.email).toBe('arjun@example.com');
    expect(typeof okRes.body.token).toBe('string');

    const failRes = await request(app).post('/api/auth/login').send({
      email: 'arjun@example.com',
      password: 'WrongPassword!',
    });
    expect(failRes.status).toBe(401);
  });

  it('GET /api/health reports database health without auth', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('sqlite');
  });
});
