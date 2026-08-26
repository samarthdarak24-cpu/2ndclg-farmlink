import { Router } from 'express';
import { prisma } from '../index.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler, ok } from '../config/response.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/produce - list with filters (public to some extent)
router.get('/', asyncHandler(async (req: AuthRequest, res) => {
  const { status, crop, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = {};
  if (status) where.status = status;
  if (crop) where.cropName = { contains: String(crop), mode: 'insensitive' };

  const [produce, total] = await Promise.all([
    prisma.produce.findMany({
      where,
      skip,
      take: Number(limit),
      orderBy: { createdAt: 'desc' },
      include: {
        farmer: { select: { id: true, code: true, village: true, state: true, verificationStatus: true } },
        crop: { select: { id: true, name: true, category: true } },
      },
    }),
    prisma.produce.count({ where }),
  ]);

  res.json(ok({ produce, total }));
}));

// GET /api/produce/:id
router.get('/:id', asyncHandler(async (req: AuthRequest, res) => {
  const produce = await prisma.produce.findUnique({
    where: { id: req.params.id },
    include: {
      farmer: true,
      crop: true,
      qualityChecks: { orderBy: { createdAt: 'desc' }, take: 5 },
      orderItems: { include: { order: { select: { id: true, status: true, buyerId: true } } } },
    },
  });
  if (!produce) return res.status(404).json({ success: false, message: 'Not found' });
  res.json(ok(produce));
}));

export default router;
