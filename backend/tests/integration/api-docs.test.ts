import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { createDatabaseAdapter } from '../../src/db/factory';
import type { IDatabaseAdapter } from '../../src/db/interfaces';

describe('Interactive API Docs (/api/docs) (RED -> GREEN)', () => {
  let tempDir: string;
  let db: IDatabaseAdapter;
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'etbs-docs-'));
    db = createDatabaseAdapter(`file:${path.join(tempDir, 'docs.db')}`);
    await db.initialize();
    app = createApp({
      db,
      jwtSecret: 'docs-test-secret-key-min-32-characters',
      jwtExpiresIn: '1h',
    });
  });

  afterEach(async () => {
    await db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('serves an HTML API documentation explorer at GET /api/docs', async () => {
    const res = await request(app).get('/api/docs');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/i);
    expect(res.text).toContain('/api/openapi.json');
    expect(res.text).toContain('EventCraft');
  });
});
