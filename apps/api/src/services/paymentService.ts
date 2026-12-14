import crypto from 'node:crypto';
import {
  InvoiceStatus,
  LedgerAccountType,
  LedgerEntryType,
  PaymentPurpose,
  PaymentStatus,
  Prisma,
} from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../lib/errors';
import { getPaymentProvider } from '../lib/payment';
import { notifyUser, postLedgerEntry } from '../lib/ledger';
import { offerWaitingBatchesForRider } from './batchService';

export interface InitiatePaymentParams {
  userId: string;
  phone: string;
  purpose: PaymentPurpose;
  amountPaisa: number;
  referenceId?: string;
  description: string;
  providerPreference?: string;
  idempotencyKey?: string;
}

export async function initiatePayment(params: InitiatePaymentParams) {
  if (!Number.isInteger(params.amountPaisa) || params.amountPaisa <= 0) {
    throw new AppError(400, 'Payment amount must be a positive integer in paisa', 'INVALID_AMOUNT');
  }

  const provider = getPaymentProvider(params.providerPreference);
  const idemKey =
    params.idempotencyKey ||
    `pay:${params.userId}:${params.purpose}:${params.referenceId || 'none'}:${crypto.randomUUID()}`;

  const existing = await prisma.payment.findUnique({
    where: { idempotencyKey: idemKey },
  });
  if (existing) {
    return {
      payment: existing,
      redirectUrl: null,
      payload: { paymentId: existing.id, status: existing.status },
      simulated: existing.provider === 'SIMULATED',
    };
  }

  const payment = await prisma.payment.create({
    data: {
      userId: params.userId,
      provider: provider.provider,
      purpose: params.purpose,
      referenceId: params.referenceId ?? null,
      amountPaisa: params.amountPaisa,
      status: PaymentStatus.PENDING,
      idempotencyKey: idemKey,
    },
  });

  const init = provider.initiate({
    paymentId: payment.id,
    amountPaisa: payment.amountPaisa,
    purpose: payment.purpose,
    phone: params.phone,
    description: params.description,
  });

  await prisma.payment.update({
    where: { id: payment.id },
    data: { providerRef: init.providerRef },
  });

  if (init.autoSucceed) {
    const callbackResult = await processPaymentCallback(
      provider.provider.toLowerCase(),
      {
        paymentId: payment.id,
        providerRef: init.providerRef,
        status: 'SUCCEEDED',
        amountPaisa: payment.amountPaisa,
      },
    );
    return {
      payment: callbackResult.payment,
      redirectUrl: init.redirectUrl,
      payload: init.payload,
      simulated: true,
    };
  }

  const fresh = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
  return {
    payment: fresh,
    redirectUrl: init.redirectUrl,
    payload: init.payload,
    simulated: false,
  };
}

export async function processPaymentCallback(
  providerName: string,
  rawBody: Record<string, unknown>,
) {
  const adapter = getPaymentProvider(providerName);
  const verified = adapter.verifyCallback(rawBody);
  if (!verified.valid || !verified.paymentId) {
    throw new AppError(400, 'Invalid payment callback payload or signature', 'INVALID_CALLBACK');
  }

  const result = await prisma.$transaction(async (tx) => {
    // Row-lock the payment to guarantee idempotency even under simultaneous callbacks
    await tx.$queryRaw`SELECT id FROM "Payment" WHERE id = ${verified.paymentId} FOR UPDATE`;

    const payment = await tx.payment.findUnique({
      where: { id: verified.paymentId },
    });
    if (!payment) {
      throw new AppError(404, 'Payment record not found', 'PAYMENT_NOT_FOUND');
    }

    if (payment.status === PaymentStatus.SUCCEEDED) {
      return { payment, alreadyProcessed: true };
    }

    const nextStatus = verified.succeeded
      ? PaymentStatus.SUCCEEDED
      : PaymentStatus.FAILED;

    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: nextStatus,
        providerRef: verified.providerRef || payment.providerRef,
        rawCallback: rawBody as Prisma.InputJsonValue,
      },
    });

    if (nextStatus === PaymentStatus.SUCCEEDED) {
      const settledAmount = verified.amountPaisa || payment.amountPaisa;
      const diff = payment.amountPaisa - settledAmount;

      if (payment.purpose === PaymentPurpose.DEPOSIT_TOPUP) {
        await postLedgerEntry(
          {
            accountType: LedgerAccountType.RIDER_DEPOSIT,
            userId: payment.userId,
            type: LedgerEntryType.DEPOSIT_TOPUP,
            amountPaisa: settledAmount,
            referenceType: 'PAYMENT',
            referenceId: payment.id,
            idempotencyKey: `payment:${payment.id}:deposit`,
            note: `Security deposit top-up via ${payment.provider}`,
          },
          tx,
        );
        await notifyUser(
          payment.userId,
          'Security deposit topped up',
          `PKR ${Math.round(settledAmount / 100).toLocaleString('en-US')} added to your rider deposit limit.`,
          'PAYMENT',
          payment.id,
          tx,
        );
      } else if (payment.purpose === PaymentPurpose.RIDER_COD_TRANSFER) {
        await postLedgerEntry(
          {
            accountType: LedgerAccountType.PLATFORM,
            userId: payment.userId,
            type: LedgerEntryType.COD_TRANSFERRED,
            amountPaisa: -settledAmount,
            referenceType: 'PAYMENT',
            referenceId: payment.id,
            idempotencyKey: `payment:${payment.id}:cod_transfer`,
            note: `COD cash transferred via ${payment.provider}`,
          },
          tx,
        );
        // Small mismatch tolerance (up to PKR 50 = 5000 paisa) recorded transparently as adjustment
        if (Math.abs(diff) > 0 && Math.abs(diff) <= 5000) {
          await postLedgerEntry(
            {
              accountType: LedgerAccountType.PLATFORM,
              userId: payment.userId,
              type: LedgerEntryType.ADJUSTMENT,
              amountPaisa: -diff,
              referenceType: 'PAYMENT',
              referenceId: payment.id,
              idempotencyKey: `payment:${payment.id}:tolerance_adj`,
              note: `Minor transfer mismatch adjustment (${diff} paisa)`,
            },
            tx,
          );
        }
        await notifyUser(
          payment.userId,
          'COD transfer confirmed',
          `PKR ${Math.round(settledAmount / 100).toLocaleString('en-US')} settled. Your deposit limit has been freed.`,
          'PAYMENT',
          payment.id,
          tx,
        );
      } else if (payment.purpose === PaymentPurpose.WEEKLY_INVOICE && payment.referenceId) {
        await postLedgerEntry(
          {
            accountType: LedgerAccountType.SELLER_FEES,
            userId: payment.userId,
            type: LedgerEntryType.WEEKLY_INVOICE_PAID,
            amountPaisa: -settledAmount,
            referenceType: 'WEEKLY_INVOICE',
            referenceId: payment.referenceId,
            idempotencyKey: `payment:${payment.id}:invoice_paid`,
            note: `Weekly invoice paid via ${payment.provider}`,
          },
          tx,
        );
        await tx.weeklyInvoice.update({
          where: { id: payment.referenceId },
          data: { status: InvoiceStatus.PAID, paidAt: new Date() },
        });
        await notifyUser(
          payment.userId,
          'Weekly invoice paid',
          `PKR ${Math.round(settledAmount / 100).toLocaleString('en-US')} received. Your weekly invoice is cleared.`,
          'WEEKLY_INVOICE',
          payment.referenceId,
          tx,
        );
      }
    }

    return { payment: updatedPayment, alreadyProcessed: false };
  });

  // When a rider tops up deposit or transfers COD cash, immediately offer waiting batches in their zone
  if (
    !result.alreadyProcessed &&
    result.payment.status === PaymentStatus.SUCCEEDED &&
    (result.payment.purpose === PaymentPurpose.DEPOSIT_TOPUP ||
      result.payment.purpose === PaymentPurpose.RIDER_COD_TRANSFER)
  ) {
    await offerWaitingBatchesForRider(result.payment.userId).catch((err) => {
      console.error('[payment->dispatch] offerWaitingBatchesForRider error:', err);
    });
  }

  return result;
}
