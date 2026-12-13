import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createTestContext, futureIso, pastIso, type TestContext } from './helpers/testContext';

describe('Events API (/api/events)', () => {
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    ctx = createTestContext('ticket-events-');
    const admin = await ctx.createAdminAndLogin();
    adminToken = admin.token;
    const user = await ctx.registerAndLogin('Regular User', 'user@example.com');
    userToken = user.token;
  });

  afterEach(() => {
    ctx.cleanup();
  });

  describe('Authentication & Authorization', () => {
    it('rejects unauthenticated requests to protected event routes with 401', async () => {
      const listRes = await request(ctx.instance.app).get('/api/events');
      expect(listRes.status).toBe(401);

      const searchRes = await request(ctx.instance.app).get('/api/events/search?name=Rock');
      expect(searchRes.status).toBe(401);

      const createRes = await request(ctx.instance.app).post('/api/events').send({});
      expect(createRes.status).toBe(401);
    });

    it('rejects non-admin users from creating, updating, or deleting events with 403', async () => {
      const createRes = await request(ctx.instance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'EVT-100',
          name: 'User Attempt',
          venue: 'Main Hall',
          category: 'concert',
          dateTime: futureIso(5),
          ticketPrice: 50,
          seatsAvailable: 100,
        });
      expect(createRes.status).toBe(403);

      const updateRes = await request(ctx.instance.app)
        .put('/api/events/1')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked' });
      expect(updateRes.status).toBe(403);

      const deleteRes = await request(ctx.instance.app)
        .delete('/api/events/1')
        .set('Authorization', `Bearer ${userToken}`);
      expect(deleteRes.status).toBe(403);
    });
  });

  describe('POST /api/events', () => {
    it('allows an admin to create a new event', async () => {
      const dateTime = futureIso(10);
      const res = await request(ctx.instance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'CON-2026',
          name: 'Symphony Under the Stars',
          venue: 'Grand Amphitheater',
          category: 'concert',
          dateTime,
          ticketPrice: 75.5,
          seatsAvailable: 200,
        });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        eventCode: 'CON-2026',
        name: 'Symphony Under the Stars',
        venue: 'Grand Amphitheater',
        category: 'concert',
        dateTime,
        ticketPrice: 75.5,
        seatsAvailable: 200,
      });
      expect(res.body.id).toBeTypeOf('number');
    });

    it('rejects duplicate event codes with 409 Conflict', async () => {
      await request(ctx.instance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UNIQ-001',
          name: 'First Event',
          venue: 'Venue A',
          category: 'conference',
          dateTime: futureIso(5),
          ticketPrice: 120,
          seatsAvailable: 50,
        });

      const dupRes = await request(ctx.instance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'uniq-001',
          name: 'Second Event',
          venue: 'Venue B',
          category: 'conference',
          dateTime: futureIso(6),
          ticketPrice: 90,
          seatsAvailable: 30,
        });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error).toMatch(/event code/i);
    });

    it('rejects invalid price, negative seats, or invalid dateTime with 400', async () => {
      const badSeats = await request(ctx.instance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-1',
          name: 'Bad Seats',
          venue: 'Hall',
          category: 'sports',
          dateTime: futureIso(3),
          ticketPrice: 20,
          seatsAvailable: -5,
        });
      expect(badSeats.status).toBe(400);

      const badDate = await request(ctx.instance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-2',
          name: 'Bad Date',
          venue: 'Hall',
          category: 'sports',
          dateTime: 'not-a-date',
          ticketPrice: 20,
          seatsAvailable: 10,
        });
      expect(badDate.status).toBe(400);
    });
  });

  describe('GET /api/events', () => {
    it('lists only upcoming events ordered chronologically', async () => {
      // Seed one past event directly in DB to verify filtering
      const nowIso = new Date().toISOString();
      ctx.instance.db.conn
        .prepare(
          `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run('PAST-1', 'Old Concert', 'Old Hall', 'concert', pastIso(2), 40, 20, nowIso, nowIso);

      await request(ctx.instance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'FUT-2',
          name: 'Later Event',
          venue: 'Hall B',
          category: 'theatre',
          dateTime: futureIso(10),
          ticketPrice: 60,
          seatsAvailable: 40,
        });

      await request(ctx.instance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'FUT-1',
          name: 'Sooner Event',
          venue: 'Hall A',
          category: 'concert',
          dateTime: futureIso(2),
          ticketPrice: 30,
          seatsAvailable: 100,
        });

      const res = await request(ctx.instance.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
      expect(res.body[0].eventCode).toBe('FUT-1');
      expect(res.body[1].eventCode).toBe('FUT-2');
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      const events = [
        {
          eventCode: 'JAZZ-1',
          name: 'Midnight Jazz Night',
          venue: 'Blue Note Arena',
          category: 'concert',
          dateTime: futureIso(3),
          ticketPrice: 45,
          seatsAvailable: 80,
        },
        {
          eventCode: 'TECH-1',
          name: 'Global TypeScript Summit',
          venue: 'Convention Center',
          category: 'conference',
          dateTime: futureIso(15),
          ticketPrice: 199,
          seatsAvailable: 300,
        },
        {
          eventCode: 'CUP-1',
          name: 'Championship Finals',
          venue: 'National Stadium',
          category: 'sports',
          dateTime: futureIso(30),
          ticketPrice: 120,
          seatsAvailable: 500,
        },
      ];

      for (const ev of events) {
        await request(ctx.instance.app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(ev);
      }
    });

    it('filters by name, venue, category, date range, and price range', async () => {
      const byName = await request(ctx.instance.app)
        .get('/api/events/search?name=jazz')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body).toHaveLength(1);
      expect(byName.body[0].eventCode).toBe('JAZZ-1');

      const byVenue = await request(ctx.instance.app)
        .get('/api/events/search?venue=Stadium')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.status).toBe(200);
      expect(byVenue.body).toHaveLength(1);
      expect(byVenue.body[0].eventCode).toBe('CUP-1');

      const byCategory = await request(ctx.instance.app)
        .get('/api/events/search?category=conference')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(byCategory.body).toHaveLength(1);
      expect(byCategory.body[0].eventCode).toBe('TECH-1');

      const byPrice = await request(ctx.instance.app)
        .get('/api/events/search?minPrice=100&maxPrice=150')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPrice.status).toBe(200);
      expect(byPrice.body).toHaveLength(1);
      expect(byPrice.body[0].eventCode).toBe('CUP-1');

      const byDate = await request(ctx.instance.app)
        .get(
          `/api/events/search?startDate=${encodeURIComponent(futureIso(10))}&endDate=${encodeURIComponent(futureIso(20))}`
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDate.status).toBe(200);
      expect(byDate.body).toHaveLength(1);
      expect(byDate.body[0].eventCode).toBe('TECH-1');
    });
  });

  describe('PUT /api/events/:id & DELETE /api/events/:id', () => {
    it('allows admin to update an event while keeping its own code, but rejects colliding codes', async () => {
      const e1 = await request(ctx.instance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-A',
          name: 'Event A',
          venue: 'Venue A',
          category: 'theatre',
          dateTime: futureIso(5),
          ticketPrice: 55,
          seatsAvailable: 60,
        });

      const e2 = await request(ctx.instance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-B',
          name: 'Event B',
          venue: 'Venue B',
          category: 'theatre',
          dateTime: futureIso(7),
          ticketPrice: 65,
          seatsAvailable: 60,
        });

      const selfUpdate = await request(ctx.instance.app)
        .put(`/api/events/${e1.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-A',
          name: 'Event A Updated',
          ticketPrice: 70,
        });
      expect(selfUpdate.status).toBe(200);
      expect(selfUpdate.body.name).toBe('Event A Updated');
      expect(selfUpdate.body.ticketPrice).toBe(70);

      const collideUpdate = await request(ctx.instance.app)
        .put(`/api/events/${e1.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: e2.body.eventCode,
        });
      expect(collideUpdate.status).toBe(409);
    });

    it('allows admin to delete an event and returns 404 for unknown events', async () => {
      const created = await request(ctx.instance.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'DEL-1',
          name: 'Temporary Event',
          venue: 'Hall X',
          category: 'concert',
          dateTime: futureIso(4),
          ticketPrice: 25,
          seatsAvailable: 20,
        });

      const delRes = await request(ctx.instance.app)
        .delete(`/api/events/${created.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);

      const notFound = await request(ctx.instance.app)
        .delete(`/api/events/${created.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(notFound.status).toBe(404);
    });
  });
});
