import {
  BatchStatus,
  DocumentStatus,
  OrderStatus,
  StopStatus,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { isTestMode } from '../config';
import { prisma, getSettingNumber } from '../lib/prisma';
import { AppError } from '../lib/errors';
import { logDispatch } from '../lib/debug';
import { sequenceStopsNearestFirst } from '../lib/geo';
import {
  computeRiderLimit,
  lockRiderDepositAccount,
  notifyUser,
} from '../lib/ledger';
import { emitBatchOffer, emitBatchUpdated, emitOrderUpdated } from '../lib/socket';

export const batchInclude = {
  zone: true,
  seller: {
    select: {
      id: true,
      name: true,
      phone: true,
      sellerProfile: true,
    },
  },
  rider: {
    select: {
      id: true,
      name: true,
      phone: true,
      riderProfile: true,
    },
  },
  offeredRider: {
    select: {
      id: true,
      name: true,
      phone: true,
    },
  },
  stops: {
    orderBy: { sequence: 'asc' as const },
    include: {
      order: {
        select: {
          id: true,
          publicCode: true,
          customerName: true,
          customerPhone: true,
          address: true,
          lat: true,
          lng: true,
          amountPaisa: true,
          paymentType: true,
          status: true,
          trackingToken: true,
          deliveredAt: true,
          feePaisa: true,
          zoneId: true,
          createdAt: true,
        },
      },
    },
  },
};

function generateBatchCode(): string {
  const num = Math.floor(10000 + Math.random() * 90000);
  return `B-${num}`;
}

export function areRiderDocsVerified(profile: {
  cnicStatus: DocumentStatus;
  licenceStatus: DocumentStatus;
}): boolean {
  return (
    profile.cnicStatus === DocumentStatus.VERIFIED &&
    profile.licenceStatus === DocumentStatus.VERIFIED
  );
}

export async function formBatchForSeller(
  sellerId: string,
  options: { zoneId?: string; force?: boolean; allowTestBypass?: boolean } = {},
) {
  const seller = await prisma.user.findUnique({
    where: { id: sellerId },
    include: { sellerProfile: true },
  });
  if (!seller || seller.role !== UserRole.SELLER || !seller.sellerProfile) {
    throw new AppError(404, 'Seller profile not found', 'SELLER_NOT_FOUND');
  }
  if (!seller.sellerProfile.approved && !options.force) {
    if (isTestMode()) {
      console.warn(
        `[TEST_MODE] Bypassing seller approval gate on formBatchForSeller for seller ${sellerId}`,
      );
    } else {
      throw new AppError(
        403,
        'Your company is waiting for approval. You can request batches after admin approval.',
        'SELLER_NOT_APPROVED',
      );
    }
  }

  const minBatchOrders = await getSettingNumber('minBatchOrders', 5);
  const maxBatchOrders = await getSettingNumber('maxBatchOrders', 10);
  const perKmRatePaisa = await getSettingNumber('perKmRatePaisa', 2500);
  const deliveryBonusPaisa = await getSettingNumber('deliveryBonusPaisa', 3000);

  const createdOrders = await prisma.order.findMany({
    where: {
      sellerId,
      status: OrderStatus.CREATED,
      ...(options.zoneId ? { zoneId: options.zoneId } : {}),
    },
    orderBy: { createdAt: 'asc' },
  });

  if (createdOrders.length === 0) {
    logDispatch('form:skip', { sellerId, reason: 'no_created_orders', zoneId: options.zoneId });
    return null;
  }

  const byZone = new Map<string, typeof createdOrders>();
  for (const order of createdOrders) {
    const arr = byZone.get(order.zoneId) || [];
    arr.push(order);
    byZone.set(order.zoneId, arr);
  }

  let targetZoneId = options.zoneId || '';
  let zoneOrders: typeof createdOrders = [];
  if (targetZoneId) {
    zoneOrders = byZone.get(targetZoneId) || [];
  } else {
    for (const [zId, list] of byZone.entries()) {
      if (list.length > zoneOrders.length) {
        targetZoneId = zId;
        zoneOrders = list;
      }
    }
  }

  const requiredCount = options.force ? 1 : minBatchOrders;
  if (zoneOrders.length < requiredCount) {
    logDispatch('form:skip', {
      sellerId,
      targetZoneId,
      createdCount: zoneOrders.length,
      requiredCount,
      reason: 'below_min_batch_orders',
    });
    if (options.force) {
      throw new AppError(400, 'No CREATED orders found to form a batch', 'NO_ORDERS');
    }
    return null;
  }

  const selected = zoneOrders.slice(0, maxBatchOrders);
  const { ordered, totalDistanceKm } = sequenceStopsNearestFirst(
    {
      lat: seller.sellerProfile.pickupLat,
      lng: seller.sellerProfile.pickupLng,
    },
    selected,
  );

  const totalValuePaisa = ordered.reduce((sum, o) => sum + o.amountPaisa, 0);
  const estimatedEarningPaisa = Math.round(
    totalDistanceKm * perKmRatePaisa + ordered.length * deliveryBonusPaisa,
  );

  const batch = await prisma.$transaction(async (tx) => {
    const fresh = await tx.order.findMany({
      where: {
        id: { in: ordered.map((o) => o.id) },
        status: OrderStatus.CREATED,
      },
    });
    if (fresh.length !== ordered.length) {
      throw new AppError(409, 'Some orders were already assigned to another batch', 'ORDERS_CONFLICT');
    }

    const created = await tx.batch.create({
      data: {
        publicCode: generateBatchCode(),
        sellerId,
        zoneId: targetZoneId,
        status: BatchStatus.FORMING,
        totalValuePaisa,
        totalDistanceKm,
        riderEarningPaisa: estimatedEarningPaisa,
        stops: {
          create: ordered.map((order, idx) => ({
            orderId: order.id,
            sequence: idx + 1,
            status: StopStatus.PENDING,
          })),
        },
      },
      include: batchInclude,
    });

    await tx.order.updateMany({
      where: { id: { in: ordered.map((o) => o.id) } },
      data: { status: OrderStatus.IN_BATCH },
    });

    return created;
  });

  logDispatch('form:created', {
    batchId: batch.id,
    publicCode: batch.publicCode,
    sellerId,
    zoneId: targetZoneId,
    zoneName: batch.zone.name,
    stopsCount: ordered.length,
    totalValuePaisa,
  });

  await notifyUser(
    sellerId,
    `Batch ${batch.publicCode} formed`,
    `${ordered.length} orders grouped in ${batch.zone.name}. Looking for a verified rider.`,
    'BATCH',
    batch.id,
  );

  emitOrderUpdated(sellerId, {
    batchId: batch.id,
    status: OrderStatus.IN_BATCH,
    orderIds: ordered.map((o) => o.id),
  });
  emitBatchUpdated(sellerId, null, {
    batchId: batch.id,
    publicCode: batch.publicCode,
    status: batch.status,
  });

  const offered = await offerBatchToNextRider(batch.id, {
    allowTestBypass: options.allowTestBypass,
  });
  return offered || batch;
}

export async function rotateExpiredOffers() {
  const now = new Date();
  const expired = await prisma.batch.findMany({
    where: {
      status: BatchStatus.OFFERED,
      offerExpiresAt: { lt: now },
    },
  });

  for (const batch of expired) {
    const previousRiderId = batch.offeredToRiderId || undefined;
    await prisma.batch.update({
      where: { id: batch.id },
      data: {
        status: BatchStatus.FORMING,
        offeredToRiderId: null,
        offerExpiresAt: null,
      },
    });
    logDispatch('offer:expired', {
      batchId: batch.id,
      publicCode: batch.publicCode,
      previousRiderId,
    });
    // Prefer another rider first; if none exist, allow re-offering to the same online rider
    const rotated = await offerBatchToNextRider(batch.id, {
      preferExcludeRiderId: previousRiderId,
    });
    if (rotated && rotated.status === BatchStatus.FORMING && previousRiderId) {
      await offerBatchToNextRider(batch.id);
    }
  }

  // Also sweep any waiting FORMING batches so newly-online/topped-up riders pick them up
  const waitingBatches = await prisma.batch.findMany({
    where: { status: BatchStatus.FORMING },
    orderBy: { createdAt: 'asc' },
    take: 25,
  });
  for (const waiting of waitingBatches) {
    await offerBatchToNextRider(waiting.id);
  }
}

export async function offerBatchToNextRider(
  batchId: string,
  options: { allowTestBypass?: boolean; preferExcludeRiderId?: string } = {},
) {
  const batch = await prisma.batch.findUnique({
    where: { id: batchId },
    include: batchInclude,
  });
  if (!batch) return null;
  if (batch.status !== BatchStatus.FORMING && batch.status !== BatchStatus.OFFERED) {
    return batch;
  }

  const offerTimeoutSeconds = await getSettingNumber('offerTimeoutSeconds', 60);
  const testMode = isTestMode();

  const allRiders = await prisma.user.findMany({
    where: {
      role: UserRole.RIDER,
      status: UserStatus.ACTIVE,
      id: { notIn: batch.declinedRiderIds },
    },
    include: {
      riderProfile: { include: { zone: true } },
      depositAccount: true,
    },
    orderBy: { createdAt: 'asc' },
  });

  let selectedRiderId: string | null = null;
  let bypassFallbackId: string | null = null;

  for (const candidate of allRiders) {
    const profile = candidate.riderProfile;
    if (!profile) {
      logDispatch('offer:candidate', {
        batchCode: batch.publicCode,
        riderId: candidate.id,
        eligible: false,
        reason: 'missing_profile',
      });
      continue;
    }

    if (options.preferExcludeRiderId && candidate.id === options.preferExcludeRiderId) {
      logDispatch('offer:candidate', {
        batchCode: batch.publicCode,
        riderId: candidate.id,
        eligible: false,
        reason: 'rotated_just_expired',
      });
      continue;
    }

    if (profile.zoneId !== batch.zoneId) {
      logDispatch('offer:candidate', {
        batchCode: batch.publicCode,
        riderId: candidate.id,
        riderZoneId: profile.zoneId,
        batchZoneId: batch.zoneId,
        eligible: false,
        reason: 'zone_mismatch',
      });
      continue;
    }

    if (!profile.online) {
      logDispatch('offer:candidate', {
        batchCode: batch.publicCode,
        riderId: candidate.id,
        eligible: false,
        reason: 'offline',
      });
      continue;
    }

    const docsOk = areRiderDocsVerified(profile);
    if (!profile.approved || (!docsOk && !testMode)) {
      logDispatch('offer:candidate', {
        batchCode: batch.publicCode,
        riderId: candidate.id,
        approved: profile.approved,
        docsVerified: docsOk,
        eligible: false,
        reason: !profile.approved ? 'not_approved' : 'documents_not_verified',
      });
      continue;
    }

    const busyBatch = await prisma.batch.findFirst({
      where: {
        OR: [
          {
            riderId: candidate.id,
            status: {
              in: [
                BatchStatus.ACCEPTED,
                BatchStatus.PICKED_UP,
                BatchStatus.IN_PROGRESS,
              ],
            },
          },
          {
            offeredToRiderId: candidate.id,
            status: BatchStatus.OFFERED,
            offerExpiresAt: { gt: new Date() },
          },
        ],
      },
      select: { id: true, publicCode: true },
    });
    if (busyBatch) {
      logDispatch('offer:candidate', {
        batchCode: batch.publicCode,
        riderId: candidate.id,
        busyBatch: busyBatch.publicCode,
        eligible: false,
        reason: 'already_has_active_or_offered_batch',
      });
      continue;
    }

    const limit = await computeRiderLimit(candidate.id);
    if (limit.availableLimitPaisa >= batch.totalValuePaisa) {
      logDispatch('offer:candidate', {
        batchCode: batch.publicCode,
        riderId: candidate.id,
        availableLimitPaisa: limit.availableLimitPaisa,
        batchValuePaisa: batch.totalValuePaisa,
        docsVerified: docsOk,
        eligible: true,
        reason: 'selected',
      });
      selectedRiderId = candidate.id;
      break;
    } else {
      logDispatch('offer:candidate', {
        batchCode: batch.publicCode,
        riderId: candidate.id,
        availableLimitPaisa: limit.availableLimitPaisa,
        batchValuePaisa: batch.totalValuePaisa,
        eligible: false,
        reason: 'insufficient_deposit_limit',
      });
      if (!bypassFallbackId) bypassFallbackId = candidate.id;
    }
  }

  if (!selectedRiderId && bypassFallbackId && testMode && options.allowTestBypass) {
    console.warn(
      `[TEST_MODE] Bypassing deposit-limit filter when offering batch ${batch.publicCode} to rider ${bypassFallbackId}`,
    );
    selectedRiderId = bypassFallbackId;
  }

  if (!selectedRiderId) {
    logDispatch('offer:none_eligible', {
      batchId: batch.id,
      publicCode: batch.publicCode,
      zoneId: batch.zoneId,
      zoneName: batch.zone.name,
      totalValuePaisa: batch.totalValuePaisa,
      candidatesChecked: allRiders.length,
    });
    if (batch.status !== BatchStatus.FORMING) {
      return prisma.batch.update({
        where: { id: batch.id },
        data: {
          status: BatchStatus.FORMING,
          offeredToRiderId: null,
          offerExpiresAt: null,
        },
        include: batchInclude,
      });
    }
    return batch;
  }

  const now = new Date();
  const offerExpiresAt = new Date(now.getTime() + offerTimeoutSeconds * 1000);

  const updated = await prisma.batch.update({
    where: { id: batch.id },
    data: {
      status: BatchStatus.OFFERED,
      offeredToRiderId: selectedRiderId,
      offeredAt: now,
      offerExpiresAt,
    },
    include: batchInclude,
  });

  await notifyUser(
    selectedRiderId,
    `New batch offer ${updated.publicCode}`,
    `${updated.stops.length} stops in ${updated.zone.name} · Earn PKR ${Math.round(updated.riderEarningPaisa / 100).toLocaleString('en-US')}`,
    'BATCH_OFFER',
    updated.id,
  );

  emitBatchOffer(selectedRiderId, {
    batchId: updated.id,
    publicCode: updated.publicCode,
    zoneId: updated.zoneId,
    zoneName: updated.zone.name,
    stopsCount: updated.stops.length,
    totalValuePaisa: updated.totalValuePaisa,
    totalDistanceKm: updated.totalDistanceKm,
    riderEarningPaisa: updated.riderEarningPaisa,
    offerExpiresAt: offerExpiresAt.toISOString(),
  });
  emitBatchUpdated(updated.sellerId, selectedRiderId, {
    batchId: updated.id,
    publicCode: updated.publicCode,
    status: updated.status,
  });

  return updated;
}

export async function offerWaitingBatchesForRider(riderId: string) {
  const rider = await prisma.user.findUnique({
    where: { id: riderId },
    include: { riderProfile: true },
  });
  if (!rider || !rider.riderProfile || !rider.riderProfile.zoneId) {
    return null;
  }
  const testMode = isTestMode();
  const docsOk = areRiderDocsVerified(rider.riderProfile);
  if (
    !rider.riderProfile.online ||
    !rider.riderProfile.approved ||
    (!docsOk && !testMode)
  ) {
    logDispatch('offer:rider_not_ready', {
      riderId,
      online: rider.riderProfile.online,
      approved: rider.riderProfile.approved,
      docsVerified: docsOk,
    });
    return null;
  }

  // Find waiting FORMING batches in the rider's zone that this rider hasn't declined
  const waitingBatches = await prisma.batch.findMany({
    where: {
      status: BatchStatus.FORMING,
      zoneId: rider.riderProfile.zoneId,
      NOT: { declinedRiderIds: { has: riderId } },
    },
    orderBy: { createdAt: 'asc' },
    take: 10,
  });

  for (const waiting of waitingBatches) {
    const offered = await offerBatchToNextRider(waiting.id);
    if (offered && offered.offeredToRiderId === riderId) {
      return offered;
    }
  }
  return null;
}

/**
 * Atomically accepts a batch for a rider inside a DB transaction using a
 * SELECT ... FOR UPDATE row lock on DepositAccount + Batch so concurrent
 * accepts can never over-allocate the rider's available deposit limit.
 */
export async function acceptBatchAtomic(
  batchId: string,
  riderId: string,
  options: { bypassDepositLimit?: boolean } = {},
) {
  const rider = await prisma.user.findUnique({
    where: { id: riderId },
    include: { riderProfile: true },
  });
  if (!rider || rider.role !== UserRole.RIDER || !rider.riderProfile) {
    throw new AppError(404, 'Rider profile not found', 'RIDER_NOT_FOUND');
  }

  const testMode = isTestMode();
  if (!rider.riderProfile.approved) {
    if (testMode) {
      console.warn(
        `[TEST_MODE] Bypassing rider approval gate on acceptBatch for rider ${riderId}`,
      );
    } else {
      throw new AppError(
        403,
        'Your rider account is waiting for admin approval before accepting batches.',
        'RIDER_NOT_APPROVED',
      );
    }
  }
  if (!areRiderDocsVerified(rider.riderProfile)) {
    if (testMode) {
      console.warn(
        `[TEST_MODE] Bypassing rider document verification gate on acceptBatch for rider ${riderId}`,
      );
    } else {
      throw new AppError(
        403,
        'Your CNIC and driving licence must be verified by admin before accepting batches.',
        'DOCUMENTS_NOT_VERIFIED',
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const limit = await lockRiderDepositAccount(riderId, tx);
    await tx.$queryRaw`SELECT id FROM "Batch" WHERE id = ${batchId} FOR UPDATE`;

    const batch = await tx.batch.findUnique({
      where: { id: batchId },
      include: batchInclude,
    });
    if (!batch) {
      throw new AppError(404, 'Batch not found', 'BATCH_NOT_FOUND');
    }
    if (batch.status !== BatchStatus.OFFERED && batch.status !== BatchStatus.FORMING) {
      throw new AppError(409, 'Batch is no longer available to accept', 'BATCH_NOT_AVAILABLE');
    }
    if (
      batch.status === BatchStatus.OFFERED &&
      batch.offeredToRiderId &&
      batch.offeredToRiderId !== riderId
    ) {
      throw new AppError(403, 'This batch is currently offered to another rider', 'NOT_OFFERED_TO_RIDER');
    }
    if (batch.offerExpiresAt && batch.offerExpiresAt.getTime() < Date.now()) {
      throw new AppError(410, 'Batch offer has expired', 'OFFER_EXPIRED');
    }

    if (limit.availableLimitPaisa < batch.totalValuePaisa) {
      if (testMode && options.bypassDepositLimit) {
        console.warn(
          `[TEST_MODE] Bypassing deposit limit on accept for rider ${riderId}: available=${limit.availableLimitPaisa}, batchValue=${batch.totalValuePaisa}`,
        );
      } else {
        throw new AppError(
          409,
          `Available deposit limit (PKR ${Math.round(limit.availableLimitPaisa / 100).toLocaleString('en-US')}) is below batch parcel value (PKR ${Math.round(batch.totalValuePaisa / 100).toLocaleString('en-US')}). Top up deposit or settle collected COD cash first.`,
          'INSUFFICIENT_DEPOSIT_LIMIT',
          {
            availableLimitPaisa: limit.availableLimitPaisa,
            batchValuePaisa: batch.totalValuePaisa,
          },
        );
      }
    }

    const accepted = await tx.batch.update({
      where: { id: batchId },
      data: {
        status: BatchStatus.ACCEPTED,
        riderId,
        offeredToRiderId: null,
        offerExpiresAt: null,
        acceptedAt: new Date(),
      },
      include: batchInclude,
    });

    await notifyUser(
      accepted.sellerId,
      `Rider ${rider.name} accepted ${accepted.publicCode}`,
      `Rider is heading to pickup ${accepted.stops.length} parcels in ${accepted.zone.name}.`,
      'BATCH',
      accepted.id,
      tx,
    );

    return accepted;
  });

  emitBatchUpdated(updated.sellerId, riderId, {
    batchId: updated.id,
    publicCode: updated.publicCode,
    status: updated.status,
    riderId,
  });

  return updated;
}

export async function declineBatchOffer(batchId: string, riderId: string) {
  const batch = await prisma.batch.findUnique({ where: { id: batchId } });
  if (!batch) {
    throw new AppError(404, 'Batch not found', 'BATCH_NOT_FOUND');
  }
  if (batch.status !== BatchStatus.OFFERED || batch.offeredToRiderId !== riderId) {
    throw new AppError(409, 'Batch is not currently offered to you', 'NOT_OFFERED');
  }

  const declinedRiderIds = Array.from(new Set([...batch.declinedRiderIds, riderId]));
  await prisma.batch.update({
    where: { id: batchId },
    data: {
      status: BatchStatus.FORMING,
      offeredToRiderId: null,
      offerExpiresAt: null,
      declinedRiderIds,
    },
  });

  emitBatchUpdated(batch.sellerId, riderId, {
    batchId: batch.id,
    status: BatchStatus.FORMING,
  });

  return offerBatchToNextRider(batchId);
}
