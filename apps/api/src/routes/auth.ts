import { Router } from 'express';
import { OtpPurpose, UserRole, UserStatus } from '@prisma/client';
import { z } from 'zod';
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
import { resolveZoneForPoint } from '../lib/geo';
import { computeRiderLimit } from '../lib/ledger';

export const authRouter = Router();

const registerSchema = z.object({
  role: z.enum(['SELLER', 'RIDER']),
  name: z.string().trim().min(2, 'Enter your full name').max(120),
  phone: z
    .string()
    .trim()
    .refine(isValidPakistanPhone, 'Enter a valid Pakistani phone number (03XX-XXXXXXX)'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  // Seller fields
  businessName: z.string().trim().min(2).max(120).optional(),
  pickupAddress: z.string().trim().min(4).max(240).optional(),
  pickupLat: z.number().min(-90).max(90).optional(),
  pickupLng: z.number().min(-180).max(180).optional(),
  // Rider fields
  vehicleType: z.string().trim().min(2).max(60).optional(),
  vehicleNumber: z.string().trim().max(40).optional(),
  cnic: z.string().trim().max(30).optional(),
  licenceInfo: z.string().trim().max(60).optional(),
  zoneId: z.string().trim().optional(),
});

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const body = registerSchema.parse(req.body);
    const phone = normalizePhone(body.phone);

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

    const passwordHash = await hashPassword(body.password);
    const defaultLat = body.pickupLat ?? 31.5101;
    const defaultLng = body.pickupLng ?? 74.344;
    const zone = await resolveZoneForPoint(
      { lat: defaultLat, lng: defaultLng },
      body.zoneId,
    );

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
            vehicleNumber: body.vehicleNumber || null,
            cnic: body.cnic || null,
            licenceInfo: body.licenceInfo || null,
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
    const depositLimit =
      user.role === UserRole.RIDER ? await computeRiderLimit(user.id) : null;
    res.json({
      user: sanitizeUser(user),
      ...(depositLimit ? { depositLimit } : {}),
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
  licenceInfo: z.string().trim().max(60).optional(),
  zoneId: z.string().trim().optional(),
});

authRouter.patch(
  '/profile',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = updateProfileSchema.parse(req.body);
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
          ...(body.pickupLat !== undefined ? { pickupLat: body.pickupLat } : {}),
          ...(body.pickupLng !== undefined ? { pickupLng: body.pickupLng } : {}),
          ...(body.payoutMethod !== undefined ? { payoutMethod: body.payoutMethod } : {}),
          ...(body.payoutAccountTitle !== undefined ? { payoutAccountTitle: body.payoutAccountTitle } : {}),
          ...(body.payoutAccountNumber !== undefined ? { payoutAccountNumber: body.payoutAccountNumber } : {}),
          ...(body.zoneId ? { zoneId: body.zoneId } : {}),
        },
      });
    } else if (req.user!.role === UserRole.RIDER) {
      await prisma.riderProfile.update({
        where: { userId: req.user!.id },
        data: {
          ...(body.vehicleType ? { vehicleType: body.vehicleType } : {}),
          ...(body.vehicleNumber !== undefined ? { vehicleNumber: body.vehicleNumber } : {}),
          ...(body.cnic !== undefined ? { cnic: body.cnic } : {}),
          ...(body.licenceInfo !== undefined ? { licenceInfo: body.licenceInfo } : {}),
          ...(body.zoneId ? { zoneId: body.zoneId } : {}),
        },
      });
    }

    const updated = await prisma.user.findUniqueOrThrow({
      where: { id: req.user!.id },
      include: {
        sellerProfile: { include: { zone: true } },
        riderProfile: { include: { zone: true } },
      },
    });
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
    riderProfile?: unknown;
  },
>(user: T) {
  return {
    id: user.id,
    role: user.role,
    name: user.name,
    phone: user.phone,
    status: user.status,
    createdAt: user.createdAt,
    sellerProfile: user.sellerProfile ?? null,
    riderProfile: user.riderProfile ?? null,
  };
}
