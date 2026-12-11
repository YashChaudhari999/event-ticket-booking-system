import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { ConflictError } from '../errors/AppError';
import type {
  Booking,
  CreateBookingInput,
  CreateEventInput,
  CreateUserInput,
  Event,
  EventSearchFilters,
  UpdateEventInput,
  User,
} from '../types/domain';
import type {
  IBookingRepository,
  IDatabaseAdapter,
  IEventRepository,
  ITransactionContext,
  IUserRepository,
} from './interfaces';
import {
  isUniqueConstraintError,
  mapBookingRow,
  mapBookingWithEventRow,
  mapEventRow,
  mapUserRow,
  roundCurrency,
  type BookingRow,
  type BookingWithEventRow,
  type EventRow,
  type UserRow,
} from './mappers';

class SqliteRepositories implements ITransactionContext {
  public readonly users: IUserRepository;
  public readonly events: IEventRepository;
  public readonly bookings: IBookingRepository;

  constructor(private readonly db: Database.Database) {
    this.users = {
      create: async (input: CreateUserInput): Promise<User> => {
        const now = new Date().toISOString();
        const id = crypto.randomUUID();
        const email = input.email.trim().toLowerCase();
        const role = input.role ?? 'user';

        try {
          this.db
            .prepare(
              `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)`
            )
            .run(id, input.name.trim(), email, input.passwordHash, role, now, now);
        } catch (error) {
          if (isUniqueConstraintError(error)) {
            throw new ConflictError('An account with this email already exists');
          }
          throw error;
        }

        const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow;
        return mapUserRow(row);
      },

      findByEmail: async (email: string): Promise<User | null> => {
        const row = this.db
          .prepare('SELECT * FROM users WHERE email = ?')
          .get(email.trim().toLowerCase()) as UserRow | undefined;
        return row ? mapUserRow(row) : null;
      },

      findById: async (id: string): Promise<User | null> => {
        const row = this.db
          .prepare('SELECT * FROM users WHERE id = ?')
          .get(id) as UserRow | undefined;
        return row ? mapUserRow(row) : null;
      },
    };

    this.events = {
      create: async (input: CreateEventInput): Promise<Event> => {
        const now = new Date().toISOString();
        const id = crypto.randomUUID();
        const price = roundCurrency(input.ticketPrice);

        try {
          this.db
            .prepare(
              `INSERT INTO events (id, event_code, name, venue, category, date_time, ticket_price, seats_available, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              id,
              input.eventCode.trim(),
              input.name.trim(),
              input.venue.trim(),
              input.category.trim(),
              input.dateTime.toISOString(),
              price,
              input.seatsAvailable,
              now,
              now
            );
        } catch (error) {
          if (isUniqueConstraintError(error)) {
            throw new ConflictError(`Event code '${input.eventCode.trim()}' already exists`);
          }
          throw error;
        }

        const row = this.db.prepare('SELECT * FROM events WHERE id = ?').get(id) as EventRow;
        return mapEventRow(row);
      },

      findById: async (id: string): Promise<Event | null> => {
        const row = this.db
          .prepare('SELECT * FROM events WHERE id = ?')
          .get(id) as EventRow | undefined;
        return row ? mapEventRow(row) : null;
      },

      findByCode: async (eventCode: string): Promise<Event | null> => {
        const row = this.db
          .prepare('SELECT * FROM events WHERE event_code = ?')
          .get(eventCode.trim()) as EventRow | undefined;
        return row ? mapEventRow(row) : null;
      },

      findUpcoming: async (now: Date): Promise<Event[]> => {
        const rows = this.db
          .prepare('SELECT * FROM events WHERE date_time > ? ORDER BY date_time ASC')
          .all(now.toISOString()) as EventRow[];
        return rows.map(mapEventRow);
      },

      findAll: async (): Promise<Event[]> => {
        const rows = this.db
          .prepare('SELECT * FROM events ORDER BY date_time ASC')
          .all() as EventRow[];
        return rows.map(mapEventRow);
      },

      search: async (filters: EventSearchFilters, now: Date): Promise<Event[]> => {
        const conditions: string[] = [];
        const params: unknown[] = [];

        if (filters.includePast === false) {
          conditions.push('date_time > ?');
          params.push(now.toISOString());
        }
        if (filters.name) {
          conditions.push('LOWER(name) LIKE LOWER(?)');
          params.push(`%${filters.name.trim()}%`);
        }
        if (filters.venue) {
          conditions.push('LOWER(venue) LIKE LOWER(?)');
          params.push(`%${filters.venue.trim()}%`);
        }
        if (filters.category) {
          conditions.push('LOWER(category) = LOWER(?)');
          params.push(filters.category.trim());
        }
        if (filters.startDate) {
          conditions.push('date_time >= ?');
          params.push(filters.startDate.toISOString());
        }
        if (filters.endDate) {
          conditions.push('date_time <= ?');
          params.push(filters.endDate.toISOString());
        }
        if (filters.minPrice !== undefined) {
          conditions.push('ticket_price >= ?');
          params.push(filters.minPrice);
        }
        if (filters.maxPrice !== undefined) {
          conditions.push('ticket_price <= ?');
          params.push(filters.maxPrice);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const rows = this.db
          .prepare(`SELECT * FROM events ${whereClause} ORDER BY date_time ASC`)
          .all(...params) as EventRow[];
        return rows.map(mapEventRow);
      },

      update: async (id: string, input: UpdateEventInput): Promise<Event | null> => {
        const existing = this.db
          .prepare('SELECT * FROM events WHERE id = ?')
          .get(id) as EventRow | undefined;
        if (!existing) return null;

        const now = new Date().toISOString();
        const eventCode = input.eventCode !== undefined ? input.eventCode.trim() : existing.event_code;
        const name = input.name !== undefined ? input.name.trim() : existing.name;
        const venue = input.venue !== undefined ? input.venue.trim() : existing.venue;
        const category = input.category !== undefined ? input.category.trim() : existing.category;
        const dateTime =
          input.dateTime !== undefined ? input.dateTime.toISOString() : String(existing.date_time);
        const ticketPrice =
          input.ticketPrice !== undefined
            ? roundCurrency(input.ticketPrice)
            : Number(existing.ticket_price);
        const seatsAvailable =
          input.seatsAvailable !== undefined
            ? input.seatsAvailable
            : Number(existing.seats_available);

        try {
          this.db
            .prepare(
              `UPDATE events
               SET event_code = ?, name = ?, venue = ?, category = ?, date_time = ?, ticket_price = ?, seats_available = ?, updated_at = ?
               WHERE id = ?`
            )
            .run(eventCode, name, venue, category, dateTime, ticketPrice, seatsAvailable, now, id);
        } catch (error) {
          if (isUniqueConstraintError(error)) {
            throw new ConflictError(`Event code '${eventCode}' already exists`);
          }
          throw error;
        }

        const updated = this.db.prepare('SELECT * FROM events WHERE id = ?').get(id) as EventRow;
        return mapEventRow(updated);
      },

      delete: async (id: string): Promise<boolean> => {
        const result = this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
        return result.changes > 0;
      },

      addSeats: async (id: string, seats: number): Promise<Event | null> => {
        const now = new Date().toISOString();
        const result = this.db
          .prepare(
            `UPDATE events
             SET seats_available = seats_available + ?, updated_at = ?
             WHERE id = ?`
          )
          .run(seats, now, id);
        if (result.changes === 0) return null;

        const updated = this.db.prepare('SELECT * FROM events WHERE id = ?').get(id) as EventRow;
        return mapEventRow(updated);
      },

      decrementSeatsIfAvailable: async (id: string, tickets: number): Promise<Event | null> => {
        const now = new Date().toISOString();
        const result = this.db
          .prepare(
            `UPDATE events
             SET seats_available = seats_available - ?, updated_at = ?
             WHERE id = ? AND seats_available >= ?`
          )
          .run(tickets, now, id, tickets);
        if (result.changes === 0) return null;

        const updated = this.db.prepare('SELECT * FROM events WHERE id = ?').get(id) as EventRow;
        return mapEventRow(updated);
      },
    };

    this.bookings = {
      create: async (input: CreateBookingInput): Promise<Booking> => {
        const now = new Date().toISOString();
        const id = crypto.randomUUID();
        const totalPrice = roundCurrency(input.totalPrice);

        this.db
          .prepare(
            `INSERT INTO bookings (id, user_id, event_id, tickets, total_price, booked_at, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, 'confirmed', ?, ?)`
          )
          .run(id, input.userId, input.eventId, input.tickets, totalPrice, now, now, now);

        const row = this.db.prepare('SELECT * FROM bookings WHERE id = ?').get(id) as BookingRow;
        return mapBookingRow(row);
      },

      findById: async (id: string): Promise<Booking | null> => {
        const row = this.db
          .prepare('SELECT * FROM bookings WHERE id = ?')
          .get(id) as BookingRow | undefined;
        return row ? mapBookingRow(row) : null;
      },

      findByUserId: async (userId: string) => {
        const rows = this.db
          .prepare(
            `SELECT b.*,
                    e.event_code,
                    e.name AS event_name,
                    e.venue AS event_venue,
                    e.category AS event_category,
                    e.date_time AS event_date_time,
                    e.ticket_price AS event_ticket_price
             FROM bookings b
             LEFT JOIN events e ON e.id = b.event_id
             WHERE b.user_id = ?
             ORDER BY b.booked_at DESC`
          )
          .all(userId) as BookingWithEventRow[];
        return rows.map(mapBookingWithEventRow);
      },

      markCancelled: async (id: string): Promise<Booking | null> => {
        const now = new Date().toISOString();
        const result = this.db
          .prepare(
            `UPDATE bookings
             SET status = 'cancelled', updated_at = ?
             WHERE id = ? AND status = 'confirmed'`
          )
          .run(now, id);
        if (result.changes === 0) return null;

        const row = this.db.prepare('SELECT * FROM bookings WHERE id = ?').get(id) as BookingRow;
        return mapBookingRow(row);
      },
    };
  }
}

/**
 * Disk-backed SQLite database adapter with WAL journaling and serialized transactions.
 */
export class SqliteDatabaseAdapter implements IDatabaseAdapter {
  public readonly dialect = 'sqlite' as const;
  private db: Database.Database | null = null;
  private repos: SqliteRepositories | null = null;
  private txMutex: Promise<void> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  private ensureInitialized(): SqliteRepositories {
    if (!this.db || !this.repos) {
      throw new Error('SqliteDatabaseAdapter has not been initialized');
    }
    return this.repos;
  }

  public get users(): IUserRepository {
    return this.ensureInitialized().users;
  }

  public get events(): IEventRepository {
    return this.ensureInitialized().events;
  }

  public get bookings(): IBookingRepository {
    return this.ensureInitialized().bookings;
  }

  public async initialize(): Promise<void> {
    if (this.db) return;

    fs.mkdirSync(path.dirname(path.resolve(this.filePath)), { recursive: true });
    this.db = new Database(this.filePath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.db.pragma('busy_timeout = 5000');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY,
        event_code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        venue TEXT NOT NULL,
        category TEXT NOT NULL,
        date_time TEXT NOT NULL,
        ticket_price REAL NOT NULL,
        seats_available INTEGER NOT NULL CHECK (seats_available >= 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_events_date_time ON events(date_time);
      CREATE INDEX IF NOT EXISTS idx_events_category ON events(category);

      CREATE TABLE IF NOT EXISTS bookings (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        tickets INTEGER NOT NULL CHECK (tickets >= 1),
        total_price REAL NOT NULL,
        booked_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
      CREATE INDEX IF NOT EXISTS idx_bookings_event_id ON bookings(event_id);
    `);

    this.repos = new SqliteRepositories(this.db);
  }

  public async healthCheck(): Promise<boolean> {
    if (!this.db) return false;
    const row = this.db.prepare('SELECT 1 AS ok').get() as { ok: number } | undefined;
    return row?.ok === 1;
  }

  public async runInTransaction<T>(fn: (tx: ITransactionContext) => Promise<T>): Promise<T> {
    this.ensureInitialized();
    const db = this.db!;
    const repos = this.repos!;

    // Serialize async transactions on the single SQLite connection so concurrent calls
    // never collide on nested BEGIN IMMEDIATE statements.
    const previous = this.txMutex;
    let release!: () => void;
    this.txMutex = new Promise<void>((resolve) => {
      release = resolve;
    });

    await previous;
    try {
      db.exec('BEGIN IMMEDIATE');
      try {
        const result = await fn(repos);
        db.exec('COMMIT');
        return result;
      } catch (error) {
        if (db.inTransaction) {
          db.exec('ROLLBACK');
        }
        throw error;
      }
    } finally {
      release();
    }
  }

  public async close(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
      this.repos = null;
    }
  }
}
