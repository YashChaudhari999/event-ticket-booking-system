import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { createDatabaseAdapter } from '../../src/db/factory';
import type { IDatabaseAdapter } from '../../src/db/interfaces';

describe('Events API Routes (/api/events/*)', () => {
  let tempDir: string;
  let db: IDatabaseAdapter;
  let app: ReturnType<typeof createApp>;
  let userToken: string;
  let adminToken: string;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'etbs-evt-api-'));
    db = createDatabaseAdapter(`file:${path.join(tempDir, 'events-api.db')}`);
    await db.initialize();
    app = createApp({
      db,
      jwtSecret: 'integration-secret-key-min-32-chars',
      jwtExpiresIn: '1h',
    });

    const userRes = await request(app).post('/api/auth/register').send({
      name: 'Standard User',
      email: 'user@example.com',
      password: 'Password123!',
    });
    userToken = userRes.body.token;

    const adminHash = await bcrypt.hash('AdminPassword123!', 10);
    await db.users.create({
      name: 'Admin User',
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

  it('rejects unauthenticated requests to /api/events with 401', async () => {
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(401);
  });

  it('forbids non-admin users from creating, updating, or deleting events (403)', async () => {
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        eventCode: 'EVT-99',
        name: 'Unauthorized Event',
        venue: 'Hall',
        category: 'concert',
        dateTime: '2027-09-01T18:00:00.000Z',
        ticketPrice: 50,
        seatsAvailable: 100,
      });
    expect(createRes.status).toBe(403);

    const updateRes = await request(app)
      .put('/api/events/some-id')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Hacked' });
    expect(updateRes.status).toBe(403);

    const deleteRes = await request(app)
      .delete('/api/events/some-id')
      .set('Authorization', `Bearer ${userToken}`);
    expect(deleteRes.status).toBe(403);
  });

  it('allows admin to create, list upcoming, search, update, and delete events', async () => {
    // Past event (should not appear in default GET /api/events upcoming list)
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'OLD-01',
        name: 'Yesterday Expo',
        venue: 'Old Venue',
        category: 'conference',
        dateTime: '2020-01-01T10:00:00.000Z',
        ticketPrice: 20,
        seatsAvailable: 50,
      });

    // Upcoming event
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'TECH-2027',
        name: 'TypeScript Craft Conf',
        venue: 'Ahmedabad Convention Center',
        category: 'conference',
        dateTime: '2027-11-15T09:30:00.000Z',
        ticketPrice: 99.5,
        seatsAvailable: 150,
      });

    expect(createRes.status).toBe(201);
    const createdId = createRes.body.event.id;

    // Duplicate event code rejected
    const dupRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'TECH-2027',
        name: 'Duplicate Code',
        venue: 'Elsewhere',
        category: 'conference',
        dateTime: '2027-12-01T09:30:00.000Z',
        ticketPrice: 50,
        seatsAvailable: 20,
      });
    expect(dupRes.status).toBe(409);

    // Upcoming list visible to regular user
    const listRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.events).toHaveLength(1);
    expect(listRes.body.events[0].eventCode).toBe('TECH-2027');

    // Search endpoint works before /:id route and filters accurately
    const searchRes = await request(app)
      .get('/api/events/search')
      .query({ name: 'craft', minPrice: 50, maxPrice: 100 })
      .set('Authorization', `Bearer ${userToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.events).toHaveLength(1);

    // Update event
    const updateRes = await request(app)
      .put(`/api/events/${createdId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ venue: 'Grand Auditorium', ticketPrice: 120 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.event.venue).toBe('Grand Auditorium');
    expect(updateRes.body.event.ticketPrice).toBe(120);

    // Delete event
    const deleteRes = await request(app)
      .delete(`/api/events/${createdId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);

    const listAfterDelete = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listAfterDelete.body.events).toHaveLength(0);
  });
});
