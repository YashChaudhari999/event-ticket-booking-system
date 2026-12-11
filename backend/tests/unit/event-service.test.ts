import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDatabaseAdapter } from '../../src/db/factory';
import type { IDatabaseAdapter } from '../../src/db/interfaces';
import { ConflictError, NotFoundError, ValidationError } from '../../src/errors/AppError';
import { EventService } from '../../src/services/eventService';

describe('EventService (Unit/Contract TDD)', () => {
  let tempDir: string;
  let db: IDatabaseAdapter;
  let eventService: EventService;
  const fixedNow = new Date('2027-01-01T00:00:00.000Z');

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'etbs-evt-svc-'));
    db = createDatabaseAdapter(`file:${path.join(tempDir, 'events.db')}`);
    await db.initialize();
    eventService = new EventService(db.events, () => fixedNow);
  });

  afterEach(async () => {
    await db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('creates an event and rejects duplicate event codes', async () => {
    const created = await eventService.createEvent({
      eventCode: 'CONF-01',
      name: 'Craft Conf',
      venue: 'Main Hall',
      category: 'conference',
      dateTime: new Date('2027-02-01T10:00:00.000Z'),
      ticketPrice: 150,
      seatsAvailable: 200,
    });

    expect(created.eventCode).toBe('CONF-01');

    await expect(
      eventService.createEvent({
        eventCode: 'CONF-01',
        name: 'Another Conf',
        venue: 'Side Hall',
        category: 'conference',
        dateTime: new Date('2027-03-01T10:00:00.000Z'),
        ticketPrice: 100,
        seatsAvailable: 50,
      })
    ).rejects.toThrow(ConflictError);
  });

  it('returns only upcoming events from listUpcomingEvents', async () => {
    await eventService.createEvent({
      eventCode: 'PAST-01',
      name: 'Past Concert',
      venue: 'Old Arena',
      category: 'concert',
      dateTime: new Date('2026-12-31T23:59:00.000Z'),
      ticketPrice: 40,
      seatsAvailable: 10,
    });
    await eventService.createEvent({
      eventCode: 'FUT-02',
      name: 'Later Show',
      venue: 'Arena B',
      category: 'concert',
      dateTime: new Date('2027-05-01T18:00:00.000Z'),
      ticketPrice: 60,
      seatsAvailable: 20,
    });
    await eventService.createEvent({
      eventCode: 'FUT-01',
      name: 'Soon Show',
      venue: 'Arena A',
      category: 'sports',
      dateTime: new Date('2027-01-10T18:00:00.000Z'),
      ticketPrice: 50,
      seatsAvailable: 30,
    });

    const upcoming = await eventService.listUpcomingEvents();
    expect(upcoming.map((e) => e.eventCode)).toEqual(['FUT-01', 'FUT-02']);
  });

  it('allows updating an event with its own eventCode while rejecting collisions with another event', async () => {
    const e1 = await eventService.createEvent({
      eventCode: 'EVT-A',
      name: 'Event A',
      venue: 'Venue 1',
      category: 'theatre',
      dateTime: new Date('2027-03-01T18:00:00.000Z'),
      ticketPrice: 30,
      seatsAvailable: 40,
    });
    await eventService.createEvent({
      eventCode: 'EVT-B',
      name: 'Event B',
      venue: 'Venue 2',
      category: 'theatre',
      dateTime: new Date('2027-04-01T18:00:00.000Z'),
      ticketPrice: 35,
      seatsAvailable: 45,
    });

    const selfUpdated = await eventService.updateEvent(e1.id, {
      eventCode: 'EVT-A',
      name: 'Event A Renamed',
    });
    expect(selfUpdated.name).toBe('Event A Renamed');

    await expect(
      eventService.updateEvent(e1.id, { eventCode: 'EVT-B' })
    ).rejects.toThrow(ConflictError);

    await expect(
      eventService.updateEvent('non-existent-id', { name: 'Nope' })
    ).rejects.toThrow(NotFoundError);
  });

  it('searches events by name, venue, category, date range, and price range', async () => {
    await eventService.createEvent({
      eventCode: 'C1',
      name: 'Symphony Under Stars',
      venue: 'Riverfront Amphitheatre',
      category: 'concert',
      dateTime: new Date('2027-04-15T19:00:00.000Z'),
      ticketPrice: 75,
      seatsAvailable: 100,
    });
    await eventService.createEvent({
      eventCode: 'S1',
      name: 'Championship Finals',
      venue: 'National Stadium',
      category: 'sports',
      dateTime: new Date('2027-06-20T16:00:00.000Z'),
      ticketPrice: 120,
      seatsAvailable: 500,
    });

    const byName = await eventService.searchEvents({ name: 'symphony' });
    expect(byName.map((e) => e.eventCode)).toEqual(['C1']);

    const byVenueAndPrice = await eventService.searchEvents({
      venue: 'stadium',
      minPrice: 100,
      maxPrice: 150,
    });
    expect(byVenueAndPrice.map((e) => e.eventCode)).toEqual(['S1']);

    const byDateRange = await eventService.searchEvents({
      startDate: new Date('2027-04-01T00:00:00.000Z'),
      endDate: new Date('2027-05-01T00:00:00.000Z'),
      category: 'CONCERT',
    });
    expect(byDateRange.map((e) => e.eventCode)).toEqual(['C1']);

    await expect(
      eventService.searchEvents({ minPrice: 200, maxPrice: 100 })
    ).rejects.toThrow(ValidationError);
  });
});
