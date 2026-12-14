import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: process.env.PRISMA_LOG === 'true' ? ['query', 'warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export async function getSettingNumber(
  key: string,
  fallback: number,
  client: Pick<PrismaClient, 'setting'> = prisma,
): Promise<number> {
  const row = await client.setting.findUnique({ where: { key } });
  if (!row) return fallback;
  const parsed = Number(row.value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export async function getSettingsMap(
  client: Pick<PrismaClient, 'setting'> = prisma,
): Promise<Record<string, string>> {
  const rows = await client.setting.findMany({ orderBy: { key: 'asc' } });
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}
