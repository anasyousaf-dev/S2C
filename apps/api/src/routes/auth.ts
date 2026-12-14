import { Router } from 'express';
import { OtpPurpose, UserRole, UserStatus } from '@prisma/client';
import { z } from 'zod';
import { isTestMode } from '../config';
import { prisma } from '../lib/prisma';
import { AppError, asyncHandler } from '../lib/errors';
import {
  hashPassword,
  issueSessionTokens,
  isValidPakistanPhone,
  normalizePhone,
  requireAuth,
  sha256,
  verifyPassword,
  verifyRefreshToken,
} from '../lib/auth';
import { issueOtp, verifyOtpCode } from '../lib/otp';
import { imageUpload, saveUploadedImage } from '../lib/uploads';
import { emitAccountUpdated } from '../lib/socket';
import { offerWaitingBatchesForRider } from '../services/batchService';

export const authRouter = Router();

const registerUpload = imageUpload.fields([
  { name: 'cnicFront', maxCount: 1 },
  { name: 'cnicBack', maxCount: 1 },
  { name: 'licencePhoto', maxCount: 1 },
  { name: 'vehiclePhoto', maxCount: 1 },
]);

function normalizeCnic(raw?: string): string {
  return (raw || '').replace(/\D/g, '');
}

function isValidPlate(raw?: string): boolean {
  return /^[A-Za-z]{2,4}[-\s]?\d{1,5}$/.test((raw || '').trim());
}

async function resolveStrictZone(zoneInput?: string | null) {
  const zones = await prisma.zone.findMany({
    where: { active: true },
    orderBy: { createdAt: 'asc' },
  });
  if (zones.length === 0) {
    throw new AppError(500, 'No active Lahore zones configured', 'NO_ZONES');
  }
  if (zoneInput && zoneInput.trim()) {
    const q = zoneInput.trim().toLowerCase();
    const match = zones.find(
      (z) =>
        z.id === zoneInput.trim() ||
        z.slug.toLowerCase() === q ||
        z.name.toLowerCase() === q,
    );
    if (!match) {
      throw new AppError(400, 'Select a valid Lahore delivery zone', 'INVALID_ZONE');
    }
    return match;
  }
  if (isTestMode()) {
    console.warn(
      `[TEST_MODE] zoneId missing on registration; defaulting to ${zones[0].name}`,
    );
    return zones[0];
  }
  throw new AppError(400, 'Select your Lahore delivery zone', 'ZONE_REQUIRED');
}

const registerSchema = z.object({
  role: z.enum(['SELLER', 'RIDER']),
  name: z.string().trim().min(2, 'Enter your full name').max(120),
  phone: z
    .string()
    .trim()
    .refine(isValidPakistanPhone, 'Enter a valid Pakistani phone number (03XX-XXXXXXX)'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  zoneId: z.string().trim().optional(),
  // Seller fields
  businessName: z.string().trim().min(2).max(120).optional(),
  pickupAddress: z.string().trim().min(4).max(240).optional(),
  pickupLat: z.coerce.number().min(-90).max(90).optional(),
  pickupLng: z.coerce.number().min(-180).max(180).optional(),
  // Rider fields
  vehicleType: z.string().trim().min(2).max(60).optional(),
  vehicleNumber: z.string().trim().max(40).optional(),
  cnic: z.string().trim().max(30).optional(),
  licenceNumber: z.string().trim().max(60).optional(),
  licenceInfo: z.string().trim().max(60).optional(),
  payoutMethod: z.string().trim().max(40).optional(),
  payoutAccountTitle: z.string().trim().max(120).optional(),
  payoutAccountNumber: z.string().trim().max(60).optional(),
  // Optional base64 image uploads for JSON clients
  cnicFrontBase64: z.string().optional(),
  cnicBackBase64: z.string().optional(),
  licencePhotoBase64: z.string().optional(),
  vehiclePhotoBase64: z.string().optional(),
});

authRouter.post(
  '/register',
  registerUpload,
  asyncHandler(async (req, res) => {
    const body = registerSchema.parse(req.body);
    const phone = normalizePhone(body.phone);
    const testMode = isTestMode();
    const files = (req.files || {}) as Record<string, Express.Multer.File[]>;

    if (body.role === 'SELLER' && (!body.businessName || !body.pickupAddress)) {
      throw new AppError(
        400,
        'Business name and pickup address are required for seller accounts',
        'SELLER_FIELDS_REQUIRED',
      );
    }
    if (body.role === 'RIDER' && !body.vehicleType) {
      throw new AppError(
        400,
        'Vehicle type is required for rider accounts',
        'RIDER_FIELDS_REQUIRED',
      );
    }

    const zone = await resolveStrictZone(body.zoneId);

    // Rider KYC & onboarding validations
    let cleanedCnic: string | null = null;
    const licenceNum = (body.licenceNumber || body.licenceInfo || '').trim();
    const plateNum = (body.vehicleNumber || '').trim();
    const payoutNum = (body.payoutAccountNumber || '').trim();
    const payoutMethod = (body.payoutMethod || '').trim();

    if (body.role === 'RIDER') {
      if (body.cnic && body.cnic.trim()) {
        cleanedCnic = normalizeCnic(body.cnic);
        if (!/^\d{13}$/.test(cleanedCnic)) {
          throw new AppError(
            400,
            'CNIC must be exactly 13 digits (e.g. 35202-1234567-1)',
            'CNIC_INVALID',
          );
        }
      } else if (!testMode) {
        throw new AppError(
          400,
          '13-digit CNIC number is required for rider registration',
          'CNIC_REQUIRED',
        );
      } else {
        console.warn(`[TEST_MODE] Rider registration skipping CNIC for ${phone}`);
      }

      if (plateNum) {
        if (!isValidPlate(plateNum)) {
          throw new AppError(
            400,
            'Enter a valid vehicle plate number (e.g. LED-4821)',
            'VEHICLE_PLATE_INVALID',
          );
        }
      } else if (!testMode) {
        throw new AppError(
          400,
          'Vehicle plate number is required (e.g. LED-4821)',
          'VEHICLE_PLATE_REQUIRED',
        );
      } else {
        console.warn(`[TEST_MODE] Rider registration skipping vehicle plate for ${phone}`);
      }

      if (!licenceNum) {
        if (!testMode) {
          throw new AppError(
            400,
            'Driving licence number is required for rider registration',
            'LICENCE_REQUIRED',
          );
        }
        console.warn(`[TEST_MODE] Rider registration skipping licence number for ${phone}`);
      }

      if (!payoutNum) {
        if (!testMode) {
          throw new AppError(
            400,
            'Bank / JazzCash / Easypaisa payout account is required',
            'PAYOUT_DETAILS_REQUIRED',
          );
        }
        console.warn(`[TEST_MODE] Rider registration skipping payout details for ${phone}`);
      }

      const hasCnicFront = Boolean(files.cnicFront?.[0] || body.cnicFrontBase64?.trim());
      const hasCnicBack = Boolean(files.cnicBack?.[0] || body.cnicBackBase64?.trim());
      const hasLicencePhoto = Boolean(files.licencePhoto?.[0] || body.licencePhotoBase64?.trim());

      if (!hasCnicFront || !hasCnicBack) {
        if (!testMode) {
          throw new AppError(
            400,
            'CNIC front and back photos are required for rider registration',
            'CNIC_PHOTOS_REQUIRED',
          );
        }
        console.warn(`[TEST_MODE] Rider registration skipping CNIC photos for ${phone}`);
      }

      if (!hasLicencePhoto) {
        if (!testMode) {
          throw new AppError(
            400,
            'Driving licence photo is required for rider registration',
            'LICENCE_PHOTO_REQUIRED',
          );
        }
        console.warn(`[TEST_MODE] Rider registration skipping licence photo for ${phone}`);
      }
    }

    const existing = await prisma.user.findUnique({ where: { phone } });
    if (existing) {
      if (existing.status === UserStatus.PENDING_OTP) {
        const otp = await issueOtp(phone, OtpPurpose.REGISTER);
        res.status(200).json({
          userId: existing.id,
          role: existing.role,
          phone: existing.phone,
          status: existing.status,
          otp,
          message: 'Account exists and awaits OTP verification. New code sent.',
        });
        return;
      }
      throw new AppError(409, 'An account with this phone number already exists', 'PHONE_EXISTS');
    }

    // Save any uploaded rider KYC images via storage abstraction
    const cnicFrontPath =
      body.role === 'RIDER'
        ? await saveUploadedImage(
            'documents',
            `cnic-front-${phone}`,
            files.cnicFront?.[0],
            body.cnicFrontBase64,
          )
        : null;
    const cnicBackPath =
      body.role === 'RIDER'
        ? await saveUploadedImage(
            'documents',
            `cnic-back-${phone}`,
            files.cnicBack?.[0],
            body.cnicBackBase64,
          )
        : null;
    const licencePhotoPath =
      body.role === 'RIDER'
        ? await saveUploadedImage(
            'documents',
            `licence-${phone}`,
            files.licencePhoto?.[0],
            body.licencePhotoBase64,
          )
        : null;
    const vehiclePhotoPath =
      body.role === 'RIDER'
        ? await saveUploadedImage(
            'documents',
            `vehicle-${phone}`,
            files.vehiclePhoto?.[0],
            body.vehiclePhotoBase64,
          )
        : null;

    const passwordHash = await hashPassword(body.password);
    const defaultLat = body.pickupLat ?? zone.centerLat;
    const defaultLng = body.pickupLng ?? zone.centerLng;

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          role: body.role === 'SELLER' ? UserRole.SELLER : UserRole.RIDER,
          name: body.name,
          phone,
          passwordHash,
          status: UserStatus.PENDING_OTP,
        },
      });

      if (body.role === 'SELLER') {
        await tx.sellerProfile.create({
          data: {
            userId: created.id,
            businessName: body.businessName!,
            pickupAddress: body.pickupAddress!,
            pickupLat: defaultLat,
            pickupLng: defaultLng,
            zoneId: zone.id,
            approved: false,
          },
        });
      } else {
        await tx.riderProfile.create({
          data: {
            userId: created.id,
            vehicleType: body.vehicleType!,
            vehicleNumber: plateNum || null,
            cnic: cleanedCnic,
            cnicFrontPath,
            cnicBackPath,
            licenceInfo: licenceNum || null,
            licenceNumber: licenceNum || null,
            licencePhotoPath,
            vehiclePhotoPath,
            payoutMethod: payoutMethod || (payoutNum ? 'JazzCash' : null),
            payoutAccountTitle: body.payoutAccountTitle || body.name,
            payoutAccountNumber: payoutNum || null,
            zoneId: zone.id,
            online: false,
            approved: false,
          },
        });
        await tx.depositAccount.create({
          data: {
            riderId: created.id,
            balancePaisa: 0,
            limitPaisa: 0,
          },
        });
      }
      return created;
    });

    const otp = await issueOtp(phone, OtpPurpose.REGISTER);

    res.status(201).json({
      userId: user.id,
      role: user.role,
      phone: user.phone,
      status: user.status,
      zone: { id: zone.id, name: zone.name },
      otp,
    });
  }),
);

const otpSendSchema = z.object({
  phone: z.string().trim().refine(isValidPakistanPhone, 'Enter a valid phone number'),
  purpose: z.enum(['REGISTER', 'LOGIN', 'FORGOT_PASSWORD']).default('REGISTER'),
});

authRouter.post(
  '/otp/send',
  asyncHandler(async (req, res) => {
    const body = otpSendSchema.parse(req.body);
    const phone = normalizePhone(body.phone);
    const user = await prisma.user.findUnique({ where: { phone } });
    if (!user) {
      throw new AppError(404, 'No account found with this phone number', 'ACCOUNT_NOT_FOUND');
    }
    const otp = await issueOtp(phone, body.purpose as OtpPurpose);
    res.json({ ok: true, otp });
  }),
);

const otpVerifySchema = z.object({
  phone: z.string().trim().refine(isValidPakistanPhone, 'Enter a valid phone number'),
  code: z.string().trim().min(4).max(6),
  purpose: z.enum(['REGISTER', 'LOGIN', 'FORGOT_PASSWORD']).default('REGISTER'),
});

authRouter.post(
  '/otp/verify',
  asyncHandler(async (req, res) => {
    const body = otpVerifySchema.parse(req.body);
    const phone = normalizePhone(body.phone);

    await verifyOtpCode(phone, body.code, body.purpose as OtpPurpose);

    const user = await prisma.user.findUnique({
      where: { phone },
      include: {
        sellerProfile: { include: { zone: true } },
        riderProfile: { include: { zone: true } },
      },
    });
    if (!user) {
      throw new AppError(404, 'Account not found', 'ACCOUNT_NOT_FOUND');
    }

    const activated =
      user.status === UserStatus.PENDING_OTP
        ? await prisma.user.update({
            where: { id: user.id },
            data: { status: UserStatus.ACTIVE },
            include: {
              sellerProfile: { include: { zone: true } },
              riderProfile: { include: { zone: true } },
            },
          })
        : user;

    const tokens = await issueSessionTokens(activated);
    emitAccountUpdated(activated.id, { status: activated.status });

    res.json({
      verified: true,
      user: sanitizeUser(activated),
      ...tokens,
    });
  }),
);

const loginSchema = z.object({
  phone: z.string().trim().min(7, 'Enter your phone number'),
  password: z.string().min(1, 'Enter your password'),
  role: z.enum(['SELLER', 'RIDER', 'ADMIN']).optional(),
});

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);
    const phone = normalizePhone(body.phone);

    const user = await prisma.user.findUnique({
      where: { phone },
      include: {
        sellerProfile: { include: { zone: true } },
        riderProfile: { include: { zone: true } },
      },
    });
    if (!user) {
      throw new AppError(401, 'Invalid phone number or password', 'INVALID_CREDENTIALS');
    }

    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, 'Invalid phone number or password', 'INVALID_CREDENTIALS');
    }

    if (body.role && user.role !== body.role) {
      throw new AppError(
        403,
        `This phone is registered as a ${user.role.toLowerCase()} account`,
        'ROLE_MISMATCH',
      );
    }

    if (user.status === UserStatus.SUSPENDED) {
      throw new AppError(403, 'This account has been suspended', 'ACCOUNT_SUSPENDED');
    }
    if (user.status === UserStatus.PENDING_OTP) {
      const otp = await issueOtp(phone, OtpPurpose.REGISTER);
      res.status(403).json({
        error: 'Phone verification required before signing in',
        code: 'OTP_REQUIRED',
        phone: user.phone,
        otp,
      });
      return;
    }

    const tokens = await issueSessionTokens(user);
    res.json({
      user: sanitizeUser(user),
      ...tokens,
    });
  }),
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const { refreshToken } = z
      .object({ refreshToken: z.string().min(10) })
      .parse(req.body);

    const decoded = verifyRefreshToken(refreshToken);
    const tokenHash = sha256(refreshToken);
    const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!stored || stored.revokedAt || stored.expiresAt.getTime() < Date.now()) {
      throw new AppError(401, 'Refresh token is invalid or expired', 'INVALID_REFRESH_TOKEN');
    }

    const user = await prisma.user.findUnique({ where: { id: decoded.sub } });
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new AppError(401, 'Account unavailable', 'UNAUTHORIZED');
    }

    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const tokens = await issueSessionTokens(user);
    res.json(tokens);
  }),
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const refreshToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
    if (refreshToken) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: sha256(refreshToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    res.json({ ok: true });
  }),
);

const forgotSchema = z.object({
  phone: z.string().trim().refine(isValidPakistanPhone, 'Enter a valid phone number'),
  code: z.string().trim().min(4).max(6).optional(),
  newPassword: z.string().min(6).max(128).optional(),
});

authRouter.post(
  '/forgot-password',
  asyncHandler(async (req, res) => {
    const body = forgotSchema.parse(req.body);
    const phone = normalizePhone(body.phone);
    const user = await prisma.user.findUnique({ where: { phone } });
    if (!user) {
      throw new AppError(404, 'No account found with this phone number', 'ACCOUNT_NOT_FOUND');
    }

    if (!body.code) {
      const otp = await issueOtp(phone, OtpPurpose.FORGOT_PASSWORD);
      res.json({ step: 'OTP_SENT', otp });
      return;
    }

    if (!body.newPassword) {
      throw new AppError(400, 'Enter a new password (min 6 characters)', 'PASSWORD_REQUIRED');
    }

    await verifyOtpCode(phone, body.code, OtpPurpose.FORGOT_PASSWORD);
    const passwordHash = await hashPassword(body.newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });
    await prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    res.json({ step: 'PASSWORD_RESET', message: 'Password updated. Sign in with your new password.' });
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.user!.id },
      include: {
        sellerProfile: { include: { zone: true } },
        riderProfile: { include: { zone: true } },
      },
    });
    res.json({
      user: sanitizeUser(user),
      testMode: isTestMode(),
    });
  }),
);

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  businessName: z.string().trim().min(2).max(120).optional(),
  pickupAddress: z.string().trim().min(4).max(240).optional(),
  pickupLat: z.number().min(-90).max(90).optional(),
  pickupLng: z.number().min(-180).max(180).optional(),
  payoutMethod: z.string().trim().max(40).optional(),
  payoutAccountTitle: z.string().trim().max(120).optional(),
  payoutAccountNumber: z.string().trim().max(60).optional(),
  vehicleType: z.string().trim().max(60).optional(),
  vehicleNumber: z.string().trim().max(40).optional(),
  cnic: z.string().trim().max(30).optional(),
  licenceNumber: z.string().trim().max(60).optional(),
  licenceInfo: z.string().trim().max(60).optional(),
  zoneId: z.string().trim().optional(),
});

authRouter.patch(
  '/profile',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = updateProfileSchema.parse(req.body);
    let resolvedZoneId: string | undefined;
    let resolvedZoneCenter: { lat: number; lng: number } | undefined;
    if (body.zoneId) {
      const zObj = await resolveStrictZone(body.zoneId);
      resolvedZoneId = zObj.id;
      resolvedZoneCenter = { lat: zObj.centerLat, lng: zObj.centerLng };
    }

    if (body.name) {
      await prisma.user.update({
        where: { id: req.user!.id },
        data: { name: body.name },
      });
    }

    if (req.user!.role === UserRole.SELLER) {
      await prisma.sellerProfile.update({
        where: { userId: req.user!.id },
        data: {
          ...(body.businessName ? { businessName: body.businessName } : {}),
          ...(body.pickupAddress ? { pickupAddress: body.pickupAddress } : {}),
          ...(body.pickupLat !== undefined
            ? { pickupLat: body.pickupLat }
            : resolvedZoneCenter
              ? { pickupLat: resolvedZoneCenter.lat }
              : {}),
          ...(body.pickupLng !== undefined
            ? { pickupLng: body.pickupLng }
            : resolvedZoneCenter
              ? { pickupLng: resolvedZoneCenter.lng }
              : {}),
          ...(body.payoutMethod !== undefined ? { payoutMethod: body.payoutMethod } : {}),
          ...(body.payoutAccountTitle !== undefined ? { payoutAccountTitle: body.payoutAccountTitle } : {}),
          ...(body.payoutAccountNumber !== undefined ? { payoutAccountNumber: body.payoutAccountNumber } : {}),
          ...(resolvedZoneId ? { zoneId: resolvedZoneId } : {}),
        },
      });
    } else if (req.user!.role === UserRole.RIDER) {
      if (body.cnic && !/^\d{13}$/.test(normalizeCnic(body.cnic))) {
        throw new AppError(400, 'CNIC must be 13 digits', 'CNIC_INVALID');
      }
      if (body.vehicleNumber && !isValidPlate(body.vehicleNumber)) {
        throw new AppError(400, 'Enter a valid vehicle plate (e.g. LED-4821)', 'VEHICLE_PLATE_INVALID');
      }
      const lic = body.licenceNumber ?? body.licenceInfo;
      await prisma.riderProfile.update({
        where: { userId: req.user!.id },
        data: {
          ...(body.vehicleType ? { vehicleType: body.vehicleType } : {}),
          ...(body.vehicleNumber !== undefined ? { vehicleNumber: body.vehicleNumber } : {}),
          ...(body.cnic !== undefined ? { cnic: normalizeCnic(body.cnic) } : {}),
          ...(lic !== undefined ? { licenceInfo: lic, licenceNumber: lic } : {}),
          ...(body.payoutMethod !== undefined ? { payoutMethod: body.payoutMethod } : {}),
          ...(body.payoutAccountTitle !== undefined ? { payoutAccountTitle: body.payoutAccountTitle } : {}),
          ...(body.payoutAccountNumber !== undefined ? { payoutAccountNumber: body.payoutAccountNumber } : {}),
          ...(resolvedZoneId ? { zoneId: resolvedZoneId } : {}),
        },
      });

      if (resolvedZoneId) {
        await offerWaitingBatchesForRider(req.user!.id).catch(() => undefined);
      }
    }

    const updated = await prisma.user.findUniqueOrThrow({
      where: { id: req.user!.id },
      include: {
        sellerProfile: { include: { zone: true } },
        riderProfile: { include: { zone: true } },
      },
    });
    emitAccountUpdated(updated.id, { zoneUpdated: Boolean(resolvedZoneId) });
    res.json({ user: sanitizeUser(updated) });
  }),
);

function sanitizeUser<
  T extends {
    id: string;
    role: UserRole;
    name: string;
    phone: string;
    status: UserStatus;
    createdAt: Date;
    sellerProfile?: unknown;
    riderProfile?: Record<string, unknown> | null;
  },
>(user: T) {
  const rp = user.riderProfile as Record<string, unknown> | null | undefined;
  return {
    id: user.id,
    role: user.role,
    name: user.name,
    phone: user.phone,
    status: user.status,
    createdAt: user.createdAt,
    sellerProfile: user.sellerProfile ?? null,
    riderProfile: rp
      ? {
          ...rp,
          hasCnicFront: Boolean(rp.cnicFrontPath),
          hasCnicBack: Boolean(rp.cnicBackPath),
          hasLicencePhoto: Boolean(rp.licencePhotoPath),
          hasVehiclePhoto: Boolean(rp.vehiclePhotoPath),
          cnicFrontPath: undefined,
          cnicBackPath: undefined,
          licencePhotoPath: undefined,
          vehiclePhotoPath: undefined,
        }
      : null,
  };
}
