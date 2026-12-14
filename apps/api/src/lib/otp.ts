import crypto from 'node:crypto';
import { OtpPurpose } from '@prisma/client';
import { isTestMode } from '../config';
import { prisma } from './prisma';
import { normalizePhone, sha256 } from './auth';
import { AppError } from './errors';

export interface OtpProvider {
  readonly name: string;
  sendOtp(phone: string, code: string, purpose: OtpPurpose): Promise<void>;
}

export class ConsoleOtpProvider implements OtpProvider {
  readonly name = 'console';
  async sendOtp(phone: string, code: string, purpose: OtpPurpose): Promise<void> {
    console.log(`[OTP:console] phone=${phone} purpose=${purpose} code=${code}`);
  }
}

export class WhatsAppOtpProvider implements OtpProvider {
  readonly name = 'whatsapp';
  async sendOtp(phone: string, code: string, purpose: OtpPurpose): Promise<void> {
    const url = process.env.WHATSAPP_API_URL;
    const token = process.env.WHATSAPP_API_TOKEN;
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    if (!url || !token || !phoneId) {
      if (isTestMode()) {
        console.warn(
          `[OTP:whatsapp:TEST_MODE] Missing WhatsApp credentials; logging OTP instead: phone=${phone} purpose=${purpose} code=${code}`,
        );
        return;
      }
      throw new AppError(
        500,
        'WhatsApp OTP provider is not configured (set WHATSAPP_API_URL, WHATSAPP_API_TOKEN, WHATSAPP_PHONE_NUMBER_ID)',
        'OTP_PROVIDER_UNCONFIGURED',
      );
    }
    const resp = await fetch(`${url.replace(/\/+$/, '')}/${phoneId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: `92${normalizePhone(phone).slice(1)}`,
        type: 'text',
        text: { body: `S2C verification code: ${code}. Valid for 10 minutes.` },
      }),
    });
    if (!resp.ok) {
      throw new AppError(502, 'Failed to deliver OTP via WhatsApp', 'OTP_DELIVERY_FAILED');
    }
  }
}

export class SmsOtpProvider implements OtpProvider {
  readonly name = 'sms';
  async sendOtp(phone: string, code: string, purpose: OtpPurpose): Promise<void> {
    const url = process.env.SMS_API_URL;
    const apiKey = process.env.SMS_API_KEY;
    if (!url || !apiKey) {
      if (isTestMode()) {
        console.warn(
          `[OTP:sms:TEST_MODE] Missing SMS credentials; logging OTP instead: phone=${phone} purpose=${purpose} code=${code}`,
        );
        return;
      }
      throw new AppError(
        500,
        'SMS OTP provider is not configured (set SMS_API_URL and SMS_API_KEY)',
        'OTP_PROVIDER_UNCONFIGURED',
      );
    }
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: normalizePhone(phone),
        sender: process.env.SMS_SENDER_ID || 'S2C',
        message: `Your S2C code is ${code}. Expires in 10 minutes.`,
      }),
    });
    if (!resp.ok) {
      throw new AppError(502, 'Failed to deliver OTP via SMS', 'OTP_DELIVERY_FAILED');
    }
  }
}

export function createOtpProvider(): OtpProvider {
  const configured = (process.env.OTP_PROVIDER || 'console').toLowerCase();
  if (configured === 'whatsapp') return new WhatsAppOtpProvider();
  if (configured === 'sms') return new SmsOtpProvider();
  if (!isTestMode() && process.env.NODE_ENV === 'production') {
    throw new AppError(
      500,
      'Console OTP provider cannot be used in production. Configure OTP_PROVIDER=whatsapp or sms.',
      'OTP_PROVIDER_UNCONFIGURED',
    );
  }
  return new ConsoleOtpProvider();
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export async function issueOtp(phoneRaw: string, purpose: OtpPurpose) {
  const phone = normalizePhone(phoneRaw);
  const code = generateOtpCode();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await prisma.otpCode.create({
    data: {
      phone,
      codeHash: sha256(`${phone}:${purpose}:${code}`),
      purpose,
      expiresAt,
    },
  });

  const provider = createOtpProvider();
  await provider.sendOtp(phone, code, purpose);

  return {
    phone,
    purpose,
    expiresAt: expiresAt.toISOString(),
    provider: provider.name,
    ...(isTestMode() ? { devOtp: code } : {}),
  };
}

export async function verifyOtpCode(
  phoneRaw: string,
  code: string,
  purpose: OtpPurpose,
): Promise<boolean> {
  const phone = normalizePhone(phoneRaw);
  const latest = await prisma.otpCode.findFirst({
    where: {
      phone,
      purpose,
      consumedAt: null,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!latest) {
    throw new AppError(400, 'No active verification code found. Request a new code.', 'OTP_NOT_FOUND');
  }
  if (latest.expiresAt.getTime() < Date.now()) {
    throw new AppError(400, 'Verification code has expired. Request a new code.', 'OTP_EXPIRED');
  }
  if (latest.attempts >= 5) {
    throw new AppError(429, 'Too many wrong attempts. Request a new code.', 'OTP_LOCKED');
  }

  const expected = sha256(`${phone}:${purpose}:${code.trim()}`);
  if (expected !== latest.codeHash) {
    await prisma.otpCode.update({
      where: { id: latest.id },
      data: { attempts: { increment: 1 } },
    });
    throw new AppError(400, 'Wrong verification code. Check and try again.', 'OTP_INVALID');
  }

  await prisma.otpCode.update({
    where: { id: latest.id },
    data: { consumedAt: new Date() },
  });
  return true;
}
