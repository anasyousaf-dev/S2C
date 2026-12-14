import {
  InvoiceStatus,
  LedgerAccountType,
  LedgerEntryType,
  OrderStatus,
  UserRole,
} from '@prisma/client';
import { prisma, getSettingNumber } from '../lib/prisma';
import { notifyUser, postLedgerEntry } from '../lib/ledger';

/**
 * Computes Monday 00:00:00.000 to Sunday 23:59:59.999 in Asia/Karachi (UTC+05:00).
 */
export function resolveKarachiWeekRange(weekStartInput?: Date | string): {
  weekStart: Date;
  weekEnd: Date;
} {
  const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;
  const ref = weekStartInput ? new Date(weekStartInput) : new Date();
  const pktTime = new Date(ref.getTime() + PKT_OFFSET_MS);

  // Day of week in PKT: 0=Sun, 1=Mon ... 6=Sat
  const day = pktTime.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;

  const mondayPkt = new Date(
    Date.UTC(
      pktTime.getUTCFullYear(),
      pktTime.getUTCMonth(),
      pktTime.getUTCDate() + diffToMonday,
      0,
      0,
      0,
      0,
    ),
  );
  const weekStart = new Date(mondayPkt.getTime() - PKT_OFFSET_MS);
  const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000 - 1);
  return { weekStart, weekEnd };
}

/**
 * Generates weekly invoices for all sellers with orders in the Mon-Sun Asia/Karachi week.
 * Always produces ONE combined fee total ("Delivery & system fees") — never exposes rider pay split.
 */
export async function generateWeeklyInvoices(weekStartInput?: Date | string) {
  const { weekStart, weekEnd } = resolveKarachiWeekRange(weekStartInput);
  const defaultFeePerOrder = await getSettingNumber('feePerOrderPaisa', 22000);
  const returnFeePerOrder = await getSettingNumber('returnFeePerOrderPaisa', 15000);

  const sellers = await prisma.user.findMany({
    where: { role: UserRole.SELLER },
    include: { sellerProfile: true },
  });

  const generated = [];

  for (const seller of sellers) {
    const orders = await prisma.order.findMany({
      where: {
        sellerId: seller.id,
        createdAt: { gte: weekStart, lte: weekEnd },
        status: { not: OrderStatus.CANCELLED },
      },
      include: { stop: true },
    });

    if (orders.length === 0) continue;

    const ordersCount = orders.length;
    const deliveredCount = orders.filter(
      (o) => o.status === OrderStatus.DELIVERED,
    ).length;
    const returnedCount = orders.filter(
      (o) =>
        o.status === OrderStatus.FAILED_ATTEMPT ||
        o.status === OrderStatus.RETURNED,
    ).length;

    // Combined delivery & system fee only (no rider pay split)
    let totalFeesPaisa = 0;
    for (const order of orders) {
      if (order.status === OrderStatus.DELIVERED) {
        totalFeesPaisa += order.feePaisa || defaultFeePerOrder;
      } else if (
        order.status === OrderStatus.FAILED_ATTEMPT ||
        order.status === OrderStatus.RETURNED
      ) {
        // Charge return fee only if attempt had verified proof
        if (!order.stop || order.stop.proofVerified) {
          totalFeesPaisa += returnFeePerOrder;
        }
      } else {
        totalFeesPaisa += order.feePaisa || defaultFeePerOrder;
      }
    }

    const weekTag = weekStart.toISOString().slice(0, 10).replace(/-/g, '');
    const invoiceNumber = `INV-${weekTag}-${seller.id.slice(-4).toUpperCase()}`;

    const invoice = await prisma.$transaction(async (tx) => {
      const existing = await tx.weeklyInvoice.findUnique({
        where: { sellerId_weekStart: { sellerId: seller.id, weekStart } },
      });

      const record = existing
        ? await tx.weeklyInvoice.update({
            where: { id: existing.id },
            data: {
              ordersCount,
              deliveredCount,
              returnedCount,
              totalFeesPaisa,
            },
          })
        : await tx.weeklyInvoice.create({
            data: {
              invoiceNumber,
              sellerId: seller.id,
              weekStart,
              weekEnd,
              ordersCount,
              deliveredCount,
              returnedCount,
              totalFeesPaisa,
              status: totalFeesPaisa > 0 ? InvoiceStatus.DUE : InvoiceStatus.PAID,
              paidAt: totalFeesPaisa > 0 ? null : new Date(),
            },
          });

      if (!existing && totalFeesPaisa > 0) {
        await postLedgerEntry(
          {
            accountType: LedgerAccountType.SELLER_FEES,
            userId: seller.id,
            type: LedgerEntryType.WEEKLY_INVOICE,
            amountPaisa: totalFeesPaisa,
            referenceType: 'WEEKLY_INVOICE',
            referenceId: record.id,
            idempotencyKey: `weekly_invoice:${record.id}`,
            note: `Weekly combined delivery & system fees (${record.invoiceNumber})`,
          },
          tx,
        );
        await notifyUser(
          seller.id,
          `Weekly invoice ${record.invoiceNumber} ready`,
          `Combined delivery & system fees: PKR ${Math.round(totalFeesPaisa / 100).toLocaleString('en-US')}.`,
          'WEEKLY_INVOICE',
          record.id,
          tx,
        );
      }

      return record;
    });

    generated.push(invoice);
  }

  return {
    weekStart: weekStart.toISOString(),
    weekEnd: weekEnd.toISOString(),
    invoices: generated,
  };
}
