import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ConflictError } from '../../src/errors/AppError';
import { createDatabaseAdapter } from '../../src/db/factory';
import type { IDatabaseAdapter } from '../../src/db/interfaces';

describe('SQLite File Adapter Persistence & Transactions', () => {
  let tempDir: string;
  let dbPath: string;
  let db: IDatabaseAdapter;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'etbs-sqlite-'));
    dbPath = path.join(tempDir, 'test.db');
    db = createDatabaseAdapter(`file:${dbPath}`);
    await db.initialize();
  });

  afterEach(async () => {
    await db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('persists users and events to disk across database reopens', async () => {
    const user = await db.users.create({
      name: 'Alice',
      email: 'alice@example.com',
      passwordHash: 'hashed-pw',
      role: 'user',
    });
    const event = await db.events.create({
      eventCode: 'CONF-2027',
      name: 'Craft Summit',
      venue: 'Ahmedabad Hall',
      category: 'conference',
      dateTime: new Date('2027-06-15T10:00:00.000Z'),
      ticketPrice: 49.99,
      seatsAvailable: 100,
    });

    await db.close();

    // Reopen fresh instance pointing at the same file
    db = createDatabaseAdapter(`file:${dbPath}`);
    await db.initialize();

    const foundUser = await db.users.findByEmail('alice@example.com');
    const foundEvent = await db.events.findById(event.id);

    expect(foundUser?.id).toBe(user.id);
    expect(foundEvent?.eventCode).toBe('CONF-2027');
    expect(foundEvent?.ticketPrice).toBe(49.99);
    expect(foundEvent?.seatsAvailable).toBe(100);
  });

  it('enforces unique email and unique eventCode constraints', async () => {
    await db.users.create({
      name: 'Bob',
      email: 'bob@example.com',
      passwordHash: 'pw',
      role: 'user',
    });

    await expect(
      db.users.create({
        name: 'Bob 2',
        email: 'bob@example.com',
        passwordHash: 'pw2',
        role: 'user',
      })
    ).rejects.toThrow(ConflictError);

    await db.events.create({
      eventCode: 'EVT-01',
      name: 'Jazz Night',
      venue: 'Blue Note',
      category: 'concert',
      dateTime: new Date('2027-07-01T19:00:00.000Z'),
      ticketPrice: 30,
      seatsAvailable: 50,
    });

    await expect(
      db.events.create({
        eventCode: 'EVT-01',
        name: 'Duplicate Code Show',
        venue: 'Other Hall',
        category: 'concert',
        dateTime: new Date('2027-07-02T19:00:00.000Z'),
        ticketPrice: 40,
        seatsAvailable: 20,
      })
    ).rejects.toThrow(ConflictError);
  });

  it('atomically reserves seats within a transaction and rejects overselling', async () => {
    const user = await db.users.create({
      name: 'Charlie',
      email: 'charlie@example.com',
      passwordHash: 'pw',
      role: 'user',
    });
    const event = await db.events.create({
      eventCode: 'ROCK-01',
      name: 'Indie Fest',
      venue: 'Open Arena',
      category: 'concert',
      dateTime: new Date('2027-08-01T18:00:00.000Z'),
      ticketPrice: 25.5,
      seatsAvailable: 3,
    });

    const booking = await db.runInTransaction(async (tx) => {
      const updated = await tx.events.decrementSeatsIfAvailable(event.id, 2);
      expect(updated?.seatsAvailable).toBe(1);
      return tx.bookings.create({
        userId: user.id,
        eventId: event.id,
        tickets: 2,
        totalPrice: 51,
      });
    });

    expect(booking.status).toBe('confirmed');
    expect(booking.totalPrice).toBe(51);

    const oversellAttempt = await db.runInTransaction(async (tx) => {
      return tx.events.decrementSeatsIfAvailable(event.id, 2);
    });
    expect(oversellAttempt).toBeNull();

    const after = await db.events.findById(event.id);
    expect(after?.seatsAvailable).toBe(1);
  });
});
