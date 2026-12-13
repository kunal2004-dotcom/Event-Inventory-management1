import type { AppDatabase } from '../db/database';
import type { EventRecord } from '../types';

interface EventRow {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
  seats_available: number;
  created_at: string;
  updated_at: string;
}

export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface UpdateEventInput {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  dateTime?: string;
  ticketPrice?: number;
  seatsAvailable?: number;
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
  includePast?: boolean;
}

/**
 * Persistence gateway for events in SQLite.
 */
export class EventRepository {
  constructor(private readonly db: AppDatabase) {}

  private mapRow(row: EventRow): EventRecord {
    return {
      id: row.id,
      eventCode: row.event_code,
      name: row.name,
      venue: row.venue,
      category: row.category,
      dateTime: row.date_time,
      ticketPrice: row.ticket_price,
      seatsAvailable: row.seats_available,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  public create(input: CreateEventInput): EventRecord {
    const now = new Date().toISOString();
    const stmt = this.db.conn.prepare(
      `INSERT INTO events (
        event_code, name, venue, category, date_time, ticket_price, seats_available, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const result = stmt.run(
      input.eventCode,
      input.name,
      input.venue,
      input.category,
      input.dateTime,
      input.ticketPrice,
      input.seatsAvailable,
      now,
      now
    );
    return this.findById(Number(result.lastInsertRowid))!;
  }

  public findById(id: number): EventRecord | null {
    const row = this.db.conn
      .prepare(`SELECT * FROM events WHERE id = ?`)
      .get(id) as EventRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  public findByCode(eventCode: string): EventRecord | null {
    const row = this.db.conn
      .prepare(`SELECT * FROM events WHERE LOWER(event_code) = LOWER(?)`)
      .get(eventCode) as EventRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  public findUpcoming(nowIso: string): EventRecord[] {
    const rows = this.db.conn
      .prepare(`SELECT * FROM events WHERE date_time > ? ORDER BY date_time ASC`)
      .all(nowIso) as unknown as EventRow[];
    return rows.map((row) => this.mapRow(row));
  }

  public search(filters: EventSearchFilters, nowIso: string): EventRecord[] {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (!filters.includePast) {
      conditions.push('date_time > ?');
      params.push(nowIso);
    }
    if (filters.name) {
      conditions.push('LOWER(name) LIKE LOWER(?)');
      params.push(`%${filters.name}%`);
    }
    if (filters.venue) {
      conditions.push('LOWER(venue) LIKE LOWER(?)');
      params.push(`%${filters.venue}%`);
    }
    if (filters.category) {
      conditions.push('LOWER(category) = LOWER(?)');
      params.push(filters.category);
    }
    if (filters.startDate) {
      conditions.push('date_time >= ?');
      params.push(filters.startDate);
    }
    if (filters.endDate) {
      conditions.push('date_time <= ?');
      params.push(filters.endDate);
    }
    if (filters.minPrice !== undefined) {
      conditions.push('ticket_price >= ?');
      params.push(filters.minPrice);
    }
    if (filters.maxPrice !== undefined) {
      conditions.push('ticket_price <= ?');
      params.push(filters.maxPrice);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = this.db.conn
      .prepare(`SELECT * FROM events ${whereClause} ORDER BY date_time ASC`)
      .all(...params) as unknown as EventRow[];

    return rows.map((row) => this.mapRow(row));
  }

  public update(id: number, input: UpdateEventInput): EventRecord | null {
    const existing = this.findById(id);
    if (!existing) {
      return null;
    }

    const updatedAt = new Date().toISOString();
    this.db.conn
      .prepare(
        `UPDATE events
         SET event_code = ?, name = ?, venue = ?, category = ?, date_time = ?,
             ticket_price = ?, seats_available = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        input.eventCode ?? existing.eventCode,
        input.name ?? existing.name,
        input.venue ?? existing.venue,
        input.category ?? existing.category,
        input.dateTime ?? existing.dateTime,
        input.ticketPrice ?? existing.ticketPrice,
        input.seatsAvailable ?? existing.seatsAvailable,
        updatedAt,
        id
      );

    return this.findById(id);
  }

  public delete(id: number): boolean {
    const result = this.db.conn.prepare(`DELETE FROM events WHERE id = ?`).run(id);
    return Number(result.changes) > 0;
  }

  public addSeats(id: number, seatsToAdd: number): EventRecord | null {
    const updatedAt = new Date().toISOString();
    const result = this.db.conn
      .prepare(
        `UPDATE events
         SET seats_available = seats_available + ?, updated_at = ?
         WHERE id = ?`
      )
      .run(seatsToAdd, updatedAt, id);

    if (Number(result.changes) === 0) {
      return null;
    }
    return this.findById(id);
  }

  public decrementSeats(id: number, tickets: number): boolean {
    const updatedAt = new Date().toISOString();
    const result = this.db.conn
      .prepare(
        `UPDATE events
         SET seats_available = seats_available - ?, updated_at = ?
         WHERE id = ? AND seats_available >= ?`
      )
      .run(tickets, updatedAt, id, tickets);
    return Number(result.changes) > 0;
  }
}
