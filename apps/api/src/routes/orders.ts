import crypto from 'node:crypto';
import { Router } from 'express';
import {
  BatchStatus,
  OrderStatus,
  PaymentType,
  PayoutKind,
  UserRole,
} from '@prisma/client';
import { z } from 'zod';
import { config, isTestMode } from '../config';
import { prisma, getSettingNumber } from '../lib/prisma';
import { AppError, asyncHandler } from '../lib/errors';
import { isValidPakistanPhone, normalizePhone, requireAuth, requireRole } from '../lib/auth';
import { resolveZoneForPoint } from '../lib/geo';
import { generateParcelLabelPdf } from '../lib/pdf';
import { storage } from '../lib/storage';
import { getSellerCodBalance } from '../lib/ledger';
import { emitOrderUpdated } from '../lib/socket';
import { formBatchForSeller } from '../services/batchService';

export const ordersRouter = Router();

function generateOrderPublicCode(): string {
  const num = crypto.randomInt(10000, 99999);
  return `S2C-${num}`;
}

function generateDeliveryCode(): string {
  return String(crypto.randomInt(1000, 10000));
}

function generateTrackingToken(): string {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Formats an order strictly for seller consumption.
 * NEVER exposes rider earning/pay split fields to sellers.
 */
function serializeOrderForSeller(order: {
  id: string;
  publicCode: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  address: string;
  lat: number;
  lng: number;
  zoneId: string;
  amountPaisa: number;
  paymentType: PaymentType;
  status: OrderStatus;
  trackingToken: string;
  labelPdfPath: string | null;
  feePaisa: number;
  notes: string | null;
  createdAt: Date;
  deliveredAt: Date | null;
  zone?: { id: string; name: string } | null;
  stop?: {
    id: string;
    sequence: number;
    status: string;
    completedAt: Date | null;
    batch: {
      id: string;
      publicCode: string;
      status: BatchStatus;
      rider?: { id: string; name: string; phone: string } | null;
    };
  } | null;
}) {
  return {
    id: order.id,
    publicCode: order.publicCode,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerEmail: order.customerEmail,
    address: order.address,
    lat: order.lat,
    lng: order.lng,
    zoneId: order.zoneId,
    zoneName: order.zone?.name || null,
    amountPaisa: order.amountPaisa,
    paymentType: order.paymentType,
    status: order.status,
    combinedFeePaisa: order.feePaisa,
    feeLabel: 'Delivery & system fees',
    notes: order.notes,
    trackingToken: order.trackingToken,
    trackingUrl: `${config.trackingBaseUrl}/?token=${order.trackingToken}`,
    labelUrl: `${config.publicApiUrl}/orders/${order.id}/label`,
    hasLabelPdf: Boolean(order.labelPdfPath),
    createdAt: order.createdAt,
    deliveredAt: order.deliveredAt,
    batch: order.stop
      ? {
          id: order.stop.batch.id,
          publicCode: order.stop.batch.publicCode,
          status: order.stop.batch.status,
          stopSequence: order.stop.sequence,
          riderName: order.stop.batch.rider?.name || null,
          riderPhone: order.stop.batch.rider?.phone || null,
        }
      : null,
  };
}

const createOrderSchema = z.object({
  customerName: z.string().trim().min(2, 'Enter customer name').max(120),
  customerPhone: z
    .string()
    .trim()
    .refine(isValidPakistanPhone, 'Enter a valid Pakistani phone number'),
  customerEmail: z.string().trim().email().optional().or(z.literal('')),
  address: z.string().trim().min(4, 'Enter delivery address').max(280),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  zoneId: z.string().trim().optional(),
  amountPaisa: z.number().int().positive('Order amount must be greater than 0'),
  paymentType: z.enum(['COD', 'PREPAID']).default('COD'),
  notes: z.string().trim().max(300).optional(),
  autoBatch: z.boolean().default(true),
});

ordersRouter.post(
  '/',
  requireAuth,
  requireRole(UserRole.SELLER),
  asyncHandler(async (req, res) => {
    const body = createOrderSchema.parse(req.body);
    const seller = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { sellerProfile: { include: { zone: true } } },
    });
    if (!seller?.sellerProfile) {
      throw new AppError(404, 'Seller profile not found', 'SELLER_NOT_FOUND');
    }

    if (!seller.sellerProfile.approved) {
      if (isTestMode()) {
        console.warn(
          `[TEST_MODE] Bypassing SELLER_NOT_APPROVED gate on POST /orders for seller ${req.user!.id}`,
        );
      } else {
        throw new AppError(
          403,
          'Your company is waiting for approval. You can create orders after admin approval.',
          'SELLER_NOT_APPROVED',
        );
      }
    }

    const lat = body.lat ?? seller.sellerProfile.pickupLat;
    const lng = body.lng ?? seller.sellerProfile.pickupLng;
    const zone = await resolveZoneForPoint(
      { lat, lng },
      body.zoneId || seller.sellerProfile.zoneId,
    );

    const feePaisa = await getSettingNumber('feePerOrderPaisa', 22000);
    const publicCode = generateOrderPublicCode();
    const deliveryCode = generateDeliveryCode();
    const trackingToken = generateTrackingToken();
    const trackingUrl = `${config.trackingBaseUrl}/?token=${trackingToken}`;

    const { relativePath } = await generateParcelLabelPdf({
      publicCode,
      sellerName: seller.sellerProfile.businessName,
      customerName: body.customerName,
      customerPhone: normalizePhone(body.customerPhone),
      address: body.address,
      zoneName: zone.name,
      amountPaisa: body.amountPaisa,
      paymentType: body.paymentType as PaymentType,
      trackingUrl,
      createdAt: new Date(),
    });

    const created = await prisma.order.create({
      data: {
        publicCode,
        sellerId: req.user!.id,
        customerName: body.customerName,
        customerPhone: normalizePhone(body.customerPhone),
        customerEmail: body.customerEmail || null,
        address: body.address,
        lat,
        lng,
        zoneId: zone.id,
        amountPaisa: body.amountPaisa,
        paymentType: body.paymentType as PaymentType,
        status: OrderStatus.CREATED,
        deliveryCode,
        trackingToken,
        labelPdfPath: relativePath,
        feePaisa,
        notes: body.notes || null,
      },
      include: { zone: true },
    });

    emitOrderUpdated(req.user!.id, {
      orderId: created.id,
      publicCode: created.publicCode,
      status: created.status,
    });

    // Auto-form batch when >= minBatchOrders CREATED orders accumulate in zone
    let formedBatch: { id: string; publicCode: string; status: BatchStatus } | null = null;
    if (body.autoBatch && (seller.sellerProfile.approved || isTestMode())) {
      const batch = await formBatchForSeller(req.user!.id, { zoneId: zone.id });
      if (batch) {
        formedBatch = {
          id: batch.id,
          publicCode: batch.publicCode,
          status: batch.status,
        };
      }
    }

    const freshOrder = await prisma.order.findUniqueOrThrow({
      where: { id: created.id },
      include: {
        zone: true,
        stop: {
          include: {
            batch: {
              include: { rider: { select: { id: true, name: true, phone: true } } },
            },
          },
        },
      },
    });

    res.status(201).json({
      order: serializeOrderForSeller(freshOrder),
      formedBatch,
      ...(isTestMode() ? { devDeliveryCode: created.deliveryCode } : {}),
    });
  }),
);

ordersRouter.get(
  '/',
  requireAuth,
  requireRole(UserRole.SELLER),
  asyncHandler(async (req, res) => {
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));

    const where: Record<string, unknown> = { sellerId: req.user!.id };
    if (statusFilter === 'ACTIVE') {
      where.status = {
        in: [OrderStatus.CREATED, OrderStatus.IN_BATCH, OrderStatus.OUT_FOR_DELIVERY],
      };
    } else if (statusFilter === 'RETURNED') {
      where.status = { in: [OrderStatus.FAILED_ATTEMPT, OrderStatus.RETURNED] };
    } else if (
      statusFilter &&
      statusFilter !== 'ALL' &&
      Object.values(OrderStatus).includes(statusFilter as OrderStatus)
    ) {
      where.status = statusFilter as OrderStatus;
    }

    if (search) {
      where.OR = [
        { publicCode: { contains: search, mode: 'insensitive' } },
        { customerName: { contains: search, mode: 'insensitive' } },
        { address: { contains: search, mode: 'insensitive' } },
        { customerPhone: { contains: search } },
      ];
    }

    const [orders, total, allCounts, activeBatch, codBalancePaisa, minBatchOrders] =
      await Promise.all([
        prisma.order.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
          include: {
            zone: true,
            stop: {
              include: {
                batch: {
                  include: { rider: { select: { id: true, name: true, phone: true } } },
                },
              },
            },
          },
        }),
        prisma.order.count({ where }),
        prisma.order.groupBy({
          by: ['status'],
          where: { sellerId: req.user!.id },
          _count: true,
        }),
        prisma.batch.findFirst({
          where: {
            sellerId: req.user!.id,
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
          orderBy: { createdAt: 'desc' },
          include: {
            zone: true,
            rider: { select: { id: true, name: true, phone: true } },
            stops: {
              orderBy: { sequence: 'asc' },
              select: { id: true, sequence: true, status: true },
            },
          },
        }),
        getSellerCodBalance(req.user!.id),
        getSettingNumber('minBatchOrders', 5),
      ]);

    const countMap = Object.fromEntries(allCounts.map((c) => [c.status, c._count]));
    const totalOrders = allCounts.reduce((s, c) => s + c._count, 0);
    const deliveredOrders = countMap[OrderStatus.DELIVERED] || 0;
    const returnedOrders =
      (countMap[OrderStatus.RETURNED] || 0) + (countMap[OrderStatus.FAILED_ATTEMPT] || 0);
    const createdOrders = countMap[OrderStatus.CREATED] || 0;

    res.json({
      orders: orders.map(serializeOrderForSeller),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      summary: {
        totalOrders,
        deliveredOrders,
        returnedOrders,
        createdOrders,
        minBatchOrders,
        codToReceivePaisa: codBalancePaisa,
      },
      activeBatch: activeBatch
        ? {
            id: activeBatch.id,
            publicCode: activeBatch.publicCode,
            status: activeBatch.status,
            zoneName: activeBatch.zone.name,
            riderName: activeBatch.rider?.name || null,
            riderPhone: activeBatch.rider?.phone || null,
            totalStops: activeBatch.stops.length,
            deliveredStops: activeBatch.stops.filter((s) => s.status === 'DELIVERED').length,
            stops: activeBatch.stops,
          }
        : null,
    });
  }),
);

ordersRouter.get(
  '/:id',
  requireAuth,
  requireRole(UserRole.SELLER),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const order = await prisma.order.findFirst({
      where: {
        sellerId: req.user!.id,
        OR: [{ id }, { publicCode: id }],
      },
      include: {
        zone: true,
        stop: {
          include: {
            batch: {
              include: { rider: { select: { id: true, name: true, phone: true } } },
            },
          },
        },
      },
    });
    if (!order) {
      throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
    }

    const timeline = buildOrderTimeline(order);
    res.json({
      order: serializeOrderForSeller(order),
      timeline,
    });
  }),
);

ordersRouter.get(
  '/:id/label',
  requireAuth,
  requireRole(UserRole.SELLER, UserRole.ADMIN),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const order = await prisma.order.findFirst({
      where: {
        OR: [{ id }, { publicCode: id }],
        ...(req.user!.role === UserRole.SELLER ? { sellerId: req.user!.id } : {}),
      },
      include: {
        zone: true,
        seller: { include: { sellerProfile: true } },
      },
    });
    if (!order) {
      throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
    }

    let pdfBuffer: Buffer;
    if (order.labelPdfPath && (await storage.exists(order.labelPdfPath))) {
      pdfBuffer = await storage.readBuffer(order.labelPdfPath);
    } else {
      const generated = await generateParcelLabelPdf({
        publicCode: order.publicCode,
        sellerName: order.seller.sellerProfile?.businessName || order.seller.name,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        address: order.address,
        zoneName: order.zone.name,
        amountPaisa: order.amountPaisa,
        paymentType: order.paymentType,
        trackingUrl: `${config.trackingBaseUrl}/?token=${order.trackingToken}`,
        createdAt: order.createdAt,
      });
      await prisma.order.update({
        where: { id: order.id },
        data: { labelPdfPath: generated.relativePath },
      });
      pdfBuffer = generated.buffer;
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${order.publicCode}-label.pdf"`,
    );
    res.send(pdfBuffer);
  }),
);

ordersRouter.post(
  '/:id/cancel',
  requireAuth,
  requireRole(UserRole.SELLER),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const order = await prisma.order.findFirst({
      where: { id, sellerId: req.user!.id },
      include: { stop: { include: { batch: true } } },
    });
    if (!order) {
      throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
    }
    if (
      order.status !== OrderStatus.CREATED &&
      order.status !== OrderStatus.IN_BATCH
    ) {
      throw new AppError(
        409,
        'Orders can only be cancelled before rider pickup',
        'CANNOT_CANCEL_ORDER',
      );
    }
    if (
      order.stop &&
      !([BatchStatus.FORMING, BatchStatus.OFFERED] as BatchStatus[]).includes(
        order.stop.batch.status,
      )
    ) {
      throw new AppError(
        409,
        'Order is already assigned to a rider heading for pickup',
        'CANNOT_CANCEL_ORDER',
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (order.stop) {
        await tx.batchStop.delete({ where: { id: order.stop.id } });
        await tx.batch.update({
          where: { id: order.stop.batchId },
          data: { totalValuePaisa: { decrement: order.amountPaisa } },
        });
      }
      return tx.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.CANCELLED },
        include: { zone: true },
      });
    });

    res.json({
      order: serializeOrderForSeller(updated),
    });
    emitOrderUpdated(req.user!.id, {
      orderId: updated.id,
      publicCode: updated.publicCode,
      status: updated.status,
    });
  }),
);

// Seller-specific helper routes mounted under /seller
export const sellerRouter = Router();

sellerRouter.post(
  '/batches/request',
  requireAuth,
  requireRole(UserRole.SELLER),
  asyncHandler(async (req, res) => {
    const zoneId =
      typeof req.body?.zoneId === 'string' ? req.body.zoneId : undefined;
    const minBatchOrders = await getSettingNumber('minBatchOrders', 5);
    const batch = await formBatchForSeller(req.user!.id, { zoneId });
    if (!batch) {
      throw new AppError(
        400,
        `At least ${minBatchOrders} CREATED orders in the same zone are required to form a batch`,
        'MIN_BATCH_ORDERS_NOT_MET',
      );
    }
    res.status(201).json({
      batch: {
        id: batch.id,
        publicCode: batch.publicCode,
        status: batch.status,
        zoneName: batch.zone.name,
        stopsCount: batch.stops.length,
        totalValuePaisa: batch.totalValuePaisa,
        riderName: batch.rider?.name || null,
      },
    });
  }),
);

sellerRouter.get(
  '/wallet',
  requireAuth,
  requireRole(UserRole.SELLER),
  asyncHandler(async (req, res) => {
    const [codBalancePaisa, payouts, invoices, codPayoutDays, sellerProfile] =
      await Promise.all([
        getSellerCodBalance(req.user!.id),
        prisma.payout.findMany({
          where: { userId: req.user!.id, kind: PayoutKind.SELLER_COD },
          orderBy: { createdAt: 'desc' },
          take: 30,
        }),
        prisma.weeklyInvoice.findMany({
          where: { sellerId: req.user!.id },
          orderBy: { weekStart: 'desc' },
          take: 12,
        }),
        getSettingNumber('codPayoutDays', 2),
        prisma.sellerProfile.findUnique({ where: { userId: req.user!.id } }),
      ]);

    // Strictly combined fees only — NEVER expose rider earning split
    const sanitizedInvoices = invoices.map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      weekStart: inv.weekStart,
      weekEnd: inv.weekEnd,
      ordersCount: inv.ordersCount,
      deliveredCount: inv.deliveredCount,
      returnedCount: inv.returnedCount,
      combinedFeesPaisa: inv.totalFeesPaisa,
      feeLabel: 'Delivery & system fees',
      status: inv.status,
      paidAt: inv.paidAt,
    }));

    res.json({
      codToReceivePaisa: codBalancePaisa,
      payoutScheduleLabel: `Payout in ${codPayoutDays} days`,
      payoutAccount: sellerProfile
        ? {
            method: sellerProfile.payoutMethod,
            accountTitle: sellerProfile.payoutAccountTitle,
            accountNumber: sellerProfile.payoutAccountNumber,
          }
        : null,
      currentInvoice: sanitizedInvoices[0] || null,
      invoices: sanitizedInvoices,
      payouts: payouts.map((p) => ({
        id: p.id,
        amountPaisa: p.amountPaisa,
        status: p.status,
        scheduledFor: p.scheduledFor,
        paidAt: p.paidAt,
        createdAt: p.createdAt,
      })),
    });
  }),
);

// Public tracking route (no auth)
export const trackingRouter = Router();

trackingRouter.get(
  '/:token',
  asyncHandler(async (req, res) => {
    const token = String(req.params.token).trim();
    const order = await prisma.order.findFirst({
      where: {
        OR: [{ trackingToken: token }, { publicCode: token }],
      },
      include: {
        zone: true,
        seller: { include: { sellerProfile: true } },
        stop: {
          include: {
            batch: {
              include: { rider: { select: { name: true } } },
            },
          },
        },
      },
    });
    if (!order) {
      throw new AppError(404, 'Tracking record not found', 'TRACKING_NOT_FOUND');
    }

    const riderFullName = order.stop?.batch.rider?.name || null;
    const riderFirstName = riderFullName ? riderFullName.split(/\s+/)[0] : null;
    const unpaidCod =
      order.paymentType === PaymentType.COD && order.status !== OrderStatus.DELIVERED;

    res.json({
      publicCode: order.publicCode,
      status: order.status,
      zoneName: order.zone.name,
      sellerName: order.seller.sellerProfile?.businessName || order.seller.name,
      customerFirstName: order.customerName.split(/\s+/)[0],
      destinationArea: order.zone.name,
      paymentType: order.paymentType,
      codAmountPaisa: unpaidCod ? order.amountPaisa : 0,
      riderFirstName,
      deliveryCodeHint:
        order.status !== OrderStatus.DELIVERED && order.status !== OrderStatus.CANCELLED
          ? 'Give your 4-digit delivery code to the rider at doorstep to confirm handover.'
          : null,
      timeline: buildOrderTimeline(order),
      updatedAt: order.updatedAt,
      ...(isTestMode() ? { devDeliveryCode: order.deliveryCode } : {}),
    });
  }),
);

function buildOrderTimeline(order: {
  status: OrderStatus;
  createdAt: Date;
  deliveredAt: Date | null;
  stop?: {
    completedAt: Date | null;
    batch: {
      acceptedAt?: Date | null;
      pickedUpAt?: Date | null;
      status: BatchStatus;
    };
  } | null;
}) {
  const rank: Record<OrderStatus, number> = {
    CREATED: 1,
    IN_BATCH: 2,
    OUT_FOR_DELIVERY: 3,
    DELIVERED: 4,
    FAILED_ATTEMPT: 4,
    RETURNED: 4,
    CANCELLED: 1,
  };
  const currentRank = rank[order.status] || 1;
  const finalLabel =
    order.status === OrderStatus.FAILED_ATTEMPT
      ? 'Delivery attempt failed'
      : order.status === OrderStatus.RETURNED
        ? 'Returned to seller'
        : order.status === OrderStatus.CANCELLED
          ? 'Cancelled'
          : 'Delivered';

  return [
    {
      key: 'CREATED',
      label: 'Order created',
      completed: currentRank >= 1,
      at: order.createdAt,
    },
    {
      key: 'RIDER_ASSIGNED',
      label: 'Rider assigned',
      completed: currentRank >= 2 && Boolean(order.stop?.batch),
      at: order.stop?.batch.acceptedAt || null,
    },
    {
      key: 'PICKED_UP',
      label: 'Picked up & out for delivery',
      completed: currentRank >= 3,
      at: order.stop?.batch.pickedUpAt || null,
    },
    {
      key: 'FINAL',
      label: finalLabel,
      completed: currentRank >= 4,
      at: order.deliveredAt || order.stop?.completedAt || null,
    },
  ];
}
