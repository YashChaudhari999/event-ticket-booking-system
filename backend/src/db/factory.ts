import path from 'node:path';
import type { IDatabaseAdapter } from './interfaces';
import { PostgresDatabaseAdapter } from './postgresAdapter';
import { SqliteDatabaseAdapter } from './sqliteAdapter';

const DEFAULT_SQLITE_PATH = './data/events.db';

function assertPersistentDatabaseUrl(rawUrl: string): void {
  const normalized = rawUrl.trim().toLowerCase();
  if (
    normalized === ':memory:' ||
    normalized.startsWith('file::memory:') ||
    normalized.includes('mode=memory')
  ) {
    throw new Error('In-memory databases are not allowed; configure a persistent PostgreSQL or file-backed SQLite URL.');
  }
}

/**
 * Creates a persistent database adapter (PostgreSQL for postgres:// URLs, disk-backed SQLite otherwise).
 */
export function createDatabaseAdapter(databaseUrl?: string): IDatabaseAdapter {
  const target = (databaseUrl ?? process.env.DATABASE_URL ?? `file:${DEFAULT_SQLITE_PATH}`).trim();
  assertPersistentDatabaseUrl(target);

  if (target.startsWith('postgres://') || target.startsWith('postgresql://')) {
    return new PostgresDatabaseAdapter(target);
  }

  const filePath = target.startsWith('file:') ? target.slice('file:'.length) : target;
  if (!filePath) {
    throw new Error('Invalid SQLite DATABASE_URL: file path cannot be empty.');
  }

  return new SqliteDatabaseAdapter(path.resolve(filePath));
}
