import { Router } from 'express';
import { prisma } from '../index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler, ok } from '../config/response.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);
router.use(requireRole('ADMIN'));

// GET /api/admin/overview
router.get('/overview', asyncHandler(async (req: AuthRequest, res) => {
  const [users, farmers, fpos, buyers, orders, payments, produce] = await Promise.all([
    prisma.user.count(),
    prisma.farmerProfile.count(),
    prisma.fpo.count(),
    prisma.buyerProfile.count(),
    prisma.order.count(),
    prisma.payment.findMany(),
    prisma.produce.findMany(),
  ]);

  const totalGMV = payments.filter((p) => p.status === 'PAID').reduce((s, p) => s + p.amount, 0);
  const pendingPayments = payments.filter((p) => p.status === 'PENDING').length;
  const activeListings = produce.filter((p) => p.status === 'ACTIVE').length;

  res.json(ok({
    totalUsers: users,
    totalFarmers: farmers,
    totalFpos: fpos,
    totalBuyers: buyers,
    totalOrders: orders,
    totalGMV,
    pendingPayments,
    activeListings,
  }));
}));

// GET /api/admin/users
router.get('/users', asyncHandler(async (req: AuthRequest, res) => {
  const { role, status, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = {};
  if (role) where.role = role;
  if (status) where.status = status;

  const [users, total] = await Promise.all([
    prisma.user.findMany({ where, skip, take: Number(limit), orderBy: { createdAt: 'desc' }, select: { id: true, name: true, email: true, phone: true, role: true, status: true, createdAt: true } }),
    prisma.user.count({ where }),
  ]);

  res.json(ok({ users, total }));
}));

// PUT /api/admin/users/:id/status
router.put('/users/:id/status', asyncHandler(async (req: AuthRequest, res) => {
  const { status } = req.body;
  const user = await prisma.user.update({ where: { id: req.params.id }, data: { status }, select: { id: true, status: true } });
  res.json(ok(user));
}));

// GET /api/admin/orders
router.get('/orders', asyncHandler(async (req: AuthRequest, res) => {
  const { status, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = {};
  if (status) where.status = status;

  const [orders, total] = await Promise.all([
    prisma.order.findMany({ where, skip, take: Number(limit), orderBy: { createdAt: 'desc' }, include: { buyer: { select: { name: true } }, seller: { select: { name: true } } } }),
    prisma.order.count({ where }),
  ]);

  res.json(ok({ orders, total }));
}));

// GET /api/admin/payments
router.get('/payments', asyncHandler(async (req: AuthRequest, res) => {
  const { status, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = {};
  if (status) where.status = status;

  const [payments, total] = await Promise.all([
    prisma.payment.findMany({ where, skip, take: Number(limit), orderBy: { createdAt: 'desc' }, include: { buyer: { select: { name: true } }, seller: { select: { name: true } }, order: true } }),
    prisma.payment.count({ where }),
  ]);

  res.json(ok({ payments, total }));
}));

// GET /api/admin/verify/farmers
router.get('/verify/farmers', asyncHandler(async (req: AuthRequest, res) => {
  const farmers = await prisma.farmerProfile.findMany({
    where: { verificationStatus: 'PENDING' },
    include: { user: { select: { name: true, email: true, phone: true } } },
    orderBy: { createdAt: 'asc' },
  });
  res.json(ok(farmers));
}));

// POST /api/admin/verify/farmers/:id
router.post('/verify/farmers/:id', asyncHandler(async (req: AuthRequest, res) => {
  const { action } = req.body; // 'approve' or 'reject'
  const profile = await prisma.farmerProfile.findUnique({ where: { id: req.params.id } });
  if (!profile) return res.status(404).json({ success: false, message: 'Not found' });

  const newStatus = action === 'approve' ? 'VERIFIED' : 'REJECTED';
  await prisma.$transaction([
    prisma.farmerProfile.update({ where: { id: profile.id }, data: { verificationStatus: newStatus, verifiedAt: new Date() } }),
    prisma.user.update({ where: { id: profile.userId }, data: { status: action === 'approve' ? 'ACTIVE' : 'SUSPENDED' } }),
    prisma.notification.create({
      data: {
        userId: profile.userId,
        type: 'SYSTEM',
        title: action === 'approve' ? 'Account Verified' : 'Verification Rejected',
        message: action === 'approve' ? 'Your account has been verified. You can now access all features.' : 'Your verification was rejected. Please contact support.',
      },
    }),
  ]);

  res.json(ok(null, `Farmer ${action === 'approve' ? 'approved' : 'rejected'}`));
}));

// GET /api/admin/schemes
router.get('/schemes', asyncHandler(async (req: AuthRequest, res) => {
  const schemes = await prisma.governmentScheme.findMany({ orderBy: { name: 'asc' } });
  res.json(ok(schemes));
}));

// POST /api/admin/schemes
router.post('/schemes', asyncHandler(async (req: AuthRequest, res) => {
  const scheme = await prisma.governmentScheme.create({ data: req.body });
  res.status(201).json(ok(scheme));
}));

export default router;
