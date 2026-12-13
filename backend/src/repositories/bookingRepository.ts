import type { AppDatabase } from '../db/database';
import type { BookingRecord, BookingStatus, BookingWithEvent } from '../types';

interface BookingRow {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: number;
  booked_at: string;
  status: BookingStatus;
}

interface BookingWithEventRow extends BookingRow {
  event_code: string;
  event_name: string;
  venue: string;
  category: string;
  event_date_time: string;
  ticket_price: number;
}

export interface CreateBookingInput {
  userId: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
}

/**
 * Persistence gateway for bookings in SQLite.
 */
export class BookingRepository {
  constructor(private readonly db: AppDatabase) {}

  private mapRow(row: BookingRow): BookingRecord {
    return {
      id: row.id,
      userId: row.user_id,
      eventId: row.event_id,
      tickets: row.tickets,
      totalPrice: row.total_price,
      bookedAt: row.booked_at,
      status: row.status,
    };
  }

  private mapWithEventRow(row: BookingWithEventRow): BookingWithEvent {
    return {
      ...this.mapRow(row),
      eventCode: row.event_code,
      eventName: row.event_name,
      venue: row.venue,
      category: row.category,
      eventDateTime: row.event_date_time,
      ticketPrice: row.ticket_price,
    };
  }

  public create(input: CreateBookingInput): BookingRecord {
    const result = this.db.conn
      .prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price, booked_at, status)
         VALUES (?, ?, ?, ?, ?, 'confirmed')`
      )
      .run(input.userId, input.eventId, input.tickets, input.totalPrice, input.bookedAt);

    return this.findById(Number(result.lastInsertRowid))!;
  }

  public findById(id: number): BookingRecord | null {
    const row = this.db.conn
      .prepare(`SELECT * FROM bookings WHERE id = ?`)
      .get(id) as BookingRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  public findByUserId(userId: number): BookingWithEvent[] {
    const rows = this.db.conn
      .prepare(
        `SELECT
           b.id,
           b.user_id,
           b.event_id,
           b.tickets,
           b.total_price,
           b.booked_at,
           b.status,
           e.event_code,
           e.name AS event_name,
           e.venue,
           e.category,
           e.date_time AS event_date_time,
           e.ticket_price
         FROM bookings b
         INNER JOIN events e ON e.id = b.event_id
         WHERE b.user_id = ?
         ORDER BY b.booked_at DESC, b.id DESC`
      )
      .all(userId) as unknown as BookingWithEventRow[];

    return rows.map((row) => this.mapWithEventRow(row));
  }

  public markCancelled(id: number): BookingRecord | null {
    this.db.conn
      .prepare(`UPDATE bookings SET status = 'cancelled' WHERE id = ?`)
      .run(id);
    return this.findById(id);
  }
}
