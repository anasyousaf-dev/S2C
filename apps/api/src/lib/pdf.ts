import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { PaymentType } from '@prisma/client';
import { storage } from './storage';

export interface ParcelLabelData {
  publicCode: string;
  sellerName: string;
  customerName: string;
  customerPhone: string;
  address: string;
  zoneName: string;
  amountPaisa: number;
  paymentType: PaymentType;
  trackingUrl: string;
  createdAt: Date;
}

function formatPkr(paisa: number): string {
  const rupees = Math.round(paisa / 100);
  return `PKR ${rupees.toLocaleString('en-US')}`;
}

function deterministicBars(seed: string): number[] {
  const bars: number[] = [2, 1, 2, 1];
  for (let i = 0; i < seed.length; i++) {
    const code = seed.charCodeAt(i);
    bars.push((code % 3) + 1, ((code >> 2) % 2) + 1, ((code >> 4) % 3) + 1, 1);
  }
  bars.push(2, 1, 2);
  return bars;
}

function deterministicQrBits(seed: string, size = 11): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false),
  );
  // Finder corners
  const stampFinder = (ox: number, oy: number) => {
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        grid[oy + y][ox + x] = !(x === 1 && y === 1);
      }
    }
  };
  stampFinder(0, 0);
  stampFinder(size - 3, 0);
  stampFinder(0, size - 3);

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inCorner =
        (x < 3 && y < 3) || (x >= size - 3 && y < 3) || (x < 3 && y >= size - 3);
      if (inCorner) continue;
      hash ^= (x * 31 + y * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[y][x] = (hash & 1) === 1;
    }
  }
  return grid;
}

export async function generateParcelLabelPdf(
  data: ParcelLabelData,
): Promise<{ relativePath: string; buffer: Buffer }> {
  const pdf = await PDFDocument.create();
  // Standard 4x6 inch shipping label (288 x 432 points)
  const page = pdf.addPage([288, 432]);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdf.embedFont(StandardFonts.Helvetica);

  const orange = rgb(0.976, 0.451, 0.086); // #F97316
  const black = rgb(0.067, 0.067, 0.067); // #111111
  const muted = rgb(0.42, 0.447, 0.502); // #6B7280
  const border = rgb(0.898, 0.906, 0.922);
  const cream = rgb(1, 0.969, 0.929); // #FFF7ED
  const white = rgb(1, 1, 1);

  // Outer frame
  page.drawRectangle({
    x: 10,
    y: 10,
    width: 268,
    height: 412,
    borderColor: black,
    borderWidth: 1.5,
    color: white,
  });

  // Top header band
  page.drawRectangle({ x: 10, y: 374, width: 268, height: 48, color: orange });
  page.drawText('S2C', { x: 22, y: 392, size: 22, font: fontBold, color: white });
  page.drawText('LAHORE SAME-CITY PARCEL', {
    x: 78,
    y: 400,
    size: 8.5,
    font: fontBold,
    color: white,
  });
  page.drawText(`ZONE: ${data.zoneName.toUpperCase()}`, {
    x: 78,
    y: 386,
    size: 9.5,
    font: fontBold,
    color: white,
  });

  // Order code & barcode box
  page.drawText(data.publicCode, {
    x: 22,
    y: 350,
    size: 16,
    font: fontBold,
    color: black,
  });
  page.drawText(data.createdAt.toISOString().slice(0, 10), {
    x: 205,
    y: 353,
    size: 9,
    font: fontRegular,
    color: muted,
  });

  // Barcode stripes
  const bars = deterministicBars(data.publicCode);
  let bx = 22;
  const barWidthUnit = 2.0;
  for (let i = 0; i < bars.length && bx < 258; i++) {
    const w = bars[i] * barWidthUnit;
    if (i % 2 === 0) {
      page.drawRectangle({ x: bx, y: 304, width: w, height: 38, color: black });
    }
    bx += w;
  }

  // Divider
  page.drawLine({
    start: { x: 16, y: 292 },
    end: { x: 272, y: 292 },
    thickness: 1,
    color: border,
  });

  // Payment badge (big COD or PREPAID)
  const isCod = data.paymentType === PaymentType.COD;
  page.drawRectangle({
    x: 20,
    y: 244,
    width: 248,
    height: 40,
    color: isCod ? black : cream,
    borderColor: isCod ? black : orange,
    borderWidth: 1.5,
  });
  page.drawText(isCod ? `COD  ${formatPkr(data.amountPaisa)}` : 'PREPAID — DO NOT COLLECT CASH', {
    x: 30,
    y: 259,
    size: isCod ? 15 : 11,
    font: fontBold,
    color: isCod ? white : orange,
  });

  // Customer block
  page.drawText('DELIVER TO', { x: 22, y: 224, size: 8, font: fontBold, color: muted });
  page.drawText(data.customerName.slice(0, 34), {
    x: 22,
    y: 208,
    size: 13,
    font: fontBold,
    color: black,
  });
  page.drawText(data.customerPhone, {
    x: 22,
    y: 192,
    size: 10.5,
    font: fontBold,
    color: orange,
  });

  // Wrap address up to 3 lines
  const words = data.address.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if ((current + ' ' + w).trim().length <= 38) {
      current = (current + ' ' + w).trim();
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  lines.slice(0, 3).forEach((line, idx) => {
    page.drawText(line, {
      x: 22,
      y: 174 - idx * 14,
      size: 10,
      font: fontRegular,
      color: black,
    });
  });

  // Divider
  page.drawLine({
    start: { x: 16, y: 128 },
    end: { x: 272, y: 128 },
    thickness: 1,
    color: border,
  });

  // Seller + QR matrix block
  page.drawText('FROM SELLER', { x: 22, y: 110, size: 8, font: fontBold, color: muted });
  page.drawText(data.sellerName.slice(0, 26), {
    x: 22,
    y: 94,
    size: 11,
    font: fontBold,
    color: black,
  });
  page.drawText('Verified Proof Delivery', {
    x: 22,
    y: 76,
    size: 8.5,
    font: fontRegular,
    color: muted,
  });
  page.drawText('OTP + Doorstep Photo Required', {
    x: 22,
    y: 63,
    size: 8.5,
    font: fontRegular,
    color: muted,
  });

  // QR matrix on bottom-right
  const qr = deterministicQrBits(data.trackingUrl, 11);
  const cell = 5.5;
  const qrX = 204;
  const qrY = 52;
  for (let y = 0; y < qr.length; y++) {
    for (let x = 0; x < qr[y].length; x++) {
      if (qr[y][x]) {
        page.drawRectangle({
          x: qrX + x * cell,
          y: qrY + (qr.length - 1 - y) * cell,
          width: cell,
          height: cell,
          color: black,
        });
      }
    }
  }

  page.drawText(data.trackingUrl.slice(0, 48), {
    x: 22,
    y: 24,
    size: 7.5,
    font: fontRegular,
    color: muted,
  });

  const bytes = await pdf.save();
  const buffer = Buffer.from(bytes);
  const relativePath = `labels/${data.publicCode}.pdf`;
  await storage.saveBuffer(relativePath, buffer);
  return { relativePath, buffer };
}
