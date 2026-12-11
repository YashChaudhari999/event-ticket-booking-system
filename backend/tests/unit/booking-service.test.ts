import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDatabaseAdapter } from '../../src/db/factory';
import type { IDatabaseAdapter } from '../../src/db/interfaces';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../src/errors/AppError';
import { BookingService } from '../../src/services/bookingService';

describe('BookingService (Unit/Contract TDD)', () => {
  let tempDir: string;
  let db: IDatabaseAdapter;
  let clockNow: Date;
  let bookingService: BookingService;
  let aliceId: string;
  let bobId: string;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'etbs-book-svc-'));
    db = createDatabaseAdapter(`file:${path.join(tempDir, 'bookings.db')}`);
    await db.initialize();
    clockNow = new Date('2027-01-01T10:00:00.000Z');
    bookingService = new BookingService(db, () => clockNow);

    const alice = await db.users.create({
      name: 'Alice',
      email: 'alice@example.com',
      passwordHash: 'hash',
      role: 'user',
    });
    const bob = await db.users.create({
      name: 'Bob',
      email: 'bob@example.com',
      passwordHash: 'hash',
      role: 'user',
    });
    aliceId = alice.id;
    bobId = bob.id;
  });

  afterEach(async () => {
    await db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('books tickets atomically, calculates snapshot totalPrice, and decrements seats', async () => {
    const event = await db.events.create({
      eventCode: 'GALA-01',
      name: 'Spring Gala',
      venue: 'Symphony Hall',
      category: 'concert',
      dateTime: new Date('2027-03-01T19:00:00.000Z'),
      ticketPrice: 45.5,
      seatsAvailable: 10,
    });

    const { booking, seatsAvailable } = await bookingService.bookTickets(aliceId, event.id, 3);
    expect(booking.userId).toBe(aliceId);
    expect(booking.eventId).toBe(event.id);
    expect(booking.tickets).toBe(3);
    expect(booking.totalPrice).toBe(136.5);
    expect(booking.status).toBe('confirmed');
    expect(seatsAvailable).toBe(7);

    // Price change later must not alter historical booking totalPrice
    await db.events.update(event.id, { ticketPrice: 99 });
    const myBookings = await bookingService.listUserBookings(aliceId);
    expect(myBookings[0]?.totalPrice).toBe(136.5);
  });

  it('rejects non-integer, zero, negative, excessive tickets, or past events without altering seats', async () => {
    const futureEvent = await db.events.create({
      eventCode: 'FUT-10',
      name: 'Future Play',
      venue: 'Globe',
      category: 'theatre',
      dateTime: new Date('2027-04-01T18:00:00.000Z'),
      ticketPrice: 30,
      seatsAvailable: 5,
    });
    const pastEvent = await db.events.create({
      eventCode: 'PAST-10',
      name: 'Past Play',
      venue: 'Globe',
      category: 'theatre',
      dateTime: new Date('2027-01-01T09:59:00.000Z'),
      ticketPrice: 30,
      seatsAvailable: 5,
    });

    await expect(bookingService.bookTickets(aliceId, futureEvent.id, 0)).rejects.toThrow(
      ValidationError
    );
    await expect(bookingService.bookTickets(aliceId, futureEvent.id, -2)).rejects.toThrow(
      ValidationError
    );
    await expect(bookingService.bookTickets(aliceId, futureEvent.id, 1.5)).rejects.toThrow(
      ValidationError
    );
    await expect(bookingService.bookTickets(aliceId, futureEvent.id, 6)).rejects.toThrow(
      ConflictError
    );
    await expect(bookingService.bookTickets(aliceId, pastEvent.id, 1)).rejects.toThrow(
      ValidationError
    );
    await expect(bookingService.bookTickets(aliceId, 'missing-id', 1)).rejects.toThrow(
      NotFoundError
    );

    const unchanged = await db.events.findById(futureEvent.id);
    expect(unchanged?.seatsAvailable).toBe(5);
  });

  it('prevents overselling under concurrent booking requests', async () => {
    const scarceEvent = await db.events.create({
      eventCode: 'RARE-01',
      name: 'Intimate Acoustic Set',
      venue: 'Studio 9',
      category: 'concert',
      dateTime: new Date('2027-05-10T20:00:00.000Z'),
      ticketPrice: 80,
      seatsAvailable: 4,
    });

    const results = await Promise.allSettled([
      bookingService.bookTickets(aliceId, scarceEvent.id, 3),
      bookingService.bookTickets(bobId, scarceEvent.id, 3),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const updatedEvent = await db.events.findById(scarceEvent.id);
    expect(updatedEvent?.seatsAvailable).toBe(1);
  });

  it('allows owner to cancel before event starts, restores seats, and blocks duplicate or foreign cancels', async () => {
    const event = await db.events.create({
      eventCode: 'CAN-01',
      name: 'Tech Expo',
      venue: 'Expo Center',
      category: 'conference',
      dateTime: new Date('2027-02-15T12:00:00.000Z'),
      ticketPrice: 50,
      seatsAvailable: 20,
    });

    const { booking } = await bookingService.bookTickets(aliceId, event.id, 4);

    // Another user cannot cancel Alice's booking
    await expect(bookingService.cancelBooking(bobId, booking.id)).rejects.toThrow(ForbiddenError);

    // Owner cancels cleanly
    const cancelled = await bookingService.cancelBooking(aliceId, booking.id);
    expect(cancelled.booking.status).toBe('cancelled');
    expect(cancelled.seatsAvailable).toBe(20);

    // Cannot cancel twice
    await expect(bookingService.cancelBooking(aliceId, booking.id)).rejects.toThrow(ConflictError);

    // Seats were not double-restored
    const afterDouble = await db.events.findById(event.id);
    expect(afterDouble?.seatsAvailable).toBe(20);

    // Cannot cancel once event has started
    const { booking: secondBooking } = await bookingService.bookTickets(aliceId, event.id, 2);
    clockNow = new Date('2027-02-15T12:00:00.000Z');
    await expect(bookingService.cancelBooking(aliceId, secondBooking.id)).rejects.toThrow(
      ValidationError
    );
  });
});
