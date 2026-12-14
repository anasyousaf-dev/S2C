import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError, asyncHandler } from '../lib/errors';
import { requireAuth } from '../lib/auth';
import { storage } from '../lib/storage';
import { mimeForPath } from '../lib/uploads';

export const filesRouter = Router();

filesRouter.use(requireAuth);

/**
 * Authenticated access to rider KYC documents (CNIC front/back, licence, vehicle).
 * Accessible ONLY to the owning rider or an ADMIN — never public URLs.
 */
filesRouter.get(
  '/rider-doc/:riderId/:docType',
  asyncHandler(async (req, res) => {
    const riderId = String(req.params.riderId);
    const docType = String(req.params.docType).toLowerCase();

    if (req.user!.role !== UserRole.ADMIN && req.user!.id !== riderId) {
      throw new AppError(
        403,
        'Only the rider or an S2C admin can view verification documents',
        'FORBIDDEN_DOCUMENT_ACCESS',
      );
    }

    const profile = await prisma.riderProfile.findUnique({
      where: { userId: riderId },
    });
    if (!profile) {
      throw new AppError(404, 'Rider profile not found', 'RIDER_NOT_FOUND');
    }

    const pathMap: Record<string, string | null> = {
      'cnic-front': profile.cnicFrontPath,
      'cnic-back': profile.cnicBackPath,
      licence: profile.licencePhotoPath,
      vehicle: profile.vehiclePhotoPath,
    };

    const filePath = pathMap[docType];
    if (!filePath || !(await storage.exists(filePath))) {
      throw new AppError(404, 'Document photo not uploaded', 'DOCUMENT_NOT_FOUND');
    }

    const buffer = await storage.readBuffer(filePath);
    res.setHeader('Content-Type', mimeForPath(filePath));
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.send(buffer);
  }),
);

/**
 * Authenticated access to stop delivery/failed-attempt proof photos.
 * Accessible ONLY to ADMIN, the batch rider, or the order seller.
 */
filesRouter.get(
  '/proof/:stopId',
  asyncHandler(async (req, res) => {
    const stopId = String(req.params.stopId);
    const stop = await prisma.batchStop.findUnique({
      where: { id: stopId },
      include: { batch: true, order: true },
    });
    if (!stop) {
      throw new AppError(404, 'Stop not found', 'STOP_NOT_FOUND');
    }

    const allowed =
      req.user!.role === UserRole.ADMIN ||
      req.user!.id === stop.batch.riderId ||
      req.user!.id === stop.order.sellerId;
    if (!allowed) {
      throw new AppError(403, 'Not authorized to view this proof photo', 'FORBIDDEN_PROOF_ACCESS');
    }

    if (!stop.proofPhotoPath || !(await storage.exists(stop.proofPhotoPath))) {
      throw new AppError(404, 'Proof photo not found', 'PROOF_NOT_FOUND');
    }

    const buffer = await storage.readBuffer(stop.proofPhotoPath);
    res.setHeader('Content-Type', mimeForPath(stop.proofPhotoPath));
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.send(buffer);
  }),
);
