import { Router } from 'express';
import { prisma } from '../index.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler, ok } from '../config/response.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

router.get('/', asyncHandler(async (req: AuthRequest, res) => {
  const { state, crop, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = { isActive: true };

  if (state && state !== 'All') {
    where.OR = [{ state: state as string }, { state: null }];
  }
  if (crop && crop !== 'All') {
    where.OR = [{ crop: crop as string }, { crop: null }];
  }

  const [schemes, total] = await Promise.all([
    prisma.governmentScheme.findMany({
      where,
      skip,
      take: Number(limit),
      orderBy: { name: 'asc' },
    }),
    prisma.governmentScheme.count({ where }),
  ]);

  res.json(ok({ schemes, total }));
}));

router.get('/:id', asyncHandler(async (req: AuthRequest, res) => {
  const scheme = await prisma.governmentScheme.findUnique({ where: { id: req.params.id } });
  if (!scheme) return res.status(404).json({ success: false, message: 'Scheme not found' });
  res.json(ok(scheme));
}));

export default router;
