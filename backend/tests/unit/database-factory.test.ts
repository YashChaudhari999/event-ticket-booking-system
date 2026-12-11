import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createDatabaseAdapter } from '../../src/db/factory';

describe('Database Factory (RED -> GREEN)', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rejects in-memory database URLs to enforce real persistence', () => {
    expect(() => createDatabaseAdapter(':memory:')).toThrow(/in-memory/i);
    expect(() => createDatabaseAdapter('file::memory:')).toThrow(/in-memory/i);
  });

  it('creates a disk-backed SQLite adapter for file URLs', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'etbs-factory-'));
    tempDirs.push(dir);
    const dbPath = path.join(dir, 'events.db');

    const adapter = createDatabaseAdapter(`file:${dbPath}`);
    await adapter.initialize();

    expect(adapter.dialect).toBe('sqlite');
    expect(fs.existsSync(dbPath)).toBe(true);
    expect(await adapter.healthCheck()).toBe(true);

    await adapter.close();
  });

  it('selects PostgreSQL dialect when given a postgres connection string', () => {
    const adapter = createDatabaseAdapter('postgresql://postgres:postgres@localhost:5432/event_booking');
    expect(adapter.dialect).toBe('postgresql');
  });
});
