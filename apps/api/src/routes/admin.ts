import { Router } from 'express';
import {
  BatchStatus,
  DisputeStatus,
  DocumentStatus,
  LedgerAccountType,
  LedgerEntryType,
  OrderStatus,
  PaymentType,
  PayoutKind,
  PayoutStatus,
  StopStatus,
  UserRole,
} from '@prisma/client';
import { z } from 'zod';
import { config } from '../config';
import { prisma, getSettingNumber, getSettingsMap } from '../lib/prisma';
import { AppError, asyncHandler } from '../lib/errors';
import { requireAuth, requireRole } from '../lib/auth';
import { emitAccountUpdated } from '../lib/socket';
import {
  computeRiderLimit,
  getSellerCodBalance,
  notifyUser,
  postLedgerEntry,
} from '../lib/ledger';
import {
  batchInclude,
  formBatchForSeller,
  offerWaitingBatchesForRider,
} from '../services/batchService';
import { generateWeeklyInvoices } from '../services/invoiceService';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole(UserRole.ADMIN));

adminRouter.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [
      activeBatchesCount,
      deliveriesTodayCount,
      codTodayAgg,
      totalResolvedOrders,
      returnedOrdersCount,
      pendingRidersCount,
      pendingSellersCount,
      zones,
      liveBatches,
    ] = await Promise.all([
      prisma.batch.count({
        where: {
          status: {
            in: [
              BatchStatus.FORMING,
              BatchStatus.OFFERED,
              BatchStatus.ACCEPTED,
              BatchStatus.PICKED_UP,
              BatchStatus.IN_PROGRESS,
            ],
          },
        },
      }),
      prisma.order.count({
        where: {
          status: OrderStatus.DELIVERED,
          deliveredAt: { gte: startOfDay },
        },
      }),
      prisma.order.aggregate({
        where: {
          status: OrderStatus.DELIVERED,
          paymentType: PaymentType.COD,
          deliveredAt: { gte: startOfDay },
        },
        _sum: { amountPaisa: true },
      }),
      prisma.order.count({
        where: {
          status: {
            in: [
              OrderStatus.DELIVERED,
              OrderStatus.FAILED_ATTEMPT,
              OrderStatus.RETURNED,
            ],
          },
        },
      }),
      prisma.order.count({
        where: {
          status: { in: [OrderStatus.FAILED_ATTEMPT, OrderStatus.RETURNED] },
        },
      }),
      prisma.riderProfile.count({ where: { approved: false } }),
      prisma.sellerProfile.count({ where: { approved: false } }),
      prisma.zone.findMany({
        where: { active: true },
        include: {
          _count: {
            select: {
              batches: {
                where: {
                  status: {
                    in: [
                      BatchStatus.FORMING,
                      BatchStatus.OFFERED,
                      BatchStatus.ACCEPTED,
                      BatchStatus.PICKED_UP,
                      BatchStatus.IN_PROGRESS,
                    ],
                  },
                },
              },
              riders: { where: { online: true, approved: true } },
            },
          },
        },
        orderBy: { name: 'asc' },
      }),
      prisma.batch.findMany({
        orderBy: { createdAt: 'desc' },
        take: 12,
        include: batchInclude,
      }),
    ]);

    const returnsPercent =
      totalResolvedOrders > 0
        ? Math.round((returnedOrdersCount / totalResolvedOrders) * 1000) / 10
        : 0;

    res.json({
      stats: {
        activeBatches: activeBatchesCount,
        deliveriesToday: deliveriesTodayCount,
        codCollectedTodayPaisa: codTodayAgg._sum.amountPaisa || 0,
        returnsPercent,
        pendingApprovals: pendingRidersCount + pendingSellersCount,
      },
      zones: zones.map((z) => ({
        id: z.id,
        name: z.name,
        slug: z.slug,
        centerLat: z.centerLat,
        centerLng: z.centerLng,
        activeBatches: z._count.batches,
        onlineRiders: z._count.riders,
      })),
      liveBatches: liveBatches.map((b) => ({
        id: b.id,
        publicCode: b.publicCode,
        status: b.status,
        zoneId: b.zoneId,
        zoneName: b.zone.name,
        companyName: b.seller.sellerProfile?.businessName || b.seller.name,
        riderName: b.rider?.name || b.offeredRider?.name || null,
        stopsCount: b.stops.length,
        deliveredStops: b.stops.filter((s) => s.status === StopStatus.DELIVERED).length,
        totalValuePaisa: b.totalValuePaisa,
        totalDistanceKm: b.totalDistanceKm,
        riderEarningPaisa: b.riderEarningPaisa,
        createdAt: b.createdAt,
      })),
    });
  }),
);

adminRouter.get(
  '/batches',
  asyncHandler(async (req, res) => {
    const zoneId = typeof req.query.zoneId === 'string' ? req.query.zoneId : undefined;
    const statusRaw = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : undefined;

    const batches = await prisma.batch.findMany({
      where: {
        ...(zoneId ? { zoneId } : {}),
        ...(statusRaw && Object.values(BatchStatus).includes(statusRaw as BatchStatus)
          ? { status: statusRaw as BatchStatus }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: batchInclude,
    });
    res.json({ batches });
  }),
);

adminRouter.get(
  '/batches/:id',
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const batch = await prisma.batch.findUnique({
      where: { id },
      include: batchInclude,
    });
    if (!batch) {
      throw new AppError(404, 'Batch not found', 'BATCH_NOT_FOUND');
    }
    res.json({ batch });
  }),
);

adminRouter.post(
  '/batches/form',
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        sellerId: z.string().min(1),
        zoneId: z.string().optional(),
        force: z.boolean().default(true),
      })
      .parse(req.body);

    const batch = await formBatchForSeller(body.sellerId, {
      zoneId: body.zoneId,
      force: body.force,
    });
    res.status(201).json({ batch });
  }),
);

adminRouter.get(
  '/riders',
  asyncHandler(async (_req, res) => {
    const riders = await prisma.user.findMany({
      where: { role: UserRole.RIDER },
      include: {
        riderProfile: { include: { zone: true } },
        depositAccount: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const enriched = await Promise.all(
      riders.map(async (r) => {
        const limit = await computeRiderLimit(r.id);
        const p = r.riderProfile;
        return {
          id: r.id,
          name: r.name,
          phone: r.phone,
          status: r.status,
          createdAt: r.createdAt,
          profile: p
            ? {
                ...p,
                hasCnicFront: Boolean(p.cnicFrontPath),
                hasCnicBack: Boolean(p.cnicBackPath),
                hasLicencePhoto: Boolean(p.licencePhotoPath),
                hasVehiclePhoto: Boolean(p.vehiclePhotoPath),
                cnicFrontPath: undefined,
                cnicBackPath: undefined,
                licencePhotoPath: undefined,
                vehiclePhotoPath: undefined,
              }
            : null,
          documents: {
            cnicFrontUrl: p?.cnicFrontPath
              ? `${config.publicApiUrl}/files/rider-doc/${r.id}/cnic-front`
              : null,
            cnicBackUrl: p?.cnicBackPath
              ? `${config.publicApiUrl}/files/rider-doc/${r.id}/cnic-back`
              : null,
            licencePhotoUrl: p?.licencePhotoPath
              ? `${config.publicApiUrl}/files/rider-doc/${r.id}/licence`
              : null,
            vehiclePhotoUrl: p?.vehiclePhotoPath
              ? `${config.publicApiUrl}/files/rider-doc/${r.id}/vehicle`
              : null,
          },
          deposit: {
            balancePaisa: limit.depositBalancePaisa,
            limitPaisa: limit.limitPaisa,
            inUsePaisa: limit.inUsePaisa,
            freePaisa: Math.max(0, limit.availableLimitPaisa),
            cashToTransferPaisa: limit.cashToTransferPaisa,
          },
        };
      }),
    );

    res.json({ riders: enriched });
  }),
);

adminRouter.post(
  '/riders/:id/approve',
  asyncHandler(async (req, res) => {
    const riderId = String(req.params.id);
    const body = z
      .object({
        approved: z.boolean().default(true),
        verifyDocuments: z.boolean().default(false),
        rejectionReason: z.string().trim().max(300).optional(),
      })
      .parse(req.body || {});

    const profile = await prisma.riderProfile.update({
      where: { userId: riderId },
      data: {
        approved: body.approved,
        rejectionReason: body.approved ? null : body.rejectionReason || null,
        ...(!body.approved ? { online: false } : {}),
        ...(body.verifyDocuments
          ? {
              cnicStatus: DocumentStatus.VERIFIED,
              licenceStatus: DocumentStatus.VERIFIED,
              vehicleStatus: DocumentStatus.VERIFIED,
              cnicRejectionReason: null,
              licenceRejectionReason: null,
              vehicleRejectionReason: null,
            }
          : {}),
      },
      include: { zone: true },
    });

    await notifyUser(
      riderId,
      body.approved ? 'Rider account approved' : 'Rider approval rejected',
      body.approved
        ? 'Your documents are verified. Go online to receive zone batches.'
        : body.rejectionReason
          ? `Rejected: ${body.rejectionReason}. Update your documents to reapply.`
          : 'Contact S2C support to review your rider account status.',
      'RIDER_APPROVAL',
      riderId,
    );
    emitAccountUpdated(riderId, {
      approved: profile.approved,
      rejectionReason: profile.rejectionReason,
    });

    if (body.approved && profile.online) {
      await offerWaitingBatchesForRider(riderId);
    }

    res.json({ riderProfile: profile });
  }),
);

adminRouter.post(
  '/riders/:id/documents',
  asyncHandler(async (req, res) => {
    const riderId = String(req.params.id);
    const docStatus = z.enum(['PENDING', 'VERIFIED', 'REJECTED']);
    const body = z
      .object({
        cnicStatus: docStatus.optional(),
        licenceStatus: docStatus.optional(),
        vehicleStatus: docStatus.optional(),
        cnicRejectionReason: z.string().trim().max(240).nullable().optional(),
        licenceRejectionReason: z.string().trim().max(240).nullable().optional(),
        vehicleRejectionReason: z.string().trim().max(240).nullable().optional(),
      })
      .parse(req.body);

    const profile = await prisma.riderProfile.update({
      where: { userId: riderId },
      data: {
        ...(body.cnicStatus ? { cnicStatus: body.cnicStatus as DocumentStatus } : {}),
        ...(body.licenceStatus
          ? { licenceStatus: body.licenceStatus as DocumentStatus }
          : {}),
        ...(body.vehicleStatus
          ? { vehicleStatus: body.vehicleStatus as DocumentStatus }
          : {}),
        ...(body.cnicRejectionReason !== undefined
          ? { cnicRejectionReason: body.cnicRejectionReason }
          : body.cnicStatus === 'VERIFIED'
            ? { cnicRejectionReason: null }
            : {}),
        ...(body.licenceRejectionReason !== undefined
          ? { licenceRejectionReason: body.licenceRejectionReason }
          : body.licenceStatus === 'VERIFIED'
            ? { licenceRejectionReason: null }
            : {}),
        ...(body.vehicleRejectionReason !== undefined
          ? { vehicleRejectionReason: body.vehicleRejectionReason }
          : body.vehicleStatus === 'VERIFIED'
            ? { vehicleRejectionReason: null }
            : {}),
      },
      include: { zone: true },
    });

    const anyRejected =
      body.cnicStatus === 'REJECTED' ||
      body.licenceStatus === 'REJECTED' ||
      body.vehicleStatus === 'REJECTED';
    await notifyUser(
      riderId,
      anyRejected ? 'Document verification needs update' : 'Documents verified',
      anyRejected
        ? 'One or more documents were rejected. Open Profile > Verification documents to re-upload.'
        : 'Your verification documents have been updated by S2C operations.',
      'RIDER_DOCUMENTS',
      riderId,
    );
    emitAccountUpdated(riderId, { documentsReviewed: true });

    if (profile.approved && profile.online) {
      await offerWaitingBatchesForRider(riderId);
    }

    res.json({ riderProfile: profile });
  }),
);

adminRouter.patch(
  '/riders/:id/zone',
  asyncHandler(async (req, res) => {
    const riderId = String(req.params.id);
    const { zoneId } = z.object({ zoneId: z.string().min(1) }).parse(req.body);
    const zone = await prisma.zone.findFirst({
      where: { active: true, OR: [{ id: zoneId }, { slug: zoneId }] },
    });
    if (!zone) {
      throw new AppError(400, 'Selected Lahore zone not found', 'INVALID_ZONE');
    }

    const profile = await prisma.riderProfile.update({
      where: { userId: riderId },
      data: { zoneId: zone.id },
      include: { zone: true },
    });

    await notifyUser(
      riderId,
      `Assigned zone updated to ${zone.name}`,
      'Your new zone applies to upcoming batch offers.',
      'RIDER_ZONE',
      zone.id,
    );
    emitAccountUpdated(riderId, { zoneId: zone.id, zoneName: zone.name });

    if (profile.approved && profile.online) {
      await offerWaitingBatchesForRider(riderId);
    }

    res.json({ riderProfile: profile });
  }),
);

adminRouter.get(
  '/companies',
  asyncHandler(async (_req, res) => {
    const sellers = await prisma.user.findMany({
      where: { role: UserRole.SELLER },
      include: {
        sellerProfile: { include: { zone: true } },
        weeklyInvoices: { orderBy: { weekStart: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
    });

    const companies = await Promise.all(
      sellers.map(async (s) => {
        const [totalOrders, deliveredOrders, returnedOrders, pendingCodPaisa] =
          await Promise.all([
            prisma.order.count({ where: { sellerId: s.id } }),
            prisma.order.count({
              where: { sellerId: s.id, status: OrderStatus.DELIVERED },
            }),
            prisma.order.count({
              where: {
                sellerId: s.id,
                status: { in: [OrderStatus.FAILED_ATTEMPT, OrderStatus.RETURNED] },
              },
            }),
            getSellerCodBalance(s.id),
          ]);
        const resolved = deliveredOrders + returnedOrders;
        const returnsPercent =
          resolved > 0 ? Math.round((returnedOrders / resolved) * 1000) / 10 : 0;

        return {
          id: s.id,
          name: s.name,
          phone: s.phone,
          status: s.status,
          profile: s.sellerProfile,
          stats: {
            totalOrders,
            deliveredOrders,
            returnedOrders,
            returnsPercent,
            pendingCodPaisa,
          },
          latestInvoice: s.weeklyInvoices[0] || null,
        };
      }),
    );

    res.json({ companies });
  }),
);

adminRouter.post(
  '/sellers/:id/approve',
  asyncHandler(async (req, res) => {
    const sellerId = String(req.params.id);
    const { approved, rejectionReason } = z
      .object({
        approved: z.boolean().default(true),
        rejectionReason: z.string().trim().max(300).optional(),
      })
      .parse(req.body || {});

    const profile = await prisma.sellerProfile.update({
      where: { userId: sellerId },
      data: {
        approved,
        rejectionReason: approved ? null : rejectionReason || null,
      },
      include: { zone: true },
    });

    await notifyUser(
      sellerId,
      approved ? 'Seller store approved' : 'Seller store not approved',
      approved
        ? 'Your store is approved. Create orders and S2C will dispatch verified riders.'
        : rejectionReason
          ? `Rejected: ${rejectionReason}`
          : 'Contact S2C support regarding your seller account.',
      'SELLER_APPROVAL',
      sellerId,
    );
    emitAccountUpdated(sellerId, {
      approved: profile.approved,
      rejectionReason: profile.rejectionReason,
    });

    if (approved) {
      await formBatchForSeller(sellerId).catch(() => undefined);
    }

    res.json({ sellerProfile: profile });
  }),
);

adminRouter.get(
  '/payments',
  asyncHandler(async (_req, res) => {
    const [riderPayouts, sellerPayouts, weeklyInvoices, payments] =
      await Promise.all([
        prisma.payout.findMany({
          where: { kind: PayoutKind.RIDER_DAILY },
          include: { user: { select: { id: true, name: true, phone: true } } },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
        prisma.payout.findMany({
          where: { kind: PayoutKind.SELLER_COD },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                phone: true,
                sellerProfile: { select: { businessName: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
        prisma.weeklyInvoice.findMany({
          include: {
            seller: {
              select: {
                id: true,
                name: true,
                phone: true,
                sellerProfile: { select: { businessName: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
        prisma.payment.findMany({
          include: { user: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
      ]);

    res.json({ riderPayouts, sellerPayouts, weeklyInvoices, payments });
  }),
);

adminRouter.get(
  '/payouts',
  asyncHandler(async (_req, res) => {
    const payouts = await prisma.payout.findMany({
      include: {
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
            role: true,
            sellerProfile: { select: { businessName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ payouts });
  }),
);

adminRouter.post(
  '/payouts/:id/mark-paid',
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const result = await prisma.$transaction(async (tx) => {
      const payout = await tx.payout.findUnique({ where: { id } });
      if (!payout) {
        throw new AppError(404, 'Payout not found', 'PAYOUT_NOT_FOUND');
      }
      if (payout.status === PayoutStatus.PAID) {
        return { payout, alreadyPaid: true };
      }

      const updated = await tx.payout.update({
        where: { id: payout.id },
        data: { status: PayoutStatus.PAID, paidAt: new Date() },
      });

      const isRider = payout.kind === PayoutKind.RIDER_DAILY;
      await postLedgerEntry(
        {
          accountType: isRider
            ? LedgerAccountType.RIDER_EARNING
            : LedgerAccountType.SELLER_COD,
          userId: payout.userId,
          type: isRider
            ? LedgerEntryType.RIDER_PAYOUT_PAID
            : LedgerEntryType.SELLER_PAYOUT,
          amountPaisa: -payout.amountPaisa,
          referenceType: 'PAYOUT',
          referenceId: payout.id,
          idempotencyKey: `payout_paid:${payout.id}`,
          note: isRider ? 'Daily rider earning payout settled' : 'Seller COD payout settled',
        },
        tx,
      );

      await notifyUser(
        payout.userId,
        'Payout settled',
        `PKR ${Math.round(payout.amountPaisa / 100).toLocaleString('en-US')} has been transferred to your payout account.`,
        'PAYOUT',
        payout.id,
        tx,
      );

      return { payout: updated, alreadyPaid: false };
    });

    res.json(result);
  }),
);

adminRouter.post(
  '/invoices/generate',
  asyncHandler(async (req, res) => {
    const weekStart =
      typeof req.body?.weekStart === 'string' ? req.body.weekStart : undefined;
    const result = await generateWeeklyInvoices(weekStart);
    res.status(201).json(result);
  }),
);

adminRouter.get(
  '/disputes',
  asyncHandler(async (_req, res) => {
    const stops = await prisma.batchStop.findMany({
      where: {
        OR: [
          { status: StopStatus.FAILED },
          { status: StopStatus.RETURNED },
          { disputeStatus: { not: DisputeStatus.NONE } },
        ],
      },
      include: {
        order: {
          include: {
            zone: true,
            seller: {
              select: {
                id: true,
                name: true,
                sellerProfile: { select: { businessName: true } },
              },
            },
          },
        },
        batch: {
          include: {
            rider: { select: { id: true, name: true, phone: true } },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    });

    res.json({
      disputes: stops.map((s) => ({
        id: s.id,
        batchId: s.batchId,
        batchCode: s.batch.publicCode,
        orderId: s.orderId,
        orderCode: s.order.publicCode,
        customerName: s.order.customerName,
        address: s.order.address,
        zoneName: s.order.zone.name,
        companyName:
          s.order.seller.sellerProfile?.businessName || s.order.seller.name,
        riderName: s.batch.rider?.name || null,
        riderPhone: s.batch.rider?.phone || null,
        failedReason: s.failedReason,
        callLog: s.callLog,
        proofPhotoUrl: s.proofPhotoPath
          ? `${config.publicApiUrl}/files/proof/${s.id}`
          : null,
        proofVerified: s.proofVerified,
        disputeStatus: s.disputeStatus,
        disputeNote: s.disputeNote,
        completedAt: s.completedAt,
      })),
    });
  }),
);

adminRouter.post(
  '/disputes/:id/decision',
  asyncHandler(async (req, res) => {
    const stopId = String(req.params.id);
    const body = z
      .object({
        decision: z.enum(['APPROVE', 'REJECT']),
        note: z.string().trim().max(300).optional(),
      })
      .parse(req.body);

    const stop = await prisma.batchStop.findUnique({
      where: { id: stopId },
      include: { batch: true, order: true },
    });
    if (!stop) {
      throw new AppError(404, 'Dispute stop not found', 'DISPUTE_NOT_FOUND');
    }

    const returnChargePaisa = await getSettingNumber('returnChargePaisa', 10000);
    const approved = body.decision === 'APPROVE';

    const updated = await prisma.$transaction(async (tx) => {
      const s = await tx.batchStop.update({
        where: { id: stop.id },
        data: {
          disputeStatus: approved
            ? DisputeStatus.APPROVED
            : DisputeStatus.REJECTED,
          disputeNote: body.note || null,
          proofVerified: approved,
          status: StopStatus.RETURNED,
        },
      });

      // If batch was already completed and stop was previously unverified, credit return pay on approval
      if (
        approved &&
        !stop.proofVerified &&
        stop.batch.status === BatchStatus.COMPLETED &&
        stop.batch.riderId
      ) {
        await postLedgerEntry(
          {
            accountType: LedgerAccountType.RIDER_EARNING,
            userId: stop.batch.riderId,
            type: LedgerEntryType.RETURN_CHARGE,
            amountPaisa: returnChargePaisa,
            referenceType: 'DISPUTE',
            referenceId: stop.id,
            idempotencyKey: `dispute_return_pay:${stop.id}`,
            note: `Admin approved return proof for ${stop.order.publicCode}`,
          },
          tx,
        );
      }

      if (stop.batch.riderId) {
        await notifyUser(
          stop.batch.riderId,
          `Return dispute ${approved ? 'approved' : 'rejected'}`,
          `Order ${stop.order.publicCode}: ${body.note || (approved ? 'Return proof verified.' : 'Proof rejected — return charge not payable.')}`,
          'DISPUTE',
          stop.id,
          tx,
        );
      }

      return s;
    });

    res.json({ stop: updated });
  }),
);

adminRouter.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    const settings = await prisma.setting.findMany({ orderBy: { key: 'asc' } });
    const map = await getSettingsMap();
    res.json({ settings, map });
  }),
);

adminRouter.put(
  '/settings',
  asyncHandler(async (req, res) => {
    const body = z
      .record(z.string(), z.union([z.string(), z.number()]))
      .parse(req.body);

    await prisma.$transaction(
      Object.entries(body).map(([key, value]) =>
        prisma.setting.upsert({
          where: { key },
          update: { value: String(value) },
          create: { key, value: String(value) },
        }),
      ),
    );

    const map = await getSettingsMap();
    res.json({ map });
  }),
);
