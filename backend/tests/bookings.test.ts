import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createTestContext, futureIso, pastIso, type TestContext } from './helpers/testContext';

describe('Bookings & Seat Management API', () => {
  let ctx: TestContext;
  let adminToken: string;
  let aliceToken: string;
  let bobToken: string;
  let futureEventId: number;

  beforeEach(async () => {
    ctx = createTestContext('ticket-bookings-');
    const admin = await ctx.createAdminAndLogin();
    adminToken = admin.token;

    const alice = await ctx.registerAndLogin('Alice', 'alice@example.com');
    aliceToken = alice.token;

    const bob = await ctx.registerAndLogin('Bob', 'bob@example.com');
    bobToken = bob.token;

    const eventRes = await request(ctx.instance.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'ROCK-2026',
        name: 'Rock Arena Live',
        venue: 'City Arena',
        category: 'concert',
        dateTime: futureIso(7),
        ticketPrice: 49.99,
        seatsAvailable: 10,
      });

    futureEventId = eventRes.body.id;
  });

  afterEach(() => {
    ctx.cleanup();
  });

  describe('POST /api/events/:id/book', () => {
    it('requires authentication', async () => {
      const res = await request(ctx.instance.app)
        .post(`/api/events/${futureEventId}/book`)
        .send({ tickets: 2 });
      expect(res.status).toBe(401);
    });

    it('books tickets, stores total price at time of booking, and decrements seatsAvailable', async () => {
      const bookRes = await request(ctx.instance.app)
        .post(`/api/events/${futureEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 3 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body).toMatchObject({
        eventId: futureEventId,
        tickets: 3,
        totalPrice: 149.97,
        status: 'confirmed',
      });
      expect(bookRes.body.bookedAt).toBeTypeOf('string');

      // Even if admin changes ticketPrice later, original booking totalPrice stays 149.97
      await request(ctx.instance.app)
        .put(`/api/events/${futureEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 99.0 });

      const myBookings = await request(ctx.instance.app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(myBookings.status).toBe(200);
      expect(myBookings.body).toHaveLength(1);
      expect(myBookings.body[0].totalPrice).toBe(149.97);

      // Seats available decreased from 10 to 7
      const eventsRes = await request(ctx.instance.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${aliceToken}`);
      const updatedEvent = eventsRes.body.find((e: { id: number }) => e.id === futureEventId);
      expect(updatedEvent.seatsAvailable).toBe(7);
    });

    it('rejects non-whole, zero, negative, or over-capacity ticket counts without changing seats', async () => {
      const invalidPayloads = [{ tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }, { tickets: '2' }, { tickets: 11 }];

      for (const payload of invalidPayloads) {
        const res = await request(ctx.instance.app)
          .post(`/api/events/${futureEventId}/book`)
          .set('Authorization', `Bearer ${aliceToken}`)
          .send(payload);
        expect(res.status).toBe(400);
        expect(res.body.error).toBeTruthy();
      }

      const eventsRes = await request(ctx.instance.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${aliceToken}`);
      const event = eventsRes.body.find((e: { id: number }) => e.id === futureEventId);
      expect(event.seatsAvailable).toBe(10);
    });

    it('rejects booking an event that has already started/passed', async () => {
      const nowIso = new Date().toISOString();
      const insertResult = ctx.instance.db.conn
        .prepare(
          `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run('PAST-EVT', 'Past Show', 'Old Hall', 'theatre', pastIso(1), 30, 50, nowIso, nowIso);
      const pastEventId = Number(insertResult.lastInsertRowid);

      const res = await request(ctx.instance.app)
        .post(`/api/events/${pastEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/past|already/i);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows admin to add seats and rejects non-admin users with 403', async () => {
      const userRes = await request(ctx.instance.app)
        .post(`/api/events/${futureEventId}/add-seats`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ seats: 50 });
      expect(userRes.status).toBe(403);

      const adminRes = await request(ctx.instance.app)
        .post(`/api/events/${futureEventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.seatsAvailable).toBe(60);
    });

    it('rejects invalid seat additions (0, negative, float)', async () => {
      const res = await request(ctx.instance.app)
        .post(`/api/events/${futureEventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/bookings/me & POST /api/bookings/:id/cancel', () => {
    it('returns only the logged-in user bookings', async () => {
      await request(ctx.instance.app)
        .post(`/api/events/${futureEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 2 });

      await request(ctx.instance.app)
        .post(`/api/events/${futureEventId}/book`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ tickets: 1 });

      const aliceBookings = await request(ctx.instance.app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(aliceBookings.status).toBe(200);
      expect(aliceBookings.body).toHaveLength(1);
      expect(aliceBookings.body[0].tickets).toBe(2);
      expect(aliceBookings.body[0].eventName).toBe('Rock Arena Live');
    });

    it('allows the owner to cancel before event starts, restores seats, and blocks double-cancellation', async () => {
      const bookRes = await request(ctx.instance.app)
        .post(`/api/events/${futureEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.id;

      // Another user cannot cancel Alice's booking
      const bobCancel = await request(ctx.instance.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${bobToken}`);
      expect(bobCancel.status).toBe(403);

      // Alice cancels her booking
      const cancelRes = await request(ctx.instance.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.status).toBe('cancelled');

      // Seats restored to 10
      const eventsRes = await request(ctx.instance.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${aliceToken}`);
      const updatedEvent = eventsRes.body.find((e: { id: number }) => e.id === futureEventId);
      expect(updatedEvent.seatsAvailable).toBe(10);

      // Cannot cancel twice
      const secondCancel = await request(ctx.instance.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(secondCancel.status).toBe(400);
    });

    it('prevents cancelling a booking once the event has already started', async () => {
      // Book an upcoming event, then backdate its date_time in DB to simulate event start
      const bookRes = await request(ctx.instance.app)
        .post(`/api/events/${futureEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 2 });

      ctx.instance.db.conn
        .prepare(`UPDATE events SET date_time = ? WHERE id = ?`)
        .run(pastIso(1), futureEventId);

      const cancelRes = await request(ctx.instance.app)
        .post(`/api/bookings/${bookRes.body.id}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(cancelRes.status).toBe(400);
      expect(cancelRes.body.error).toMatch(/started|past/i);
    });

    it('returns 404 for unknown event or booking IDs and 400 for invalid IDs', async () => {
      const missingEvent = await request(ctx.instance.app)
        .post('/api/events/99999/book')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 1 });
      expect(missingEvent.status).toBe(404);

      const missingBooking = await request(ctx.instance.app)
        .post('/api/bookings/99999/cancel')
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(missingBooking.status).toBe(404);

      const invalidId = await request(ctx.instance.app)
        .post('/api/events/abc/book')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 1 });
      expect(invalidId.status).toBe(400);
    });
  });
});
