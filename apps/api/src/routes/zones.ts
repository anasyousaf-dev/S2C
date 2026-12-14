import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/errors';

export const zonesRouter = Router();

zonesRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const zones = await prisma.zone.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
    });
    res.json({ zones });
  }),
);
