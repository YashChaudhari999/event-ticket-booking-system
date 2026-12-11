import bcrypt from 'bcryptjs';
import 'dotenv/config';
import { createDatabaseAdapter } from './factory';
import type { IDatabaseAdapter } from './interfaces';

export interface SeedOptions {
  adminName?: string;
  adminEmail?: string;
  adminPassword?: string;
  seedSampleEvents?: boolean;
}

const BCRYPT_ROUNDS = 10;

function daysFromNow(days: number, hourUtc = 18): Date {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date;
}

/**
 * Idempotently provisions an admin account, demo member account, and initial sample events.
 */
export async function ensureSeedData(
  db: IDatabaseAdapter,
  options: SeedOptions = {}
): Promise<void> {
  const adminEmail = (
    options.adminEmail ??
    process.env.ADMIN_EMAIL ??
    'admin@eventcraft.local'
  )
    .trim()
    .toLowerCase();
  const adminPassword =
    options.adminPassword ?? process.env.ADMIN_PASSWORD ?? 'Admin@12345';
  const adminName = options.adminName ?? process.env.ADMIN_NAME ?? 'EventCraft Admin';

  const existingAdmin = await db.users.findByEmail(adminEmail);
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, BCRYPT_ROUNDS);
    await db.users.create({
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: 'admin',
    });
  }

  if (options.seedSampleEvents === false) {
    return;
  }

  const existingDemo = await db.users.findByEmail('demo@eventcraft.local');
  if (!existingDemo) {
    const demoHash = await bcrypt.hash('Demo@12345', BCRYPT_ROUNDS);
    await db.users.create({
      name: 'Riya Sharma',
      email: 'demo@eventcraft.local',
      passwordHash: demoHash,
      role: 'user',
    });
  }

  const existingEvents = await db.events.findAll();
  if (existingEvents.length > 0) {
    return;
  }

  const sampleEvents = [
    {
      eventCode: 'CONF-2027-01',
      name: 'Software Craftsmanship & XP Summit',
      venue: 'Tagore Memorial Hall, Ahmedabad',
      category: 'conference',
      dateTime: daysFromNow(14, 4),
      ticketPrice: 79.0,
      seatsAvailable: 120,
    },
    {
      eventCode: 'CONC-2027-02',
      name: 'Monsoon Acoustic Sessions',
      venue: 'Sabarmati Riverfront Amphitheatre',
      category: 'concert',
      dateTime: daysFromNow(21, 13),
      ticketPrice: 45.0,
      seatsAvailable: 64,
    },
    {
      eventCode: 'SPRT-2027-03',
      name: 'National Night Premier Cricket Cup',
      venue: 'Motera Pavilion Arena',
      category: 'sports',
      dateTime: daysFromNow(30, 14),
      ticketPrice: 110.0,
      seatsAvailable: 8,
    },
    {
      eventCode: 'THTR-2027-04',
      name: 'The Clockmaker of Old Delhi',
      venue: 'Prithvi Stage Theatre, Mumbai',
      category: 'theatre',
      dateTime: daysFromNow(38, 13),
      ticketPrice: 35.0,
      seatsAvailable: 42,
    },
    {
      eventCode: 'CONC-2027-05',
      name: 'Midnight Vinyl Quartet (Sold Out)',
      venue: 'Blue Note Courtyard, Bengaluru',
      category: 'concert',
      dateTime: daysFromNow(10, 15),
      ticketPrice: 60.0,
      seatsAvailable: 0,
    },
    {
      eventCode: 'CONF-PAST-00',
      name: 'Early Winter Design Retrospective',
      venue: 'Studio Atrium, Pune',
      category: 'conference',
      dateTime: daysFromNow(-2, 10),
      ticketPrice: 25.0,
      seatsAvailable: 18,
    },
  ];

  for (const event of sampleEvents) {
    await db.events.create(event);
  }
}

async function runCliSeed(): Promise<void> {
  const db = createDatabaseAdapter();
  await db.initialize();
  try {
    await ensureSeedData(db, { seedSampleEvents: true });
    console.log(`Seeded database (${db.dialect}) successfully.`);
  } finally {
    await db.close();
  }
}

if (require.main === module) {
  runCliSeed().catch((err) => {
    console.error('Failed to seed database:', err);
    process.exit(1);
  });
}
