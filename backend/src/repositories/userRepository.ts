import type { AppDatabase } from '../db/database';
import type { User, UserRole } from '../types';

interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role?: UserRole;
}

/**
 * Persistence gateway for user records in SQLite.
 */
export class UserRepository {
  constructor(private readonly db: AppDatabase) {}

  private mapRow(row: UserRow): User {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      passwordHash: row.password_hash,
      role: row.role,
      createdAt: row.created_at,
    };
  }

  public create(input: CreateUserInput): User {
    const createdAt = new Date().toISOString();
    const role: UserRole = input.role ?? 'user';

    const stmt = this.db.conn.prepare(
      `INSERT INTO users (name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, ?)`
    );
    const result = stmt.run(input.name, input.email, input.passwordHash, role, createdAt);

    return {
      id: Number(result.lastInsertRowid),
      name: input.name,
      email: input.email,
      passwordHash: input.passwordHash,
      role,
      createdAt,
    };
  }

  public findByEmail(email: string): User | null {
    const stmt = this.db.conn.prepare(
      `SELECT id, name, email, password_hash, role, created_at
       FROM users WHERE email = ?`
    );
    const row = stmt.get(email) as UserRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  public findById(id: number): User | null {
    const stmt = this.db.conn.prepare(
      `SELECT id, name, email, password_hash, role, created_at
       FROM users WHERE id = ?`
    );
    const row = stmt.get(id) as UserRow | undefined;
    return row ? this.mapRow(row) : null;
  }
}
