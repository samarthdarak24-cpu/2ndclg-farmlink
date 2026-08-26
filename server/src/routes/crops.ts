import { Router } from 'express';
import { prisma } from '../index.js';
import { asyncHandler, ok } from '../config/response.js';

const router = Router();

router.get('/', asyncHandler(async (_req, res) => {
  const crops = await prisma.crop.findMany({
    orderBy: { name: 'asc' },
    select: { id: true, name: true, category: true },
  });
  res.json(ok(crops));
}));

export default router;
