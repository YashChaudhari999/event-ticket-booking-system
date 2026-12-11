import crypto from 'node:crypto';
import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
import { ConflictError } from '../errors/AppError';
import type {
  Booking,
  BookingWithEvent,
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

type QueryExecutor = {
  query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params?: unknown[]
  ): Promise<QueryResult<T>>;
};

class PostgresRepositories implements ITransactionContext {
  public readonly users: IUserRepository;
  public readonly events: IEventRepository;
  public readonly bookings: IBookingRepository;

  constructor(private readonly executor: QueryExecutor) {
    this.users = {
      create: async (input: CreateUserInput): Promise<User> => {
        const now = new Date();
        const id = crypto.randomUUID();
        const email = input.email.trim().toLowerCase();
        const role = input.role ?? 'user';

        try {
          const result = await this.executor.query<UserRow>(
            `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *`,
            [id, input.name.trim(), email, input.passwordHash, role, now, now]
          );
          return mapUserRow(result.rows[0]!);
        } catch (error) {
          if (isUniqueConstraintError(error)) {
            throw new ConflictError('An account with this email already exists');
          }
          throw error;
        }
      },

      findByEmail: async (email: string): Promise<User | null> => {
        const result = await this.executor.query<UserRow>(
          'SELECT * FROM users WHERE email = $1',
          [email.trim().toLowerCase()]
        );
        return result.rows[0] ? mapUserRow(result.rows[0]) : null;
      },

      findById: async (id: string): Promise<User | null> => {
        const result = await this.executor.query<UserRow>(
          'SELECT * FROM users WHERE id = $1',
          [id]
        );
        return result.rows[0] ? mapUserRow(result.rows[0]) : null;
      },
    };

    this.events = {
      create: async (input: CreateEventInput): Promise<Event> => {
        const now = new Date();
        const id = crypto.randomUUID();
        const price = roundCurrency(input.ticketPrice);

        try {
          const result = await this.executor.query<EventRow>(
            `INSERT INTO events (id, event_code, name, venue, category, date_time, ticket_price, seats_available, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
             RETURNING *`,
            [
              id,
              input.eventCode.trim(),
              input.name.trim(),
              input.venue.trim(),
              input.category.trim(),
              input.dateTime,
              price,
              input.seatsAvailable,
              now,
              now,
            ]
          );
          return mapEventRow(result.rows[0]!);
        } catch (error) {
          if (isUniqueConstraintError(error)) {
            throw new ConflictError(`Event code '${input.eventCode.trim()}' already exists`);
          }
          throw error;
        }
      },

      findById: async (id: string): Promise<Event | null> => {
        const result = await this.executor.query<EventRow>(
          'SELECT * FROM events WHERE id = $1',
          [id]
        );
        return result.rows[0] ? mapEventRow(result.rows[0]) : null;
      },

      findByCode: async (eventCode: string): Promise<Event | null> => {
        const result = await this.executor.query<EventRow>(
          'SELECT * FROM events WHERE event_code = $1',
          [eventCode.trim()]
        );
        return result.rows[0] ? mapEventRow(result.rows[0]) : null;
      },

      findUpcoming: async (now: Date): Promise<Event[]> => {
        const result = await this.executor.query<EventRow>(
          'SELECT * FROM events WHERE date_time > $1 ORDER BY date_time ASC',
          [now]
        );
        return result.rows.map(mapEventRow);
      },

      findAll: async (): Promise<Event[]> => {
        const result = await this.executor.query<EventRow>(
          'SELECT * FROM events ORDER BY date_time ASC'
        );
        return result.rows.map(mapEventRow);
      },

      search: async (filters: EventSearchFilters, now: Date): Promise<Event[]> => {
        const conditions: string[] = [];
        const params: unknown[] = [];

        const pushParam = (val: unknown): string => {
          params.push(val);
          return `$${params.length}`;
        };

        if (filters.includePast === false) {
          conditions.push(`date_time > ${pushParam(now)}`);
        }
        if (filters.name) {
          conditions.push(`name ILIKE ${pushParam(`%${filters.name.trim()}%`)}`);
        }
        if (filters.venue) {
          conditions.push(`venue ILIKE ${pushParam(`%${filters.venue.trim()}%`)}`);
        }
        if (filters.category) {
          conditions.push(`LOWER(category) = LOWER(${pushParam(filters.category.trim())})`);
        }
        if (filters.startDate) {
          conditions.push(`date_time >= ${pushParam(filters.startDate)}`);
        }
        if (filters.endDate) {
          conditions.push(`date_time <= ${pushParam(filters.endDate)}`);
        }
        if (filters.minPrice !== undefined) {
          conditions.push(`ticket_price >= ${pushParam(filters.minPrice)}`);
        }
        if (filters.maxPrice !== undefined) {
          conditions.push(`ticket_price <= ${pushParam(filters.maxPrice)}`);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const result = await this.executor.query<EventRow>(
          `SELECT * FROM events ${whereClause} ORDER BY date_time ASC`,
          params
        );
        return result.rows.map(mapEventRow);
      },

      update: async (id: string, input: UpdateEventInput): Promise<Event | null> => {
        const existingResult = await this.executor.query<EventRow>(
          'SELECT * FROM events WHERE id = $1',
          [id]
        );
        const existing = existingResult.rows[0];
        if (!existing) return null;

        const now = new Date();
        const eventCode = input.eventCode !== undefined ? input.eventCode.trim() : existing.event_code;
        const name = input.name !== undefined ? input.name.trim() : existing.name;
        const venue = input.venue !== undefined ? input.venue.trim() : existing.venue;
        const category = input.category !== undefined ? input.category.trim() : existing.category;
        const dateTime =
          input.dateTime !== undefined ? input.dateTime : new Date(existing.date_time);
        const ticketPrice =
          input.ticketPrice !== undefined
            ? roundCurrency(input.ticketPrice)
            : Number(existing.ticket_price);
        const seatsAvailable =
          input.seatsAvailable !== undefined
            ? input.seatsAvailable
            : Number(existing.seats_available);

        try {
          const result = await this.executor.query<EventRow>(
            `UPDATE events
             SET event_code = $1, name = $2, venue = $3, category = $4, date_time = $5, ticket_price = $6, seats_available = $7, updated_at = $8
             WHERE id = $9
             RETURNING *`,
            [eventCode, name, venue, category, dateTime, ticketPrice, seatsAvailable, now, id]
          );
          return result.rows[0] ? mapEventRow(result.rows[0]) : null;
        } catch (error) {
          if (isUniqueConstraintError(error)) {
            throw new ConflictError(`Event code '${eventCode}' already exists`);
          }
          throw error;
        }
      },

      delete: async (id: string): Promise<boolean> => {
        const result = await this.executor.query('DELETE FROM events WHERE id = $1', [id]);
        return (result.rowCount ?? 0) > 0;
      },

      addSeats: async (id: string, seats: number): Promise<Event | null> => {
        const result = await this.executor.query<EventRow>(
          `UPDATE events
           SET seats_available = seats_available + $1, updated_at = $2
           WHERE id = $3
           RETURNING *`,
          [seats, new Date(), id]
        );
        return result.rows[0] ? mapEventRow(result.rows[0]) : null;
      },

      decrementSeatsIfAvailable: async (id: string, tickets: number): Promise<Event | null> => {
        const result = await this.executor.query<EventRow>(
          `UPDATE events
           SET seats_available = seats_available - $1, updated_at = $2
           WHERE id = $3 AND seats_available >= $1
           RETURNING *`,
          [tickets, new Date(), id]
        );
        return result.rows[0] ? mapEventRow(result.rows[0]) : null;
      },
    };

    this.bookings = {
      create: async (input: CreateBookingInput): Promise<Booking> => {
        const now = new Date();
        const id = crypto.randomUUID();
        const totalPrice = roundCurrency(input.totalPrice);

        const result = await this.executor.query<BookingRow>(
          `INSERT INTO bookings (id, user_id, event_id, tickets, total_price, booked_at, status, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, 'confirmed', $7, $8)
           RETURNING *`,
          [id, input.userId, input.eventId, input.tickets, totalPrice, now, now, now]
        );
        return mapBookingRow(result.rows[0]!);
      },

      findById: async (id: string): Promise<Booking | null> => {
        const result = await this.executor.query<BookingRow>(
          'SELECT * FROM bookings WHERE id = $1',
          [id]
        );
        return result.rows[0] ? mapBookingRow(result.rows[0]) : null;
      },

      findByUserId: async (userId: string): Promise<BookingWithEvent[]> => {
        const result = await this.executor.query<BookingWithEventRow>(
          `SELECT b.*,
                  e.event_code,
                  e.name AS event_name,
                  e.venue AS event_venue,
                  e.category AS event_category,
                  e.date_time AS event_date_time,
                  e.ticket_price AS event_ticket_price
           FROM bookings b
           LEFT JOIN events e ON e.id = b.event_id
           WHERE b.user_id = $1
           ORDER BY b.booked_at DESC`,
          [userId]
        );
        return result.rows.map(mapBookingWithEventRow);
      },

      markCancelled: async (id: string): Promise<Booking | null> => {
        const result = await this.executor.query<BookingRow>(
          `UPDATE bookings
           SET status = 'cancelled', updated_at = $1
           WHERE id = $2 AND status = 'confirmed'
           RETURNING *`,
          [new Date(), id]
        );
        return result.rows[0] ? mapBookingRow(result.rows[0]) : null;
      },
    };
  }
}

function resolveSslConfig(connectionString: string): boolean | { rejectUnauthorized: boolean } {
  if (process.env.DATABASE_SSL === 'false') return false;
  const requiresSsl =
    process.env.DATABASE_SSL === 'true' ||
    connectionString.includes('sslmode=require') ||
    connectionString.includes('render.com') ||
    connectionString.includes('neon.tech');

  return requiresSsl ? { rejectUnauthorized: false } : false;
}

/**
 * PostgreSQL database adapter backed by a connection pool and ACID transactions.
 */
export class PostgresDatabaseAdapter implements IDatabaseAdapter {
  public readonly dialect = 'postgresql' as const;
  private readonly pool: Pool;
  private readonly repos: PostgresRepositories;

  constructor(connectionString: string) {
    this.pool = new Pool({
      connectionString,
      ssl: resolveSslConfig(connectionString),
    });
    this.repos = new PostgresRepositories(this.pool);
  }

  public get users(): IUserRepository {
    return this.repos.users;
  }

  public get events(): IEventRepository {
    return this.repos.events;
  }

  public get bookings(): IBookingRepository {
    return this.repos.bookings;
  }

  public async initialize(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY,
        event_code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        venue TEXT NOT NULL,
        category TEXT NOT NULL,
        date_time TIMESTAMPTZ NOT NULL,
        ticket_price NUMERIC(10, 2) NOT NULL,
        seats_available INTEGER NOT NULL CHECK (seats_available >= 0),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_events_date_time ON events(date_time);
      CREATE INDEX IF NOT EXISTS idx_events_category ON events(category);

      CREATE TABLE IF NOT EXISTS bookings (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        tickets INTEGER NOT NULL CHECK (tickets >= 1),
        total_price NUMERIC(12, 2) NOT NULL,
        booked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
      CREATE INDEX IF NOT EXISTS idx_bookings_event_id ON bookings(event_id);
    `);
  }

  public async healthCheck(): Promise<boolean> {
    try {
      const result = await this.pool.query<{ ok: number }>('SELECT 1 AS ok');
      return result.rows[0]?.ok === 1;
    } catch {
      return false;
    }
  }

  public async runInTransaction<T>(fn: (tx: ITransactionContext) => Promise<T>): Promise<T> {
    const client: PoolClient = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const txRepos = new PostgresRepositories(client);
      const result = await fn(txRepos);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  public async close(): Promise<void> {
    await this.pool.end();
  }
}
