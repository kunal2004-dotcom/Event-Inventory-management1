import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type Express } from 'express';
import { AuthController } from './controllers/authController';
import { BookingController } from './controllers/bookingController';
import { EventController } from './controllers/eventController';
import { AppDatabase } from './db/database';
import { createAuthMiddleware } from './middleware/authMiddleware';
import { errorHandler } from './middleware/errorHandler';
import { BookingRepository } from './repositories/bookingRepository';
import { EventRepository } from './repositories/eventRepository';
import { UserRepository } from './repositories/userRepository';
import { createAuthRouter } from './routes/authRoutes';
import { createBookingRouter } from './routes/bookingRoutes';
import { createEventRouter } from './routes/eventRoutes';
import { AuthService } from './services/authService';
import { BookingService } from './services/bookingService';
import { EventService } from './services/eventService';

export interface AppConfig {
  dbPath: string;
  jwtSecret: string;
  corsOrigin?: string;
  frontendDistPath?: string;
}

export interface AppInstance {
  app: Express;
  db: AppDatabase;
  close: () => void;
}

/**
 * Composes the Express application, database connection, repositories, services, and routes.
 */
export function createApp(config: AppConfig): AppInstance {
  const db = new AppDatabase(config.dbPath);

  const userRepo = new UserRepository(db);
  const eventRepo = new EventRepository(db);
  const bookingRepo = new BookingRepository(db);

  const authService = new AuthService(userRepo, config.jwtSecret);
  const eventService = new EventService(eventRepo);
  const bookingService = new BookingService(db, bookingRepo, eventRepo);

  const authController = new AuthController(authService);
  const eventController = new EventController(eventService);
  const bookingController = new BookingController(bookingService);

  const { authenticate, requireAdmin } = createAuthMiddleware(authService);

  const app = express();
  app.use(cors(config.corsOrigin ? { origin: config.corsOrigin } : undefined));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(authController));
  app.use(
    '/api/events',
    createEventRouter({
      controller: eventController,
      bookingController,
      authenticate,
      requireAdmin,
    })
  );
  app.use(
    '/api/bookings',
    createBookingRouter({
      controller: bookingController,
      authenticate,
    })
  );

  if (config.frontendDistPath && fs.existsSync(config.frontendDistPath)) {
    const distDir = path.resolve(config.frontendDistPath);
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(errorHandler);

  return {
    app,
    db,
    close: () => db.close(),
  };
}
