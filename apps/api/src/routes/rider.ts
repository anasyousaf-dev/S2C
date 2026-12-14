import crypto from 'node:crypto';
import { Router } from 'express';
import {
  BatchStatus,
  DisputeStatus,
  DocumentStatus,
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
import { config, isTestMode } from '../config';
import { prisma, getSettingNumber } from '../lib/prisma';
import { AppError, asyncHandler } from '../lib/errors';
import { requireAuth, requireRole } from '../lib/auth';
import { haversineMeters } from '../lib/geo';
import { imageUpload, saveUploadedImage } from '../lib/uploads';
import {
  computeRiderLimit,
  getRiderEarningsSummary,
  lockRiderDepositAccount,
  notifyUser,
  postLedgerEntry,
} from '../lib/ledger';
import {
  emitAccountUpdated,
  emitBatchUpdated,
  emitOrderUpdated,
  emitRiderLocation,
  emitStopUpdated,
} from '../lib/socket';
import {
  acceptBatchAtomic,
  areRiderDocsVerified,
  batchInclude,
  declineBatchOffer,
  offerWaitingBatchesForRider,
  rotateExpiredOffers,
} from '../services/batchService';

export const riderRouter = Router();

const docsUpload = imageUpload.fields([
  { name: 'cnicFront', maxCount: 1 },
  { name: 'cnicBack', maxCount: 1 },
  { name: 'licencePhoto', maxCount: 1 },
  { name: 'vehiclePhoto', maxCount: 1 },
]);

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
    const existing = await prisma.riderProfile.findUnique({
      where: { userId: req.user!.id },
    });
    if (!existing) {
      throw new AppError(404, 'Rider profile not found', 'RIDER_NOT_FOUND');
    }

    if (body.online) {
      const testMode = isTestMode();
      if (!existing.approved) {
        if (testMode) {
          console.warn(
            `[TEST_MODE] Bypassing RIDER_NOT_APPROVED gate on availability for rider ${req.user!.id}`,
          );
        } else {
          throw new AppError(
            403,
            existing.rejectionReason
              ? `Account rejected: ${existing.rejectionReason}`
              : 'Your rider account is pending admin approval. You can go online after approval.',
            'RIDER_NOT_APPROVED',
          );
        }
      }
      if (!areRiderDocsVerified(existing)) {
        if (testMode) {
          console.warn(
            `[TEST_MODE] Bypassing DOCUMENTS_NOT_VERIFIED gate on availability for rider ${req.user!.id}`,
          );
        } else {
          throw new AppError(
            403,
            'Your CNIC and driving licence must be verified by admin before going online.',
            'DOCUMENTS_NOT_VERIFIED',
          );
        }
      }
    }

    let resolvedZoneId: string | undefined;
    if (body.zoneId) {
      const zone = await prisma.zone.findFirst({
        where: {
          active: true,
          OR: [{ id: body.zoneId }, { slug: body.zoneId }],
        },
      });
      if (!zone) {
        throw new AppError(400, 'Invalid Lahore zone selected', 'INVALID_ZONE');
      }
      resolvedZoneId = zone.id;
    }

    const profile = await prisma.riderProfile.update({
      where: { userId: req.user!.id },
      data: {
        online: body.online,
        ...(resolvedZoneId ? { zoneId: resolvedZoneId } : {}),
        ...(body.lat !== undefined ? { currentLat: body.lat } : {}),
        ...(body.lng !== undefined ? { currentLng: body.lng } : {}),
        ...(body.lat !== undefined ? { lastLocationAt: new Date() } : {}),
      },
      include: { zone: true },
    });

    emitAccountUpdated(req.user!.id, { online: profile.online });

    let offeredBatch = null;
    if (body.online) {
      offeredBatch = await offerWaitingBatchesForRider(req.user!.id);
    }

    res.json({
      riderProfile: profile,
      offeredBatch,
    });
  }),
);

/**
 * Allows a rider to upload or re-upload KYC documents (CNIC front/back, licence, vehicle).
 * Resets REJECTED statuses back to PENDING so admin can re-review.
 */
riderRouter.post(
  '/documents',
  docsUpload,
  asyncHandler(async (req, res) => {
    const existing = await prisma.riderProfile.findUnique({
      where: { userId: req.user!.id },
    });
    if (!existing) {
      throw new AppError(404, 'Rider profile not found', 'RIDER_NOT_FOUND');
    }

    const files = (req.files || {}) as Record<string, Express.Multer.File[]>;
    const cnicFrontPath = await saveUploadedImage(
      'documents',
      `cnic-front-${req.user!.phone}`,
      files.cnicFront?.[0],
      typeof req.body?.cnicFrontBase64 === 'string'
        ? req.body.cnicFrontBase64
        : undefined,
    );
    const cnicBackPath = await saveUploadedImage(
      'documents',
      `cnic-back-${req.user!.phone}`,
      files.cnicBack?.[0],
      typeof req.body?.cnicBackBase64 === 'string'
        ? req.body.cnicBackBase64
        : undefined,
    );
    const licencePhotoPath = await saveUploadedImage(
      'documents',
      `licence-${req.user!.phone}`,
      files.licencePhoto?.[0],
      typeof req.body?.licencePhotoBase64 === 'string'
        ? req.body.licencePhotoBase64
        : undefined,
    );
    const vehiclePhotoPath = await saveUploadedImage(
      'documents',
      `vehicle-${req.user!.phone}`,
      files.vehiclePhoto?.[0],
      typeof req.body?.vehiclePhotoBase64 === 'string'
        ? req.body.vehiclePhotoBase64
        : undefined,
    );

    const rawCnic =
      typeof req.body?.cnic === 'string'
        ? req.body.cnic.replace(/\D/g, '')
        : undefined;
    if (rawCnic && !/^\d{13}$/.test(rawCnic)) {
      throw new AppError(400, 'CNIC must be 13 digits', 'CNIC_INVALID');
    }

    const licenceNum =
      typeof req.body?.licenceNumber === 'string'
        ? req.body.licenceNumber.trim()
        : undefined;
    const plateNum =
      typeof req.body?.vehicleNumber === 'string'
        ? req.body.vehicleNumber.trim()
        : undefined;
    if (plateNum && !/^[A-Za-z]{2,4}[-\s]?\d{1,5}$/.test(plateNum)) {
      throw new AppError(400, 'Enter a valid vehicle plate (e.g. LED-4821)', 'VEHICLE_PLATE_INVALID');
    }

    const cnicUpdated = Boolean(cnicFrontPath || cnicBackPath || rawCnic);
    const licenceUpdated = Boolean(licencePhotoPath || licenceNum);
    const vehicleUpdated = Boolean(vehiclePhotoPath || plateNum);

    const updated = await prisma.riderProfile.update({
      where: { userId: req.user!.id },
      data: {
        ...(rawCnic ? { cnic: rawCnic } : {}),
        ...(cnicFrontPath ? { cnicFrontPath } : {}),
        ...(cnicBackPath ? { cnicBackPath } : {}),
        ...(licenceNum ? { licenceNumber: licenceNum, licenceInfo: licenceNum } : {}),
        ...(licencePhotoPath ? { licencePhotoPath } : {}),
        ...(plateNum ? { vehicleNumber: plateNum } : {}),
        ...(vehiclePhotoPath ? { vehiclePhotoPath } : {}),
        ...(cnicUpdated && existing.cnicStatus === DocumentStatus.REJECTED
          ? { cnicStatus: DocumentStatus.PENDING, cnicRejectionReason: null }
          : {}),
        ...(licenceUpdated && existing.licenceStatus === DocumentStatus.REJECTED
          ? { licenceStatus: DocumentStatus.PENDING, licenceRejectionReason: null }
          : {}),
        ...(vehicleUpdated && existing.vehicleStatus === DocumentStatus.REJECTED
          ? { vehicleStatus: DocumentStatus.PENDING, vehicleRejectionReason: null }
          : {}),
        ...(cnicUpdated || licenceUpdated || vehicleUpdated
          ? { rejectionReason: null }
          : {}),
      },
      include: { zone: true },
    });

    await notifyUser(
      req.user!.id,
      'Documents submitted for review',
      'S2C operations will verify your updated documents shortly.',
      'RIDER_DOCUMENTS',
      req.user!.id,
    );
    emitAccountUpdated(req.user!.id, { documentsUpdated: true });

    res.json({
      riderProfile: {
        ...updated,
        hasCnicFront: Boolean(updated.cnicFrontPath),
        hasCnicBack: Boolean(updated.cnicBackPath),
        hasLicencePhoto: Boolean(updated.licencePhotoPath),
        hasVehiclePhoto: Boolean(updated.vehiclePhotoPath),
        cnicFrontPath: undefined,
        cnicBackPath: undefined,
        licencePhotoPath: undefined,
        vehiclePhotoPath: undefined,
      },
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
      riderProfile: profile
        ? {
            ...profile,
            hasCnicFront: Boolean(profile.cnicFrontPath),
            hasCnicBack: Boolean(profile.cnicBackPath),
            hasLicencePhoto: Boolean(profile.licencePhotoPath),
            hasVehiclePhoto: Boolean(profile.vehiclePhotoPath),
            cnicFrontPath: undefined,
            cnicBackPath: undefined,
            licencePhotoPath: undefined,
            vehiclePhotoPath: undefined,
          }
        : null,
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
      publicCode: updated.publicCode,
      status: updated.status,
    });
    emitOrderUpdated(updated.sellerId, {
      batchId: updated.id,
      status: OrderStatus.OUT_FOR_DELIVERY,
    });
    res.json({ batch: updated });
  }),
);

riderRouter.post(
  '/stops/:id/delivered',
  imageUpload.single('photo'),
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

    const proofPhotoPath = await saveUploadedImage(
      'proofs',
      `delivered-${stop.id}`,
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
    emitOrderUpdated(stop.batch.sellerId, {
      orderId: stop.orderId,
      status: OrderStatus.DELIVERED,
    });

    const depositLimit = await computeRiderLimit(req.user!.id);
    res.json({
      stop: updatedStop,
      proofPhotoUrl: proofPhotoPath
        ? `${config.publicApiUrl}/files/proof/${stop.id}`
        : null,
      depositLimit,
    });
  }),
);

riderRouter.post(
  '/stops/:id/failed',
  imageUpload.single('photo'),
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
    const proofPhotoPath = await saveUploadedImage(
      'proofs',
      `failed-${stop.id}`,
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
    emitOrderUpdated(stop.batch.sellerId, {
      orderId: stop.orderId,
      status: OrderStatus.FAILED_ATTEMPT,
    });

    res.json({
      stop: updatedStop,
      proofVerified,
      proofPhotoUrl: proofPhotoPath
        ? `${config.publicApiUrl}/files/proof/${stop.id}`
        : null,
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
      publicCode: completed.publicCode,
      status: completed.status,
    });
    emitOrderUpdated(completed.sellerId, {
      batchId: completed.id,
      status: BatchStatus.COMPLETED,
    });

    // Check if another waiting batch in this rider's zone can now be offered
    await offerWaitingBatchesForRider(req.user!.id).catch(() => undefined);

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
