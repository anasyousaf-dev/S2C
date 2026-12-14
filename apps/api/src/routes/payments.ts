import { Router } from 'express';
import { InvoiceStatus, PaymentPurpose, UserRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AppError, asyncHandler } from '../lib/errors';
import { requireAuth, requireRole } from '../lib/auth';
import { computeRiderLimit } from '../lib/ledger';
import { initiatePayment, processPaymentCallback } from '../services/paymentService';

export const paymentsRouter = Router();

const codTransferSchema = z.object({
  amountPaisa: z.number().int().positive().optional(),
  provider: z.enum(['simulated', 'jazzcash', 'easypaisa']).optional(),
  idempotencyKey: z.string().trim().min(4).max(120).optional(),
});

paymentsRouter.post(
  '/rider-cod-transfer',
  requireAuth,
  requireRole(UserRole.RIDER),
  asyncHandler(async (req, res) => {
    const body = codTransferSchema.parse(req.body || {});
    const limit = await computeRiderLimit(req.user!.id);
    const amountPaisa = body.amountPaisa ?? limit.cashToTransferPaisa;
    if (amountPaisa <= 0) {
      throw new AppError(400, 'No collected COD cash is pending transfer', 'NO_COD_PENDING');
    }

    const result = await initiatePayment({
      userId: req.user!.id,
      phone: req.user!.phone,
      purpose: PaymentPurpose.RIDER_COD_TRANSFER,
      amountPaisa,
      description: 'S2C Rider COD Transfer',
      providerPreference: body.provider,
      idempotencyKey: body.idempotencyKey,
    });

    const updatedLimit = await computeRiderLimit(req.user!.id);
    res.status(201).json({ ...result, depositLimit: updatedLimit });
  }),
);

const depositTopupSchema = z.object({
  amountPaisa: z.number().int().positive('Deposit amount must be greater than 0'),
  provider: z.enum(['simulated', 'jazzcash', 'easypaisa']).optional(),
  idempotencyKey: z.string().trim().min(4).max(120).optional(),
});

paymentsRouter.post(
  '/deposit-topup',
  requireAuth,
  requireRole(UserRole.RIDER),
  asyncHandler(async (req, res) => {
    const body = depositTopupSchema.parse(req.body);
    const result = await initiatePayment({
      userId: req.user!.id,
      phone: req.user!.phone,
      purpose: PaymentPurpose.DEPOSIT_TOPUP,
      amountPaisa: body.amountPaisa,
      description: 'S2C Rider Security Deposit Top-up',
      providerPreference: body.provider,
      idempotencyKey: body.idempotencyKey,
    });

    const updatedLimit = await computeRiderLimit(req.user!.id);
    res.status(201).json({ ...result, depositLimit: updatedLimit });
  }),
);

paymentsRouter.post(
  '/weekly-invoice/:id/pay',
  requireAuth,
  requireRole(UserRole.SELLER),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const invoice = await prisma.weeklyInvoice.findFirst({
      where: { id, sellerId: req.user!.id },
    });
    if (!invoice) {
      throw new AppError(404, 'Weekly invoice not found', 'INVOICE_NOT_FOUND');
    }
    if (invoice.status === InvoiceStatus.PAID) {
      throw new AppError(409, 'This weekly invoice is already paid', 'INVOICE_ALREADY_PAID');
    }

    const provider =
      typeof req.body?.provider === 'string' ? req.body.provider : undefined;
    const idempotencyKey =
      typeof req.body?.idempotencyKey === 'string'
        ? req.body.idempotencyKey
        : undefined;

    const result = await initiatePayment({
      userId: req.user!.id,
      phone: req.user!.phone,
      purpose: PaymentPurpose.WEEKLY_INVOICE,
      referenceId: invoice.id,
      amountPaisa: invoice.totalFeesPaisa,
      description: `S2C Weekly Invoice ${invoice.invoiceNumber}`,
      providerPreference: provider,
      idempotencyKey,
    });

    const freshInvoice = await prisma.weeklyInvoice.findUnique({
      where: { id: invoice.id },
    });

    res.status(201).json({
      ...result,
      invoice: freshInvoice
        ? {
            id: freshInvoice.id,
            invoiceNumber: freshInvoice.invoiceNumber,
            combinedFeesPaisa: freshInvoice.totalFeesPaisa,
            status: freshInvoice.status,
            paidAt: freshInvoice.paidAt,
          }
        : null,
    });
  }),
);

paymentsRouter.post(
  '/callback/:provider',
  asyncHandler(async (req, res) => {
    const provider = String(req.params.provider);
    const result = await processPaymentCallback(
      provider,
      (req.body || {}) as Record<string, unknown>,
    );
    res.json(result);
  }),
);
