import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { createDatabaseAdapter } from '../../src/db/factory';
import type { IDatabaseAdapter } from '../../src/db/interfaces';

describe('Bookings & Seat Management API Routes', () => {
  let tempDir: string;
  let db: IDatabaseAdapter;
  let app: ReturnType<typeof createApp>;
  let clockNow: Date;
  let userToken: string;
  let otherUserToken: string;
  let adminToken: string;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'etbs-book-api-'));
    db = createDatabaseAdapter(`file:${path.join(tempDir, 'bookings-api.db')}`);
    await db.initialize();
    clockNow = new Date('2027-01-01T10:00:00.000Z');
    app = createApp({
      db,
      jwtSecret: 'integration-secret-key-min-32-chars',
      jwtExpiresIn: '1h',
      now: () => clockNow,
    });

    const u1 = await request(app).post('/api/auth/register').send({
      name: 'User One',
      email: 'u1@example.com',
      password: 'Password123!',
    });
    userToken = u1.body.token;

    const u2 = await request(app).post('/api/auth/register').send({
      name: 'User Two',
      email: 'u2@example.com',
      password: 'Password123!',
    });
    otherUserToken = u2.body.token;

    const adminHash = await bcrypt.hash('AdminPassword123!', 10);
    await db.users.create({
      name: 'Admin',
      email: 'admin@example.com',
      passwordHash: adminHash,
      role: 'admin',
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminPassword123!',
    });
    adminToken = adminLogin.body.token;
  });

  afterEach(async () => {
    await db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('POST /api/events/:id/add-seats is Admin-only and increases seatsAvailable', async () => {
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'SEAT-01',
        name: 'Arena Show',
        venue: 'Dome',
        category: 'concert',
        dateTime: '2027-06-01T18:00:00.000Z',
        ticketPrice: 60,
        seatsAvailable: 10,
      });
    const eventId = createRes.body.event.id;

    const forbiddenRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 50 });
    expect(forbiddenRes.status).toBe(403);

    const badRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 0 });
    expect(badRes.status).toBe(400);

    const addRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });
    expect(addRes.status).toBe(200);
    expect(addRes.body.event.seatsAvailable).toBe(60);
  });

  it('supports booking, listing own bookings, and cancelling while enforcing ownership and double-cancel rules', async () => {
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'SHOW-2027',
        name: 'Craft Keynote',
        venue: 'Auditorium',
        category: 'conference',
        dateTime: '2027-07-15T14:00:00.000Z',
        ticketPrice: 40,
        seatsAvailable: 10,
      });
    const eventId = createRes.body.event.id;

    // Invalid fractional ticket count rejected
    const floatRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1.5 });
    expect(floatRes.status).toBe(400);

    // Valid booking
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking.tickets).toBe(3);
    expect(bookRes.body.booking.totalPrice).toBe(120);
    expect(bookRes.body.booking.status).toBe('confirmed');
    expect(bookRes.body.seatsAvailable).toBe(7);

    const bookingId = bookRes.body.booking.id;

    // Only logged-in user sees their own bookings
    const myBookingsRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(myBookingsRes.status).toBe(200);
    expect(myBookingsRes.body.bookings).toHaveLength(1);
    expect(myBookingsRes.body.bookings[0].event.eventCode).toBe('SHOW-2027');

    const otherBookingsRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(otherBookingsRes.status).toBe(200);
    expect(otherBookingsRes.body.bookings).toHaveLength(0);

    // Other user (and even admin) cannot cancel user's booking
    const foreignCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(foreignCancel.status).toBe(403);

    // Owner cancels successfully
    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('cancelled');
    expect(cancelRes.body.seatsAvailable).toBe(10);

    // Double cancellation rejected
    const secondCancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(secondCancelRes.status).toBe(409);
  });
});
