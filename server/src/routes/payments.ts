import { Router } from 'express';
import { prisma } from '../index.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler, ok, fail } from '../config/response.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/payments
router.get('/', asyncHandler(async (req: AuthRequest, res) => {
  const { status, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = {
    OR: [{ buyerId: req.user!.id }, { sellerId: req.user!.id }],
  };
  if (status) where.status = status;

  const [payments, total] = await Promise.all([
    prisma.payment.findMany({
      where,
      skip,
      take: Number(limit),
      orderBy: { createdAt: 'desc' },
      include: {
        order: { select: { id: true, status: true } },
        buyer: { select: { id: true, name: true } },
        seller: { select: { id: true, name: true } },
      },
    }),
    prisma.payment.count({ where }),
  ]);

  res.json(ok({ payments, total }));
}));

// GET /api/payments/:id
router.get('/:id', asyncHandler(async (req: AuthRequest, res) => {
  const payment = await prisma.payment.findFirst({
    where: { id: req.params.id, OR: [{ buyerId: req.user!.id }, { sellerId: req.user!.id }] },
    include: { order: true, buyer: { select: { id: true, name: true, email: true } }, seller: { select: { id: true, name: true, email: true } } },
  });
  if (!payment) return res.status(404).json(fail('Payment not found', 'NOT_FOUND'));
  res.json(ok(payment));
}));

// POST /api/payments/:id/initiate - buyer initiates payment
router.post('/:id/initiate', asyncHandler(async (req: AuthRequest, res) => {
  const payment = await prisma.payment.findFirst({
    where: { id: req.params.id, buyerId: req.user!.id },
  });
  if (!payment) return res.status(404).json(fail('Payment not found', 'NOT_FOUND'));
  if (payment.status !== 'PENDING') return res.status(400).json(fail('Payment not in pending status', 'INVALID_STATUS'));

  // In production, this would call the payment gateway (Razorpay, etc.)
  // For now, simulate processing
  await prisma.payment.update({
    where: { id: payment.id },
    data: { status: 'PROCESSING', method: req.body.method || 'UPI' },
  });

  // Simulate gateway callback after 1 second
  setTimeout(async () => {
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: 'PAID', paidAt: new Date(), gatewayTxnId: `TXN-${Date.now()}` },
    });
    await prisma.notification.create({
      data: {
        userId: payment.sellerId,
        type: 'PAYMENT_RECEIVED',
        title: 'Payment Received',
        message: `Payment of ₹${payment.amount.toLocaleString()} received for order ${payment.orderId}.`,
      },
    });
  }, 1000);

  res.json(ok(null, 'Payment initiated'));
}));

export default router;
