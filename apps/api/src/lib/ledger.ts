import {
  BatchStatus,
  LedgerAccountType,
  LedgerEntryType,
  Prisma,
  StopStatus,
} from '@prisma/client';
import { prisma } from './prisma';
import { emitNotificationNew, emitWalletUpdated } from './socket';

type DbClient = Prisma.TransactionClient | typeof prisma;

export interface PostLedgerInput {
  accountType: LedgerAccountType;
  userId?: string | null;
  type: LedgerEntryType;
  amountPaisa: number;
  referenceType: string;
  referenceId: string;
  idempotencyKey: string;
  note?: string;
}

export async function postLedgerEntry(
  input: PostLedgerInput,
  tx: DbClient = prisma,
) {
  const existing = await tx.ledgerEntry.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) {
    return { entry: existing, created: false };
  }

  const entry = await tx.ledgerEntry.create({
    data: {
      accountType: input.accountType,
      userId: input.userId ?? null,
      type: input.type,
      amountPaisa: Math.round(input.amountPaisa),
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      idempotencyKey: input.idempotencyKey,
      note: input.note,
    },
  });

  // Keep DepositAccount cached balance synced atomically whenever RIDER_DEPOSIT moves
  if (input.accountType === LedgerAccountType.RIDER_DEPOSIT && input.userId) {
    const agg = await tx.ledgerEntry.aggregate({
      where: {
        userId: input.userId,
        accountType: LedgerAccountType.RIDER_DEPOSIT,
      },
      _sum: { amountPaisa: true },
    });
    const balance = Math.max(0, agg._sum.amountPaisa || 0);
    await tx.depositAccount.upsert({
      where: { riderId: input.userId },
      update: { balancePaisa: balance, limitPaisa: balance },
      create: { riderId: input.userId, balancePaisa: balance, limitPaisa: balance },
    });
  }

  if (input.userId) {
    emitWalletUpdated(input.userId, {
      accountType: input.accountType,
      type: input.type,
      amountPaisa: entry.amountPaisa,
    });
  }

  return { entry, created: true };
}

export interface RiderLimitSnapshot {
  depositBalancePaisa: number;
  limitPaisa: number;
  inHandParcelsPaisa: number;
  cashToTransferPaisa: number;
  inUsePaisa: number;
  availableLimitPaisa: number;
}

export async function computeRiderLimit(
  riderId: string,
  tx: DbClient = prisma,
): Promise<RiderLimitSnapshot> {
  const depositAgg = await tx.ledgerEntry.aggregate({
    where: { userId: riderId, accountType: LedgerAccountType.RIDER_DEPOSIT },
    _sum: { amountPaisa: true },
  });
  const depositBalancePaisa = Math.max(0, depositAgg._sum.amountPaisa || 0);

  const account = await tx.depositAccount.findUnique({ where: { riderId } });
  const limitPaisa = Math.max(depositBalancePaisa, account?.limitPaisa || 0);

  // Cash collected via COD minus cash transferred to S2C
  const codAgg = await tx.ledgerEntry.aggregate({
    where: {
      userId: riderId,
      accountType: LedgerAccountType.PLATFORM,
      type: {
        in: [
          LedgerEntryType.COD_COLLECTED,
          LedgerEntryType.COD_TRANSFERRED,
          LedgerEntryType.ADJUSTMENT,
        ],
      },
    },
    _sum: { amountPaisa: true },
  });
  const cashToTransferPaisa = Math.max(0, codAgg._sum.amountPaisa || 0);

  // Undelivered parcels currently assigned to rider in active batches
  const pendingStops = await tx.batchStop.findMany({
    where: {
      status: StopStatus.PENDING,
      batch: {
        riderId,
        status: {
          in: [
            BatchStatus.ACCEPTED,
            BatchStatus.PICKED_UP,
            BatchStatus.IN_PROGRESS,
          ],
        },
      },
    },
    include: { order: { select: { amountPaisa: true } } },
  });
  const inHandParcelsPaisa = pendingStops.reduce(
    (sum, s) => sum + s.order.amountPaisa,
    0,
  );

  const inUsePaisa = inHandParcelsPaisa + cashToTransferPaisa;
  const availableLimitPaisa = limitPaisa - inUsePaisa;

  return {
    depositBalancePaisa,
    limitPaisa,
    inHandParcelsPaisa,
    cashToTransferPaisa,
    inUsePaisa,
    availableLimitPaisa,
  };
}

/**
 * Acquires a PostgreSQL FOR UPDATE row lock on the rider's DepositAccount
 * inside an active transaction, ensuring concurrent batch accepts can never
 * over-allocate a rider's available deposit limit.
 */
export async function lockRiderDepositAccount(
  riderId: string,
  tx: Prisma.TransactionClient,
): Promise<RiderLimitSnapshot> {
  // Ensure DepositAccount row exists before locking
  await tx.depositAccount.upsert({
    where: { riderId },
    update: {},
    create: { riderId, balancePaisa: 0, limitPaisa: 0 },
  });
  await tx.$queryRaw`SELECT id FROM "DepositAccount" WHERE "riderId" = ${riderId} FOR UPDATE`;
  return computeRiderLimit(riderId, tx);
}

export async function getRiderEarningsSummary(
  riderId: string,
  tx: DbClient = prisma,
) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const allEarnings = await tx.ledgerEntry.aggregate({
    where: { userId: riderId, accountType: LedgerAccountType.RIDER_EARNING },
    _sum: { amountPaisa: true },
  });
  const pendingPayablePaisa = Math.max(0, allEarnings._sum.amountPaisa || 0);

  const todayBatches = await tx.batch.findMany({
    where: {
      riderId,
      status: BatchStatus.COMPLETED,
      completedAt: { gte: startOfDay },
    },
    include: { stops: true },
  });

  const todayDistanceKm =
    Math.round(
      todayBatches.reduce((sum, b) => sum + b.totalDistanceKm, 0) * 10,
    ) / 10;
  const todayDeliveredStops = todayBatches.reduce(
    (sum, b) =>
      sum + b.stops.filter((s) => s.status === StopStatus.DELIVERED).length,
    0,
  );
  const todayVerifiedReturns = todayBatches.reduce(
    (sum, b) =>
      sum +
      b.stops.filter(
        (s) =>
          (s.status === StopStatus.FAILED || s.status === StopStatus.RETURNED) &&
          s.proofVerified,
      ).length,
    0,
  );
  const todayTotalPaisa = todayBatches.reduce(
    (sum, b) => sum + b.riderEarningPaisa,
    0,
  );

  return {
    pendingPayablePaisa,
    todayDistanceKm,
    todayDeliveredStops,
    todayVerifiedReturns,
    todayTotalPaisa,
  };
}

export async function getSellerCodBalance(
  sellerId: string,
  tx: DbClient = prisma,
): Promise<number> {
  const agg = await tx.ledgerEntry.aggregate({
    where: { userId: sellerId, accountType: LedgerAccountType.SELLER_COD },
    _sum: { amountPaisa: true },
  });
  return Math.max(0, agg._sum.amountPaisa || 0);
}

export async function notifyUser(
  userId: string,
  title: string,
  body: string,
  referenceType?: string,
  referenceId?: string,
  tx: DbClient = prisma,
) {
  const created = await tx.notification.create({
    data: { userId, title, body, referenceType, referenceId },
  });
  emitNotificationNew(userId, {
    id: created.id,
    title: created.title,
    body: created.body,
    referenceType: created.referenceType,
    referenceId: created.referenceId,
    createdAt: created.createdAt,
  });
  return created;
}
