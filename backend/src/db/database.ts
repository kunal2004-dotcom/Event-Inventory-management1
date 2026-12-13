import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';

const { DatabaseSync } = process.getBuiltinModule('node:sqlite') as typeof import('node:sqlite');

/**
 * Wraps Node's built-in persistent SQLite database, initializes schema constraints,
 * and exposes an explicit transaction helper for atomic multi-step updates.
 */
export class AppDatabase {
  public readonly conn: DatabaseSyncType;

  constructor(dbPath: string) {
    const resolved = path.resolve(dbPath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });

    this.conn = new DatabaseSync(resolved);
    this.conn.exec('PRAGMA foreign_keys = ON;');
    this.conn.exec('PRAGMA journal_mode = WAL;');
    this.initializeSchema();
  }

  private initializeSchema(): void {
    this.conn.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        venue TEXT NOT NULL,
        category TEXT NOT NULL,
        date_time TEXT NOT NULL,
        ticket_price REAL NOT NULL CHECK (ticket_price >= 0),
        seats_available INTEGER NOT NULL CHECK (seats_available >= 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        event_id INTEGER NOT NULL,
        tickets INTEGER NOT NULL CHECK (tickets >= 1),
        total_price REAL NOT NULL CHECK (total_price >= 0),
        booked_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_events_date_time ON events(date_time);
      CREATE INDEX IF NOT EXISTS idx_events_category ON events(category);
      CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
      CREATE INDEX IF NOT EXISTS idx_bookings_event_id ON bookings(event_id);
    `);
  }

  /**
   * Executes a synchronous unit of work inside an immediate SQLite transaction
   * so seat decrements/restorations cannot race across concurrent requests.
   */
  public transaction<T>(fn: () => T): T {
    this.conn.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.conn.exec('COMMIT');
      return result;
    } catch (err) {
      this.conn.exec('ROLLBACK');
      throw err;
    }
  }

  public close(): void {
    this.conn.close();
  }
}
