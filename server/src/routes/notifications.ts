import { Router } from 'express';
import { prisma } from '../index.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler, ok, fail } from '../config/response.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

router.get('/', asyncHandler(async (req: AuthRequest, res) => {
  const { unreadOnly, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = { userId: req.user!.id };
  if (unreadOnly === 'true') where.read = false;

  const [notifications, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({ where, skip, take: Number(limit), orderBy: { createdAt: 'desc' } }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId: req.user!.id, read: false } }),
  ]);

  res.json(ok({ notifications, total, unreadCount }));
}));

router.put('/:id/read', asyncHandler(async (req: AuthRequest, res) => {
  const notif = await prisma.notification.findFirst({ where: { id: req.params.id, userId: req.user!.id } });
  if (!notif) return res.status(404).json(fail('Notification not found', 'NOT_FOUND'));
  await prisma.notification.update({ where: { id: notif.id }, data: { read: true, readAt: new Date() } });
  res.json(ok(null));
}));

router.put('/read-all', asyncHandler(async (req: AuthRequest, res) => {
  await prisma.notification.updateMany({
    where: { userId: req.user!.id, read: false },
    data: { read: true, readAt: new Date() },
  });
  res.json(ok(null));
}));

export default router;
