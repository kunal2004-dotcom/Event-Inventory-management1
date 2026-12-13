import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { createApp, type AppInstance } from '../../src/app';

export interface TestContext {
  instance: AppInstance;
  cleanup: () => void;
  registerAndLogin: (name: string, email: string, password?: string) => Promise<{
    token: string;
    userId: number;
  }>;
  createAdminAndLogin: (email?: string) => Promise<{
    token: string;
    userId: number;
  }>;
}

export function createTestContext(prefix = 'ticket-test-'): TestContext {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const dbPath = path.join(tmpDir, 'test.db');
  const instance = createApp({ dbPath, jwtSecret: 'test-secret-key' });

  const cleanup = () => {
    instance.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  };

  const registerAndLogin = async (name: string, email: string, password = 'password123') => {
    const res = await request(instance.app)
      .post('/api/auth/register')
      .send({ name, email, password });

    return {
      token: res.body.token as string,
      userId: res.body.user.id as number,
    };
  };

  const createAdminAndLogin = async (email = 'admin@example.com') => {
    const password = 'adminPassword123';
    const passwordHash = await bcrypt.hash(password, 10);
    const createdAt = new Date().toISOString();

    instance.db.conn
      .prepare(
        `INSERT INTO users (name, email, password_hash, role, created_at)
         VALUES (?, ?, ?, 'admin', ?)`
      )
      .run('Admin User', email.toLowerCase(), passwordHash, createdAt);

    const loginRes = await request(instance.app)
      .post('/api/auth/login')
      .send({ email, password });

    return {
      token: loginRes.body.token as string,
      userId: loginRes.body.user.id as number,
    };
  };

  return { instance, cleanup, registerAndLogin, createAdminAndLogin };
}

export function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

export function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}
