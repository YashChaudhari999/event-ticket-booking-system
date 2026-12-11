import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDatabaseAdapter } from '../../src/db/factory';
import type { IDatabaseAdapter } from '../../src/db/interfaces';
import { ConflictError, UnauthorizedError } from '../../src/errors/AppError';
import { AuthService } from '../../src/services/authService';

describe('AuthService (Unit/Contract TDD)', () => {
  let tempDir: string;
  let db: IDatabaseAdapter;
  let authService: AuthService;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'etbs-auth-svc-'));
    db = createDatabaseAdapter(`file:${path.join(tempDir, 'auth.db')}`);
    await db.initialize();
    authService = new AuthService(db.users, {
      jwtSecret: 'test-jwt-secret-must-be-long-enough-123',
      jwtExpiresIn: '1h',
    });
  });

  afterEach(async () => {
    await db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('registers a user with hashed password, user role, and valid JWT', async () => {
    const result = await authService.register({
      name: 'Yash Chaudhari',
      email: 'Yash@Example.com',
      password: 'Password123!',
    });

    expect(result.user.email).toBe('yash@example.com');
    expect(result.user.role).toBe('user');
    expect('passwordHash' in result.user).toBe(false);
    expect(typeof result.token).toBe('string');

    const payload = authService.verifyToken(result.token);
    expect(payload.sub).toBe(result.user.id);
    expect(payload.role).toBe('user');

    const stored = await db.users.findByEmail('yash@example.com');
    expect(stored?.passwordHash).not.toBe('Password123!');
  });

  it('prevents duplicate email registration across case differences', async () => {
    await authService.register({
      name: 'First',
      email: 'dup@example.com',
      password: 'Password123!',
    });

    await expect(
      authService.register({
        name: 'Second',
        email: 'DUP@example.com',
        password: 'Password123!',
      })
    ).rejects.toThrow(ConflictError);
  });

  it('authenticates valid user credentials and rejects invalid ones', async () => {
    await authService.register({
      name: 'Maya',
      email: 'maya@example.com',
      password: 'SecretPassword1',
    });

    const loginResult = await authService.login({
      email: 'MAYA@example.com',
      password: 'SecretPassword1',
    });
    expect(loginResult.user.email).toBe('maya@example.com');
    expect(loginResult.token.length).toBeGreaterThan(20);

    await expect(
      authService.login({ email: 'maya@example.com', password: 'WrongPassword' })
    ).rejects.toThrow(UnauthorizedError);

    await expect(
      authService.login({ email: 'nobody@example.com', password: 'SecretPassword1' })
    ).rejects.toThrow(UnauthorizedError);
  });
});
