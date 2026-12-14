import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { UserRole, UserStatus } from '@prisma/client';
import { config } from '../config';
import { prisma } from './prisma';
import { AppError } from './errors';

export interface AuthUser {
  id: string;
  role: UserRole;
  phone: string;
  name: string;
  status: UserStatus;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('92') && digits.length === 12) {
    return '0' + digits.slice(2);
  }
  return digits;
}

export function isValidPakistanPhone(raw: string): boolean {
  const n = normalizePhone(raw);
  return /^03\d{9}$/.test(n);
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signAccessToken(user: Pick<AuthUser, 'id' | 'role' | 'phone'>): string {
  return jwt.sign(
    { sub: user.id, role: user.role, phone: user.phone, typ: 'access' },
    config.jwtAccessSecret,
    { expiresIn: config.jwtAccessTtl as SignOptions['expiresIn'] },
  );
}

export function signRefreshToken(user: Pick<AuthUser, 'id' | 'role'>): string {
  return jwt.sign(
    { sub: user.id, role: user.role, typ: 'refresh', jti: crypto.randomUUID() },
    config.jwtRefreshSecret,
    { expiresIn: config.jwtRefreshTtl as SignOptions['expiresIn'] },
  );
}

export function verifyAccessToken(token: string): { sub: string; role: UserRole; phone: string } {
  const payload = jwt.verify(token, config.jwtAccessSecret) as {
    sub?: string;
    role?: UserRole;
    phone?: string;
    typ?: string;
  };
  if (!payload.sub || !payload.role || payload.typ !== 'access') {
    throw new AppError(401, 'Invalid access token', 'INVALID_TOKEN');
  }
  return { sub: payload.sub, role: payload.role, phone: payload.phone || '' };
}

export function verifyRefreshToken(token: string): { sub: string; role: UserRole } {
  const payload = jwt.verify(token, config.jwtRefreshSecret) as {
    sub?: string;
    role?: UserRole;
    typ?: string;
  };
  if (!payload.sub || !payload.role || payload.typ !== 'refresh') {
    throw new AppError(401, 'Invalid refresh token', 'INVALID_REFRESH_TOKEN');
  }
  return { sub: payload.sub, role: payload.role };
}

export async function issueSessionTokens(user: Pick<AuthUser, 'id' | 'role' | 'phone'>) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(refreshToken),
      expiresAt,
    },
  });
  return { accessToken, refreshToken };
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    let decoded: { sub: string; role: UserRole; phone: string };
    try {
      decoded = verifyAccessToken(token);
    } catch {
      throw new AppError(401, 'Invalid or expired access token', 'UNAUTHORIZED');
    }
    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: { id: true, role: true, phone: true, name: true, status: true },
    });
    if (!user) {
      throw new AppError(401, 'Account not found', 'UNAUTHORIZED');
    }
    if (user.status === UserStatus.SUSPENDED) {
      throw new AppError(403, 'Account is suspended', 'ACCOUNT_SUSPENDED');
    }
    if (user.status === UserStatus.PENDING_OTP) {
      throw new AppError(403, 'Verify your phone number with OTP first', 'OTP_REQUIRED');
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          `Access restricted to ${roles.join(' or ')} accounts`,
          'FORBIDDEN_ROLE',
        ),
      );
      return;
    }
    next();
  };
}
