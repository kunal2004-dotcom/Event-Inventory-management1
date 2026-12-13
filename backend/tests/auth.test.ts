import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app';
import type { Express } from 'express';

describe('Auth API (/api/auth)', () => {
  let app: Express;
  let dbPath: string;
  let cleanup: () => void;

  beforeEach(() => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ticket-auth-test-'));
    dbPath = path.join(tmpDir, 'test.db');
    const created = createApp({ dbPath, jwtSecret: 'test-secret-key' });
    app = created.app;
    cleanup = () => {
      created.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    };
  });

  afterEach(() => {
    cleanup();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user and returns a JWT token without exposing password', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Alice Johnson',
          email: 'Alice@Example.com',
          password: 'password123',
        });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeTypeOf('string');
      expect(res.body.user).toMatchObject({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user',
      });
      expect(res.body.user.id).toBeDefined();
      expect(res.body.user.password).toBeUndefined();
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('rejects duplicate email registration with 409 Conflict', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'password123',
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Two',
        email: 'ALICE@example.com',
        password: 'password456',
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already/i);
    });

    it('rejects invalid email, short password, or missing name with 400', async () => {
      const badEmail = await request(app).post('/api/auth/register').send({
        name: 'Bob',
        email: 'not-an-email',
        password: 'password123',
      });
      expect(badEmail.status).toBe(400);

      const shortPass = await request(app).post('/api/auth/register').send({
        name: 'Bob',
        email: 'bob@example.com',
        password: '123',
      });
      expect(shortPass.status).toBe(400);

      const missingName = await request(app).post('/api/auth/register').send({
        name: '   ',
        email: 'bob@example.com',
        password: 'password123',
      });
      expect(missingName.status).toBe(400);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Charlie',
        email: 'charlie@example.com',
        password: 'secretPassword1',
      });
    });

    it('logs in an existing user with valid credentials and returns a JWT', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'Charlie@Example.com',
        password: 'secretPassword1',
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeTypeOf('string');
      expect(res.body.user).toMatchObject({
        name: 'Charlie',
        email: 'charlie@example.com',
        role: 'user',
      });
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('rejects wrong password with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'charlie@example.com',
        password: 'wrongPassword',
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toBeTruthy();
    });

    it('rejects non-existent email with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'secretPassword1',
      });

      expect(res.status).toBe(401);
    });

    it('rejects missing credentials with 400', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'charlie@example.com',
      });

      expect(res.status).toBe(400);
    });

    it('rejects malformed or invalid JWT tokens on protected routes with 401', async () => {
      const res = await request(app)
        .get('/api/events')
        .set('Authorization', 'Bearer not.a.valid.jwt');

      expect(res.status).toBe(401);
    });
  });
});
