import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import {
  BatchStatus,
  DisputeStatus,
  FailedReason,
  LedgerAccountType,
  LedgerEntryType,
  OrderStatus,
  PaymentType,
  PayoutKind,
  PayoutStatus,
  Prisma,
  StopStatus,
  UserRole,
} from '@prisma/client';
import { z } from 'zod';
import { isTestMode } from '../config';
import { prisma, getSettingNumber } from '../lib/prisma';
import { AppError, asyncHandler } from '../lib/errors';
import { requireAuth, requireRole } from '../lib/auth';
import { haversineMeters } from '../lib/geo';
import { storage } from '../lib/storage';
import {
  computeRiderLimit,
  getRiderEarningsSummary,
  lockRiderDepositAccount,
  notifyUser,
  postLedgerEntry,
} from '../lib/ledger';
import {
  emitBatchUpdated,
  emitRiderLocation,
  emitStopUpdated,
} from '../lib/socket';
import {
  acceptBatchAtomic,
  batchInclude,
  declineBatchOffer,
  offerWaitingBatchesForRider,
  rotateExpiredOffers,
} from '../services/batchService';

export const riderRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

async function saveProofPhoto(
  stopId: string,
  kind: 'delivered' | 'failed',
  file?: Express.Multer.File,
  photoBase64?: string,
): Promise<string | null> {
  if (file?.buffer && file.buffer.length > 0) {
    const ext = file.mimetype === 'image/png' ? 'png' : 'jpg';
    const rel = `proofs/${kind}-${stopId}-${Date.now()}.${ext}`;
    return storage.saveBuffer(rel, file.buffer);
  }
  if (photoBase64 && photoBase64.trim().length > 0) {
    const cleaned = photoBase64.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(cleaned, 'base64');
    if (buffer.length > 0) {
      const rel = `proofs/${kind}-${stopId}-${Date.now()}.jpg`;
      return storage.saveBuffer(rel, buffer);
    }
  }
  return null;
}

riderRouter.use(requireAuth, requireRole(UserRole.RIDER));

const availabilitySchema = z.object({
  online: z.boolean(),
  zoneId: z.string().trim().optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

riderRouter.patch(
  '/availability',
  asyncHandler(async (req, res) => {
    const body = availabilitySchema.parse(req.body);
    const profile = await prisma.riderProfile.update({
      where: { userId: req.user!.id },
      data: {
        online: body.online,
        ...(body.zoneId ? { zoneId: body.zoneId } : {}),
        ...(body.lat !== undefined ? { currentLat: body.lat } : {}),
        ...(body.lng !== undefined ? { currentLng: body.lng } : {}),
        ...(body.lat !== undefined ? { lastLocationAt: new Date() } : {}),
      },
      include: { zone: true },
    });

    let offeredBatch = null;
    if (body.online && profile.approved) {
      offeredBatch = await offerWaitingBatchesForRider(req.user!.id);
    }

    res.json({
      riderProfile: profile,
      offeredBatch,
    });
  }),
);

const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

riderRouter.post(
  '/location',
  asyncHandler(async (req, res) => {
    const body = locationSchema.parse(req.body);
    const now = new Date();
    await prisma.riderProfile.update({
      where: { userId: req.user!.id },
      data: { currentLat: body.lat, currentLng: body.lng, lastLocationAt: now },
    });
    emitRiderLocation(req.user!.id, {
      lat: body.lat,
      lng: body.lng,
      at: now.toISOString(),
    });
    res.json({ ok: true, at: now.toISOString() });
  }),
);

riderRouter.get(
  '/batches/current',
  asyncHandler(async (req, res) => {
    await rotateExpiredOffers();

    const [profile, activeBatch, offeredBatchDirect, recentCompleted, depositLimit, earnings] =
      await Promise.all([
        prisma.riderProfile.findUnique({
          where: { userId: req.user!.id },
          include: { zone: true },
        }),
        prisma.batch.findFirst({
          where: {
            riderId: req.user!.id,
            status: {
              in: [
                BatchStatus.ACCEPTED,
                BatchStatus.PICKED_UP,
                BatchStatus.IN_PROGRESS,
              ],
            },
          },
          orderBy: { acceptedAt: 'desc' },
          include: batchInclude,
        }),
        prisma.batch.findFirst({
          where: {
            offeredToRiderId: req.user!.id,
            status: BatchStatus.OFFERED,
          },
          orderBy: { offeredAt: 'desc' },
          include: batchInclude,
        }),
        prisma.batch.findMany({
          where: {
            riderId: req.user!.id,
            status: BatchStatus.COMPLETED,
          },
          orderBy: { completedAt: 'desc' },
          take: 5,
          include: batchInclude,
        }),
        computeRiderLimit(req.user!.id),
        getRiderEarningsSummary(req.user!.id),
      ]);

    let offeredBatch = offeredBatchDirect;
    if (!activeBatch && !offeredBatch && profile?.online && profile.approved) {
      const candidate = await offerWaitingBatchesForRider(req.user!.id);
      if (candidate && candidate.offeredToRiderId === req.user!.id) {
        offeredBatch = candidate;
      }
    }

    res.json({
      riderProfile: profile,
      activeBatch,
      offeredBatch,
      recentCompleted,
      depositLimit,
      earnings,
    });
  }),
);

riderRouter.post(
  '/batches/:id/accept',
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const bypassDepositLimit = Boolean(req.body?.bypassDepositLimit);
    const batch = await acceptBatchAtomic(id, req.user!.id, {
      bypassDepositLimit,
    });
    const depositLimit = await computeRiderLimit(req.user!.id);
    res.json({ batch, depositLimit });
  }),
);

riderRouter.post(
  '/batches/:id/decline',
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await declineBatchOffer(id, req.user!.id);
    res.json({ ok: true });
  }),
);

riderRouter.post(
  '/batches/:id/pickup',
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const batch = await prisma.batch.findUnique({
      where: { id },
      include: { stops: true },
    });
    if (!batch || batch.riderId !== req.user!.id) {
      throw new AppError(404, 'Batch not found for this rider', 'BATCH_NOT_FOUND');
    }
    if (batch.status !== BatchStatus.ACCEPTED) {
      throw new AppError(
        409,
        `Cannot mark pickup from batch status ${batch.status}`,
        'INVALID_BATCH_STATE',
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const orderIds = batch.stops.map((s) => s.orderId);
      await tx.order.updateMany({
        where: { id: { in: orderIds } },
        data: { status: OrderStatus.OUT_FOR_DELIVERY },
      });
      const b = await tx.batch.update({
        where: { id: batch.id },
        data: { status: BatchStatus.PICKED_UP, pickedUpAt: new Date() },
        include: batchInclude,
      });
      await notifyUser(
        b.sellerId,
        `Batch ${b.publicCode} picked up`,
        `${b.stops.length} parcels are now out for delivery in ${b.zone.name}.`,
        'BATCH',
        b.id,
        tx,
      );
      return b;
    });

    emitBatchUpdated(updated.sellerId, req.user!.id, {
      batchId: updated.id,
      status: updated.status,
    });
    res.json({ batch: updated });
  }),
);

riderRouter.post(
  '/stops/:id/delivered',
  upload.single('photo'),
  asyncHandler(async (req, res) => {
    const stopId = String(req.params.id);
    const deliveryCode =
      typeof req.body?.deliveryCode === 'string'
        ? req.body.deliveryCode.trim()
        : '';
    const photoBase64 =
      typeof req.body?.photoBase64 === 'string' ? req.body.photoBase64 : '';
    const lat = req.body?.lat !== undefined ? Number(req.body.lat) : undefined;
    const lng = req.body?.lng !== undefined ? Number(req.body.lng) : undefined;

    const stop = await prisma.batchStop.findUnique({
      where: { id: stopId },
      include: { batch: true, order: true },
    });
    if (!stop || stop.batch.riderId !== req.user!.id) {
      throw new AppError(404, 'Stop not found for this rider', 'STOP_NOT_FOUND');
    }
    if (
      !(
        [
          BatchStatus.PICKED_UP,
          BatchStatus.IN_PROGRESS,
          BatchStatus.ACCEPTED,
        ] as BatchStatus[]
      ).includes(stop.batch.status)
    ) {
      throw new AppError(409, 'Batch is not active for delivery', 'INVALID_BATCH_STATE');
    }
    if (stop.status !== StopStatus.PENDING) {
      throw new AppError(409, `Stop is already ${stop.status}`, 'STOP_ALREADY_RESOLVED');
    }

    const testMode = isTestMode();
    const geofenceRadius = await getSettingNumber('geofenceRadiusMeters', 250);

    // 1. Delivery code check
    if (deliveryCode) {
      if (deliveryCode !== stop.order.deliveryCode) {
        throw new AppError(400, 'Wrong 4-digit delivery code from customer', 'INVALID_DELIVERY_CODE');
      }
    } else if (!testMode) {
      throw new AppError(
        400,
        '4-digit customer delivery code is required to complete delivery',
        'DELIVERY_CODE_REQUIRED',
      );
    } else {
      console.warn(`[TEST_MODE] Delivery code bypassed for stop ${stop.id}`);
    }

    // 2. Photo proof check
    const proofPhotoPath = await saveProofPhoto(
      stop.id,
      'delivered',
      req.file,
      photoBase64,
    );
    if (!proofPhotoPath) {
      if (!testMode) {
        throw new AppError(
          400,
          'Doorstep photo proof is required to mark parcel delivered',
          'PHOTO_PROOF_REQUIRED',
        );
      }
      console.warn(`[TEST_MODE] Doorstep photo proof bypassed for stop ${stop.id}`);
    }

    // 3. Geofence check
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const distMeters = haversineMeters(
        { lat: lat!, lng: lng! },
        { lat: stop.order.lat, lng: stop.order.lng },
      );
      if (distMeters > geofenceRadius) {
        if (!testMode) {
          throw new AppError(
            400,
            `Rider location is ${distMeters}m away from delivery pin (max ${geofenceRadius}m)`,
            'OUTSIDE_GEOFENCE',
          );
        }
        console.warn(
          `[TEST_MODE] Geofence bypassed for stop ${stop.id} (${distMeters}m > ${geofenceRadius}m)`,
        );
      }
    } else if (!testMode) {
      throw new AppError(
        400,
        'Rider GPS location is required for delivery proof',
        'LOCATION_PROOF_REQUIRED',
      );
    }

    const codPayoutDays = await getSettingNumber('codPayoutDays', 2);
    const now = new Date();
    const scheduledFor = new Date(
      now.getTime() + codPayoutDays * 24 * 60 * 60 * 1000,
    );

    const updatedStop = await prisma.$transaction(async (tx) => {
      const s = await tx.batchStop.update({
        where: { id: stop.id },
        data: {
          status: StopStatus.DELIVERED,
          proofPhotoPath,
          proofVerified: true,
          riderLat: Number.isFinite(lat) ? lat! : null,
          riderLng: Number.isFinite(lng) ? lng! : null,
          completedAt: now,
        },
        include: { order: true },
      });

      await tx.order.update({
        where: { id: stop.orderId },
        data: { status: OrderStatus.DELIVERED, deliveredAt: now },
      });

      if (stop.batch.status !== BatchStatus.IN_PROGRESS) {
        await tx.batch.update({
          where: { id: stop.batchId },
          data: { status: BatchStatus.IN_PROGRESS },
        });
      }

      if (stop.order.paymentType === PaymentType.COD && stop.order.amountPaisa > 0) {
        // Rider owes full collected COD cash to S2C (golden cash rule)
        await postLedgerEntry(
          {
            accountType: LedgerAccountType.PLATFORM,
            userId: req.user!.id,
            type: LedgerEntryType.COD_COLLECTED,
            amountPaisa: stop.order.amountPaisa,
            referenceType: 'ORDER',
            referenceId: stop.order.id,
            idempotencyKey: `cod_collected:${stop.order.id}`,
            note: `COD collected for ${stop.order.publicCode}`,
          },
          tx,
        );

        // Seller COD receivable credited + payout scheduled in 2-3 days
        await postLedgerEntry(
          {
            accountType: LedgerAccountType.SELLER_COD,
            userId: stop.order.sellerId,
            type: LedgerEntryType.SELLER_COD_EARNED,
            amountPaisa: stop.order.amountPaisa,
            referenceType: 'ORDER',
            referenceId: stop.order.id,
            idempotencyKey: `seller_cod_earned:${stop.order.id}`,
            note: `COD earned on delivered order ${stop.order.publicCode}`,
          },
          tx,
        );

        await tx.payout.create({
          data: {
            userId: stop.order.sellerId,
            kind: PayoutKind.SELLER_COD,
            amountPaisa: stop.order.amountPaisa,
            status: PayoutStatus.SCHEDULED,
            referenceType: 'ORDER',
            referenceId: stop.order.id,
            scheduledFor,
          },
        });
      }

      await notifyUser(
        stop.order.sellerId,
        `Order ${stop.order.publicCode} delivered`,
        `Delivered to ${stop.order.customerName} with verified proof.`,
        'ORDER',
        stop.order.id,
        tx,
      );

      return s;
    });

    emitStopUpdated(stop.batch.sellerId, req.user!.id, {
      batchId: stop.batchId,
      stopId: stop.id,
      status: StopStatus.DELIVERED,
    });

    const depositLimit = await computeRiderLimit(req.user!.id);
    res.json({
      stop: updatedStop,
      proofPhotoUrl: proofPhotoPath ? storage.getPublicUrl(proofPhotoPath) : null,
      depositLimit,
    });
  }),
);

riderRouter.post(
  '/stops/:id/failed',
  upload.single('photo'),
  asyncHandler(async (req, res) => {
    const stopId = String(req.params.id);
    const reasonRaw = String(req.body?.reason || '').toUpperCase();
    const reason = z
      .enum(['NO_ANSWER', 'WRONG_ADDRESS', 'REFUSED', 'SHOP_CLOSED'])
      .parse(reasonRaw);

    let callLog: Array<{ at: string; channel?: string; note?: string }> = [];
    if (Array.isArray(req.body?.callLog)) {
      callLog = req.body.callLog;
    } else if (typeof req.body?.callLog === 'string' && req.body.callLog.trim()) {
      try {
        const parsed = JSON.parse(req.body.callLog);
        if (Array.isArray(parsed)) callLog = parsed;
      } catch {
        throw new AppError(400, 'callLog must be a JSON array', 'INVALID_CALL_LOG');
      }
    }

    const photoBase64 =
      typeof req.body?.photoBase64 === 'string' ? req.body.photoBase64 : '';
    const lat = req.body?.lat !== undefined ? Number(req.body.lat) : undefined;
    const lng = req.body?.lng !== undefined ? Number(req.body.lng) : undefined;

    const stop = await prisma.batchStop.findUnique({
      where: { id: stopId },
      include: { batch: true, order: true },
    });
    if (!stop || stop.batch.riderId !== req.user!.id) {
      throw new AppError(404, 'Stop not found for this rider', 'STOP_NOT_FOUND');
    }
    if (stop.status !== StopStatus.PENDING) {
      throw new AppError(409, `Stop is already ${stop.status}`, 'STOP_ALREADY_RESOLVED');
    }

    const testMode = isTestMode();
    const geofenceRadius = await getSettingNumber('geofenceRadiusMeters', 250);
    const proofPhotoPath = await saveProofPhoto(
      stop.id,
      'failed',
      req.file,
      photoBase64,
    );

    const hasPhoto = Boolean(proofPhotoPath);
    const hasCalls = callLog.length > 0;
    let withinGeofence = false;
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      withinGeofence =
        haversineMeters(
          { lat: lat!, lng: lng! },
          { lat: stop.order.lat, lng: stop.order.lng },
        ) <= geofenceRadius;
    }

    // Outside TEST_MODE: full proof bundle (photo + call log + geofence) required for verified return pay
    const fullProofComplete = hasPhoto && hasCalls && withinGeofence;
    const proofVerified = fullProofComplete || (testMode && (hasPhoto || hasCalls));
    if (!fullProofComplete && testMode) {
      console.warn(
        `[TEST_MODE] Partial failed-attempt proof accepted for stop ${stop.id} (hasPhoto=${hasPhoto}, hasCalls=${hasCalls}, withinGeofence=${withinGeofence})`,
      );
    }

    const now = new Date();
    const updatedStop = await prisma.$transaction(async (tx) => {
      const s = await tx.batchStop.update({
        where: { id: stop.id },
        data: {
          status: StopStatus.FAILED,
          failedReason: reason as FailedReason,
          proofPhotoPath,
          callLog: callLog as Prisma.InputJsonValue,
          riderLat: Number.isFinite(lat) ? lat! : null,
          riderLng: Number.isFinite(lng) ? lng! : null,
          proofVerified,
          disputeStatus: DisputeStatus.OPEN,
          completedAt: now,
        },
        include: { order: true },
      });

      await tx.order.update({
        where: { id: stop.orderId },
        data: { status: OrderStatus.FAILED_ATTEMPT },
      });

      if (stop.batch.status !== BatchStatus.IN_PROGRESS) {
        await tx.batch.update({
          where: { id: stop.batchId },
          data: { status: BatchStatus.IN_PROGRESS },
        });
      }

      await notifyUser(
        stop.order.sellerId,
        `Delivery attempt failed for ${stop.order.publicCode}`,
        `Reason: ${reason.replace('_', ' ')}. Proof submitted for review.`,
        'ORDER',
        stop.order.id,
        tx,
      );

      return s;
    });

    emitStopUpdated(stop.batch.sellerId, req.user!.id, {
      batchId: stop.batchId,
      stopId: stop.id,
      status: StopStatus.FAILED,
      proofVerified,
    });

    res.json({
      stop: updatedStop,
      proofVerified,
      proofPhotoUrl: proofPhotoPath ? storage.getPublicUrl(proofPhotoPath) : null,
      warning: !proofVerified
        ? 'Proof bundle incomplete (location, call log, house photo required). Return trip payment withheld pending admin review.'
        : null,
    });
  }),
);

riderRouter.post(
  '/batches/:id/complete',
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const batch = await prisma.batch.findUnique({
      where: { id },
      include: batchInclude,
    });
    if (!batch || batch.riderId !== req.user!.id) {
      throw new AppError(404, 'Batch not found for this rider', 'BATCH_NOT_FOUND');
    }
    if (batch.status === BatchStatus.COMPLETED) {
      res.json({ batch, alreadyCompleted: true });
      return;
    }

    const pendingStops = batch.stops.filter((s) => s.status === StopStatus.PENDING);
    if (pendingStops.length > 0) {
      throw new AppError(
        409,
        `Cannot complete batch while ${pendingStops.length} stop(s) are still pending`,
        'STOPS_PENDING',
      );
    }

    const perKmRatePaisa = await getSettingNumber('perKmRatePaisa', 2500);
    const deliveryBonusPaisa = await getSettingNumber('deliveryBonusPaisa', 3000);
    const returnChargePaisa = await getSettingNumber('returnChargePaisa', 10000);

    const deliveredCount = batch.stops.filter(
      (s) => s.status === StopStatus.DELIVERED,
    ).length;
    const verifiedReturnsCount = batch.stops.filter(
      (s) =>
        (s.status === StopStatus.FAILED || s.status === StopStatus.RETURNED) &&
        s.proofVerified,
    ).length;

    const distanceEarningPaisa = Math.round(batch.totalDistanceKm * perKmRatePaisa);
    const bonusEarningPaisa = deliveredCount * deliveryBonusPaisa;
    const returnEarningPaisa = verifiedReturnsCount * returnChargePaisa;
    const totalEarningPaisa =
      distanceEarningPaisa + bonusEarningPaisa + returnEarningPaisa;

    const now = new Date();
    const tonight = new Date(now);
    tonight.setHours(23, 59, 0, 0);

    const completed = await prisma.$transaction(async (tx) => {
      const b = await tx.batch.update({
        where: { id: batch.id },
        data: {
          status: BatchStatus.COMPLETED,
          riderEarningPaisa: totalEarningPaisa,
          completedAt: now,
        },
        include: batchInclude,
      });

      // Mark failed stops as RETURNED once batch completes
      const failedOrderIds = batch.stops
        .filter((s) => s.status === StopStatus.FAILED)
        .map((s) => s.orderId);
      if (failedOrderIds.length > 0) {
        await tx.order.updateMany({
          where: { id: { in: failedOrderIds } },
          data: { status: OrderStatus.RETURNED },
        });
      }

      if (totalEarningPaisa > 0) {
        await postLedgerEntry(
          {
            accountType: LedgerAccountType.RIDER_EARNING,
            userId: req.user!.id,
            type: LedgerEntryType.RIDER_EARNING_DAILY,
            amountPaisa: totalEarningPaisa,
            referenceType: 'BATCH',
            referenceId: batch.id,
            idempotencyKey: `rider_earning:${batch.id}`,
            note: `Batch ${batch.publicCode}: ${batch.totalDistanceKm}km + ${deliveredCount} delivered + ${verifiedReturnsCount} verified returns`,
          },
          tx,
        );

        await tx.payout.create({
          data: {
            userId: req.user!.id,
            kind: PayoutKind.RIDER_DAILY,
            amountPaisa: totalEarningPaisa,
            status: PayoutStatus.SCHEDULED,
            referenceType: 'BATCH',
            referenceId: batch.id,
            scheduledFor: tonight,
          },
        });
      }

      await notifyUser(
        req.user!.id,
        `Batch ${batch.publicCode} completed`,
        `Earned PKR ${Math.round(totalEarningPaisa / 100).toLocaleString('en-US')} (paid tonight).`,
        'BATCH',
        batch.id,
        tx,
      );

      await notifyUser(
        batch.sellerId,
        `Batch ${batch.publicCode} completed`,
        `${deliveredCount} delivered, ${batch.stops.length - deliveredCount} returned.`,
        'BATCH',
        batch.id,
        tx,
      );

      return b;
    });

    emitBatchUpdated(completed.sellerId, req.user!.id, {
      batchId: completed.id,
      status: completed.status,
    });

    const depositLimit = await computeRiderLimit(req.user!.id);
    res.json({
      batch: completed,
      earningBreakdown: {
        distanceKm: batch.totalDistanceKm,
        distancePaisa: distanceEarningPaisa,
        deliveredCount,
        deliveryBonusPaisa: bonusEarningPaisa,
        verifiedReturnsCount,
        returnTripPaisa: returnEarningPaisa,
        totalEarningPaisa,
      },
      depositLimit,
    });
  }),
);

riderRouter.get(
  '/wallet',
  asyncHandler(async (req, res) => {
    const [depositLimit, earnings, perKmRatePaisa, deliveryBonusPaisa, returnChargePaisa, ledger, payouts] =
      await Promise.all([
        computeRiderLimit(req.user!.id),
        getRiderEarningsSummary(req.user!.id),
        getSettingNumber('perKmRatePaisa', 2500),
        getSettingNumber('deliveryBonusPaisa', 3000),
        getSettingNumber('returnChargePaisa', 10000),
        prisma.ledgerEntry.findMany({
          where: { userId: req.user!.id },
          orderBy: { createdAt: 'desc' },
          take: 40,
        }),
        prisma.payout.findMany({
          where: { userId: req.user!.id, kind: PayoutKind.RIDER_DAILY },
          orderBy: { createdAt: 'desc' },
          take: 20,
        }),
      ]);

    const distancePaisa = Math.round(earnings.todayDistanceKm * perKmRatePaisa);
    const bonusPaisa = earnings.todayDeliveredStops * deliveryBonusPaisa;
    const returnPaisa = earnings.todayVerifiedReturns * returnChargePaisa;

    res.json({
      deposit: {
        balancePaisa: depositLimit.depositBalancePaisa,
        limitPaisa: depositLimit.limitPaisa,
        inUsePaisa: depositLimit.inUsePaisa,
        freePaisa: Math.max(0, depositLimit.availableLimitPaisa),
        inHandParcelsPaisa: depositLimit.inHandParcelsPaisa,
      },
      cashToTransferPaisa: depositLimit.cashToTransferPaisa,
      todayEarnings: {
        totalPaisa: earnings.todayTotalPaisa,
        pendingPayablePaisa: earnings.pendingPayablePaisa,
        distanceKm: earnings.todayDistanceKm,
        distancePaisa,
        deliveredStops: earnings.todayDeliveredStops,
        deliveryBonusPaisa: bonusPaisa,
        verifiedReturns: earnings.todayVerifiedReturns,
        returnTripPaisa: returnPaisa,
        payoutTiming: 'Paid tonight',
      },
      payouts,
      transactions: ledger,
    });
  }),
);

riderRouter.post(
  '/wallet/deduct-from-deposit',
  asyncHandler(async (req, res) => {
    const requestedAmount =
      req.body?.amountPaisa !== undefined ? Number(req.body.amountPaisa) : undefined;

    const result = await prisma.$transaction(async (tx) => {
      const limit = await lockRiderDepositAccount(req.user!.id, tx);
      const amount = requestedAmount ?? limit.cashToTransferPaisa;

      if (!Number.isInteger(amount) || amount <= 0) {
        throw new AppError(400, 'No cash-to-transfer balance due', 'NOTHING_TO_DEDUCT');
      }
      if (amount > limit.cashToTransferPaisa) {
        throw new AppError(
          400,
          'Deduction amount cannot exceed cash-to-transfer balance',
          'AMOUNT_EXCEEDS_COD_DUE',
        );
      }
      if (amount > limit.depositBalancePaisa) {
        throw new AppError(
          409,
          'Security deposit balance is lower than the amount requested',
          'INSUFFICIENT_DEPOSIT',
        );
      }

      const refId = `deduct-${crypto.randomUUID()}`;
      await postLedgerEntry(
        {
          accountType: LedgerAccountType.RIDER_DEPOSIT,
          userId: req.user!.id,
          type: LedgerEntryType.DEPOSIT_DEDUCTION,
          amountPaisa: -amount,
          referenceType: 'DEPOSIT_DEDUCTION',
          referenceId: refId,
          idempotencyKey: `${refId}:deposit`,
          note: 'COD settlement deducted from security deposit',
        },
        tx,
      );

      await postLedgerEntry(
        {
          accountType: LedgerAccountType.PLATFORM,
          userId: req.user!.id,
          type: LedgerEntryType.COD_TRANSFERRED,
          amountPaisa: -amount,
          referenceType: 'DEPOSIT_DEDUCTION',
          referenceId: refId,
          idempotencyKey: `${refId}:cod`,
          note: 'COD cash settled via deposit deduction (re-deposit to restore limit)',
        },
        tx,
      );

      await notifyUser(
        req.user!.id,
        'COD settled from deposit',
        `PKR ${Math.round(amount / 100).toLocaleString('en-US')} deducted from deposit. Top up deposit to restore full limit.`,
        'DEPOSIT_DEDUCTION',
        refId,
        tx,
      );

      const updatedLimit = await computeRiderLimit(req.user!.id, tx);
      return { deductedPaisa: amount, depositLimit: updatedLimit };
    });

    res.json(result);
  }),
);
