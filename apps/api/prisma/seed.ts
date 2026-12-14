import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, UserRole, UserStatus } from '@prisma/client';

const prisma = new PrismaClient();

export const DEFAULT_ZONES = [
  {
    name: 'Gulberg',
    slug: 'gulberg',
    centerLat: 31.5101,
    centerLng: 74.344,
    radiusKm: 4.5,
  },
  {
    name: 'DHA',
    slug: 'dha',
    centerLat: 31.4697,
    centerLng: 74.4095,
    radiusKm: 6.0,
  },
  {
    name: 'Johar Town',
    slug: 'johar-town',
    centerLat: 31.4676,
    centerLng: 74.2728,
    radiusKm: 5.0,
  },
  {
    name: 'Model Town',
    slug: 'model-town',
    centerLat: 31.4832,
    centerLng: 74.3239,
    radiusKm: 4.0,
  },
  {
    name: 'Bahria Town',
    slug: 'bahria-town',
    centerLat: 31.3656,
    centerLng: 74.1835,
    radiusKm: 6.5,
  },
  {
    name: 'Garden Town',
    slug: 'garden-town',
    centerLat: 31.4998,
    centerLng: 74.3212,
    radiusKm: 3.5,
  },
  {
    name: 'Cantt',
    slug: 'cantt',
    centerLat: 31.5177,
    centerLng: 74.3834,
    radiusKm: 5.0,
  },
];

export const DEFAULT_SETTINGS: Array<{
  key: string;
  value: string;
  description: string;
}> = [
  {
    key: 'perKmRatePaisa',
    value: '2500',
    description: 'Rider earning per route kilometre in paisa (PKR 25/km)',
  },
  {
    key: 'deliveryBonusPaisa',
    value: '3000',
    description: 'Rider bonus per successful delivery in paisa (PKR 30/stop)',
  },
  {
    key: 'returnChargePaisa',
    value: '10000',
    description: 'Rider return trip charge for verified failed attempts in paisa (PKR 100)',
  },
  {
    key: 'minBatchOrders',
    value: '5',
    description: 'Minimum CREATED orders in a zone required to form a rider batch',
  },
  {
    key: 'maxBatchOrders',
    value: '10',
    description: 'Maximum orders per rider batch',
  },
  {
    key: 'defaultDepositPaisa',
    value: '1000000',
    description: 'Recommended rider security deposit in paisa (PKR 10,000)',
  },
  {
    key: 'feePerOrderPaisa',
    value: '22000',
    description: 'Combined delivery & system fee charged to seller per order in paisa (PKR 220)',
  },
  {
    key: 'returnFeePerOrderPaisa',
    value: '15000',
    description: 'Combined return handling & system fee charged to seller per verified return in paisa (PKR 150)',
  },
  {
    key: 'codPayoutDays',
    value: '2',
    description: 'Days after delivery before seller COD payout is scheduled',
  },
  {
    key: 'offerTimeoutSeconds',
    value: '60',
    description: 'Seconds a rider has to accept a batch offer before it rotates',
  },
  {
    key: 'geofenceRadiusMeters',
    value: '250',
    description: 'Maximum distance in meters from stop pin for proof verification',
  },
];

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('92') && digits.length === 12) {
    return '0' + digits.slice(2);
  }
  return digits;
}

export async function seedDatabase(client: PrismaClient = prisma) {
  for (const zone of DEFAULT_ZONES) {
    await client.zone.upsert({
      where: { slug: zone.slug },
      update: {
        name: zone.name,
        centerLat: zone.centerLat,
        centerLng: zone.centerLng,
        radiusKm: zone.radiusKm,
        active: true,
      },
      create: zone,
    });
  }

  const defaultZone = await client.zone.findFirst({
    where: { active: true },
    orderBy: { createdAt: 'asc' },
  });
  if (defaultZone) {
    await client.riderProfile.updateMany({
      where: { zoneId: null },
      data: { zoneId: defaultZone.id },
    });
    await client.sellerProfile.updateMany({
      where: { zoneId: null },
      data: { zoneId: defaultZone.id },
    });
  }

  for (const setting of DEFAULT_SETTINGS) {
    await client.setting.upsert({
      where: { key: setting.key },
      update: { description: setting.description },
      create: setting,
    });
  }

  const adminPhone = normalizePhone(process.env.ADMIN_PHONE || '');
  const adminPassword = process.env.ADMIN_PASSWORD || '';
  const adminName = process.env.ADMIN_NAME || 'S2C Operations Admin';

  if (adminPhone && adminPassword) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await client.user.upsert({
      where: { phone: adminPhone },
      update: {
        name: adminName,
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        passwordHash,
      },
      create: {
        name: adminName,
        phone: adminPhone,
        passwordHash,
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
      },
    });
  } else {
    console.warn(
      '[seed] Skipping admin user creation: ADMIN_PHONE or ADMIN_PASSWORD not set in .env',
    );
  }
}

const isDirectRun =
  process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');

if (isDirectRun) {
  seedDatabase()
    .then(() => {
      console.log('[seed] Lahore zones, system settings, and admin account seeded.');
    })
    .catch((err) => {
      console.error('[seed] Failed:', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
