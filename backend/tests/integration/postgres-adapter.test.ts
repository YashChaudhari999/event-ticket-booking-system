import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ConflictError } from '../../src/errors/AppError';
import { createDatabaseAdapter } from '../../src/db/factory';
import type { IDatabaseAdapter } from '../../src/db/interfaces';

const postgresUrl = process.env.TEST_POSTGRES_URL;
const describePg = postgresUrl ? describe : describe.skip;

describePg('PostgreSQL Adapter Integration (CI / Docker)', () => {
  let db: IDatabaseAdapter;

  beforeAll(async () => {
    db = createDatabaseAdapter(postgresUrl);
    await db.initialize();
  });

  afterAll(async () => {
    await db.close();
  });

  beforeEach(async () => {
    // Clean up any existing test records via unique prefixes per test run.
  });

  it('persists users, events, and atomic bookings in PostgreSQL', async () => {
    const suffix = Date.now();
    const user = await db.users.create({
      name: 'PG Tester',
      email: `pg-${suffix}@example.com`,
      passwordHash: 'hash',
      role: 'user',
    });

    const event = await db.events.create({
      eventCode: `PG-${suffix}`,
      name: 'Postgres Summit',
      venue: 'Cloud Hall',
      category: 'conference',
      dateTime: new Date('2027-09-10T10:00:00.000Z'),
      ticketPrice: 99.5,
      seatsAvailable: 10,
    });

    await expect(
      db.events.create({
        eventCode: `PG-${suffix}`,
        name: 'Duplicate',
        venue: 'Cloud Hall',
        category: 'conference',
        dateTime: new Date('2027-09-11T10:00:00.000Z'),
        ticketPrice: 50,
        seatsAvailable: 5,
      })
    ).rejects.toThrow(ConflictError);

    const booking = await db.runInTransaction(async (tx) => {
      const updated = await tx.events.decrementSeatsIfAvailable(event.id, 4);
      expect(updated?.seatsAvailable).toBe(6);
      return tx.bookings.create({
        userId: user.id,
        eventId: event.id,
        tickets: 4,
        totalPrice: 398,
      });
    });

    expect(booking.totalPrice).toBe(398);
    expect(booking.status).toBe('confirmed');
  });
});
