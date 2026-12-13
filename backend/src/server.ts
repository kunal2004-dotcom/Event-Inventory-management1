import fs from 'node:fs';
import path from 'node:path';
import 'dotenv/config';
import { createApp } from './app';
import { seedDatabase } from './db/seed';

const PORT = Number(process.env.PORT ?? 4000);
const DB_PATH = process.env.DATABASE_PATH ?? './data/ticket_booking.db';
const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-jwt-secret-change-in-production';
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? 'http://localhost:5173';
const DEFAULT_FRONTEND_DIST = path.resolve(__dirname, '../../frontend/dist');
const FRONTEND_DIST_PATH =
  process.env.FRONTEND_DIST_PATH ??
  (fs.existsSync(DEFAULT_FRONTEND_DIST) ? DEFAULT_FRONTEND_DIST : undefined);

async function bootstrap(): Promise<void> {
  if (process.env.AUTO_SEED !== 'false') {
    await seedDatabase(DB_PATH);
  }

  const { app, close } = createApp({
    dbPath: DB_PATH,
    jwtSecret: JWT_SECRET,
    corsOrigin: CORS_ORIGIN,
    frontendDistPath: FRONTEND_DIST_PATH,
  });

  const server = app.listen(PORT, () => {
    console.log(`Event Ticket Booking API running on http://localhost:${PORT}`);
  });

  const shutdown = () => {
    server.close(() => {
      close();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
