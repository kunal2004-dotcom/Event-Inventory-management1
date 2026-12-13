import bcrypt from 'bcryptjs';
import 'dotenv/config';
import { AppDatabase } from './database';
import { EventRepository } from '../repositories/eventRepository';
import { UserRepository } from '../repositories/userRepository';

function daysFromNowIso(days: number, hour = 19): string {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
}

/**
 * Populates initial demo users (admin + standard user) and sample events when missing.
 */
export async function seedDatabase(dbPath: string): Promise<void> {
  const db = new AppDatabase(dbPath);
  try {
    const userRepo = new UserRepository(db);
    const eventRepo = new EventRepository(db);

    if (!userRepo.findByEmail('admin@eventhub.com')) {
      const passwordHash = await bcrypt.hash('Admin@123', 10);
      userRepo.create({
        name: 'EventHub Admin',
        email: 'admin@eventhub.com',
        passwordHash,
        role: 'admin',
      });
    }

    if (!userRepo.findByEmail('alex@eventhub.com')) {
      const passwordHash = await bcrypt.hash('User@123', 10);
      userRepo.create({
        name: 'Alex Rivera',
        email: 'alex@eventhub.com',
        passwordHash,
        role: 'user',
      });
    }

    const sampleEvents = [
      {
        eventCode: 'NEON-2027',
        name: 'Neon Horizon Electronic Festival',
        venue: 'Skyline Waterfront Arena',
        category: 'concert',
        dateTime: daysFromNowIso(5, 20),
        ticketPrice: 89.0,
        seatsAvailable: 140,
      },
      {
        eventCode: 'TSCONF-27',
        name: 'Global TypeScript & AI Summit',
        venue: 'Grand Metro Convention Hall',
        category: 'conference',
        dateTime: daysFromNowIso(12, 9),
        ticketPrice: 199.0,
        seatsAvailable: 250,
      },
      {
        eventCode: 'CHAMP-FIN',
        name: 'Premier League Championship Finals',
        venue: 'National Olympic Stadium',
        category: 'sports',
        dateTime: daysFromNowIso(18, 18),
        ticketPrice: 125.0,
        seatsAvailable: 85,
      },
      {
        eventCode: 'HAMLET-27',
        name: 'The Royal Playhouse: Midnight Hamlet',
        venue: 'Lyric Grand Theatre',
        category: 'theatre',
        dateTime: daysFromNowIso(9, 19),
        ticketPrice: 65.0,
        seatsAvailable: 42,
      },
      {
        eventCode: 'JAZZ-BLUE',
        name: 'Blue Note Acoustic Sessions',
        venue: 'Velvet Lounge & Jazz Club',
        category: 'concert',
        dateTime: daysFromNowIso(3, 21),
        ticketPrice: 54.0,
        seatsAvailable: 0,
      },
      {
        eventCode: 'DESIGN-UX',
        name: 'Future Craft Design Symposium',
        venue: 'Harbor Pavilion',
        category: 'conference',
        dateTime: daysFromNowIso(24, 10),
        ticketPrice: 149.0,
        seatsAvailable: 110,
      },
    ];

    for (const event of sampleEvents) {
      if (!eventRepo.findByCode(event.eventCode)) {
        eventRepo.create(event);
      }
    }
  } finally {
    db.close();
  }
}

if (require.main === module) {
  const dbPath = process.env.DATABASE_PATH ?? './data/ticket_booking.db';
  seedDatabase(dbPath)
    .then(() => {
      console.log(`Seeded database at ${dbPath}`);
    })
    .catch((err) => {
      console.error('Failed to seed database:', err);
      process.exit(1);
    });
}
