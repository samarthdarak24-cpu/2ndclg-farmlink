import { Router } from 'express';
import { prisma } from '../index.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler, ok, fail } from '../config/response.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// All routes require BUYER role
router.use((req: AuthRequest, _res, next) => {
  if (req.user!.role !== 'BUYER') return _res.status(403).json(fail('Buyer access required', 'FORBIDDEN'));
  next();
});

// GET /api/buyer/profile
router.get('/profile', asyncHandler(async (req: AuthRequest, res) => {
  const profile = await prisma.buyerProfile.findUnique({
    where: { userId: req.user!.id },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, status: true } },
    },
  });
  if (!profile) return res.status(404).json(fail('Buyer profile not found', 'NOT_FOUND'));
  res.json(ok(profile));
}));

// PUT /api/buyer/profile
router.put('/profile', asyncHandler(async (req: AuthRequest, res) => {
  const { businessName, businessType, gstin, address, district, state, pincode } = req.body;
  const existing = await prisma.buyerProfile.findUnique({ where: { userId: req.user!.id } });
  let profile;
  if (existing) {
    profile = await prisma.buyerProfile.update({
      where: { userId: req.user!.id },
      data: { businessName, businessType, gstin, address, district, state, pincode },
    });
  } else {
    profile = await prisma.buyerProfile.create({
      data: { userId: req.user!.id, businessName, businessType, gstin, address, district, state, pincode },
    });
  }
  res.json(ok(profile, 'Profile updated'));
}));

// GET /api/buyer/marketplace - browse available produce
router.get('/marketplace', asyncHandler(async (req: AuthRequest, res) => {
  const { crop, location, minQty, maxPrice, quality, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);

  const where: any = { status: 'ACTIVE', availableQuantity: { gt: 0 } };
  if (crop) where.cropName = { contains: String(crop), mode: 'insensitive' };
  if (location) where.location = { contains: String(location), mode: 'insensitive' };
  if (minQty) where.availableQuantity = { ...where.availableQuantity, gte: Number(minQty) };
  if (maxPrice) where.expectedPrice = { lte: Number(maxPrice) };

  const [produce, total] = await Promise.all([
    prisma.produce.findMany({
      where,
      skip,
      take: Number(limit),
      orderBy: { publishedAt: 'desc' },
      include: {
        farmer: {
          include: {
            user: { select: { id: true, name: true } },
          },
        },
        farm: { select: { location: true, village: true, district: true } },
        qualityChecks: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    }),
    prisma.produce.count({ where }),
  ]);

  const listings = produce.map((p) => ({
    id: p.id,
    cropName: p.cropName,
    variety: p.variety,
    quantity: p.quantity,
    availableQuantity: p.availableQuantity,
    qualityGrade: p.qualityGrade,
    qualityScore: p.qualityScore,
    expectedPrice: p.expectedPrice,
    minimumPrice: p.minimumPrice,
    harvestDate: p.harvestDate,
    location: p.location,
    images: p.images,
    farmerId: p.farmerId,
    farmerName: p.farmer.user.name,
    farmLocation: p.farm ? `${p.farm.village || ''}, ${p.farm.district || ''}`.trim() : p.location,
    latestQuality: p.qualityChecks[0] || null,
    hasTraceability: true,
  }));

  res.json(ok({ listings, total, page: Number(page), limit: Number(limit) }));
}));

// GET /api/buyer/marketplace/:id
router.get('/marketplace/:id', asyncHandler(async (req: AuthRequest, res) => {
  const produce = await prisma.produce.findUnique({
    where: { id: req.params.id },
    include: {
      farmer: { include: { user: { select: { id: true, name: true, email: true, phone: true } } } },
      farm: { select: { location: true, village: true, district: true, state: true } },
      qualityChecks: { orderBy: { createdAt: 'desc' }, take: 3 },
      traceabilityBatches: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });
  if (!produce) return res.status(404).json(fail('Produce not found', 'NOT_FOUND'));
  res.json(ok(produce));
}));

// GET /api/buyer/orders - buyer's own orders
router.get('/orders', asyncHandler(async (req: AuthRequest, res) => {
  const { status, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);

  const where: any = { buyerId: req.user!.id };
  if (status) where.status = status;

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      skip,
      take: Number(limit),
      orderBy: { createdAt: 'desc' },
      include: {
        items: { include: { produce: { select: { cropName: true, images: true } } } },
        seller: { select: { id: true, name: true } },
        shipment: { include: { events: true } },
        payments: true,
      },
    }),
    prisma.order.count({ where }),
  ]);

  res.json(ok({ orders, total, page: Number(page), limit: Number(limit) }));
}));

// GET /api/buyer/orders/:id
router.get('/orders/:id', asyncHandler(async (req: AuthRequest, res) => {
  const order = await prisma.order.findFirst({
    where: { id: req.params.id, buyerId: req.user!.id },
    include: {
      items: { include: { produce: true } },
      seller: { select: { id: true, name: true, email: true, phone: true } },
      statusHistory: { orderBy: { createdAt: 'asc' } },
      shipment: { include: { events: true } },
      payments: true,
    },
  });
  if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));
  res.json(ok(order));
}));

// POST /api/buyer/orders - place order (uses existing /api/orders which handles this)
router.post('/orders', asyncHandler(async (req: AuthRequest, res) => {
  // Proxy to the main orders route handler - this is just for the buyer-specific path
  const { produceId, quantity, deliveryLocation, deliveryAddress, notes } = req.body;

  const produce = await prisma.produce.findUnique({
    where: { id: produceId },
    include: { farmer: true },
  });
  if (!produce) return res.status(404).json(fail('Produce not found', 'NOT_FOUND'));
  if (produce.availableQuantity < quantity) {
    return res.status(400).json(fail(`Only ${produce.availableQuantity} KG available`, 'INSUFFICIENT_INVENTORY'));
  }

  const pricePerUnit = produce.expectedPrice || 0;
  const subtotal = quantity * pricePerUnit;

  const order = await prisma.$transaction(async (tx) => {
    await tx.produce.update({
      where: { id: produceId },
      data: { availableQuantity: { decrement: quantity }, status: produce.availableQuantity - quantity <= 0 ? 'SOLD_OUT' : 'RESERVED' },
    });

    const o = await tx.order.create({
      data: {
        buyerId: req.user!.id,
        sellerId: produce.farmerId,
        sellerType: 'FARMER',
        fpoId: produce.fpoId || undefined,
        totalAmount: subtotal,
        deliveryLocation,
        deliveryAddress,
        notes,
        items: {
          create: { produceId, quantity, pricePerUnit, subtotal },
        },
        statusHistory: {
          create: { toStatus: 'PENDING', note: 'Order placed by buyer' },
        },
      },
      include: { items: { include: { produce: true } } },
    });

    await tx.payment.create({
      data: {
        orderId: o.id,
        buyerId: req.user!.id,
        sellerId: produce.farmerId,
        amount: subtotal,
        status: 'PENDING',
        method: 'ESCROW',
      },
    });

    await tx.notification.create({
      data: {
        userId: produce.farmer.userId,
        type: 'NEW_ORDER',
        title: 'New Order Received',
        message: `You have a new order for ${quantity} KG of ${produce.cropName} (₹${subtotal.toLocaleString()}).`,
      },
    });

    return o;
  });

  res.status(201).json(ok(order, 'Order placed'));
}));

// POST /api/buyer/orders/:id/cancel
router.post('/orders/:id/cancel', asyncHandler(async (req: AuthRequest, res) => {
  const order = await prisma.order.findFirst({ where: { id: req.params.id, buyerId: req.user!.id } });
  if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));
  if (!['PENDING', 'ACCEPTED'].includes(order.status)) {
    return res.status(400).json(fail('Order cannot be cancelled in current status', 'INVALID_STATUS'));
  }

  await prisma.$transaction(async (tx) => {
    for (const item of order.items) {
      await tx.produce.update({
        where: { id: item.produceId },
        data: { availableQuantity: { increment: item.quantity }, status: 'ACTIVE' },
      });
    }
    await tx.order.update({ where: { id: order.id }, data: { status: 'CANCELLED' } });
    await tx.orderStatusHistory.create({
      data: { orderId: order.id, fromStatus: order.status, toStatus: 'CANCELLED', note: 'Cancelled by buyer' },
    });
    await tx.payment.updateMany({ where: { orderId: order.id }, data: { status: 'REFUNDED' } });
    await tx.notification.create({
      data: { userId: order.sellerId, type: 'ORDER_CANCELLED', title: 'Order Cancelled', message: `Order ${order.id} was cancelled by the buyer.` },
    });
  });

  res.json(ok(null, 'Order cancelled'));
}));

// POST /api/buyer/orders/:id/confirm-delivery
router.post('/orders/:id/confirm-delivery', asyncHandler(async (req: AuthRequest, res) => {
  const order = await prisma.order.findFirst({ where: { id: req.params.id, buyerId: req.user!.id } });
  if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));
  if (order.status !== 'DELIVERED') return res.status(400).json(fail('Order must be delivered first', 'INVALID_STATUS'));

  const updated = await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: order.id }, data: { status: 'COMPLETED', actualDelivery: new Date() } });
    await tx.orderStatusHistory.create({ data: { orderId: order.id, fromStatus: 'DELIVERED', toStatus: 'COMPLETED', note: 'Buyer confirmed delivery' } });
    await tx.payment.updateMany({ where: { orderId: order.id }, data: { status: 'PAID', paidAt: new Date() } });
    await tx.notification.create({
      data: { userId: order.sellerId, type: 'PAYMENT_RELEASED', title: 'Payment Released', message: `Payment for order ${order.id} has been released.` },
    });
    return tx.order.findUnique({ where: { id: order.id }, include: { items: true, payments: true } });
  });

  res.json(ok(updated, 'Delivery confirmed and payment released'));
}));

// GET /api/buyer/suppliers - view farmers/FPOs as suppliers
router.get('/suppliers', asyncHandler(async (req: AuthRequest, res) => {
  const { crop, location, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);

  // Get farmers who have active produce
  const farmers = await prisma.farmerProfile.findMany({
    where: {
      verificationStatus: 'VERIFIED',
      produce: { some: { status: 'ACTIVE', availableQuantity: { gt: 0 } } },
    },
    skip,
    take: Number(limit),
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      farms: true,
      produce: {
        where: { status: 'ACTIVE', availableQuantity: { gt: 0 } },
        select: { id: true, cropName: true, availableQuantity: true, qualityGrade: true, expectedPrice: true },
      },
    },
  });

  const suppliers = farmers.map((f) => ({
    id: f.id,
    name: f.user.name,
    location: `${f.village || ''}, ${f.district || ''}, ${f.state || ''}`.trim(),
    totalLand: f.farms.reduce((s, fm) => s + fm.totalAcreage, 0),
    crops: [...new Set(f.produce.map((p) => p.cropName))],
    activeListings: f.produce.length,
    avgQuality: f.produce.filter((p) => p.qualityGrade).length > 0
      ? f.produce.map((p) => ({ A: 1, B: 0.8, C: 0.6 }[p.qualityGrade!] || 0.5)).reduce((s, v) => s + v, 0) / f.produce.length
      : null,
  }));

  res.json(ok({ suppliers, total: suppliers.length }));
}));

// GET /api/buyer/payments
router.get('/payments', asyncHandler(async (req: AuthRequest, res) => {
  const { status, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = { buyerId: req.user!.id };
  if (status) where.status = status;

  const [payments, total] = await Promise.all([
    prisma.payment.findMany({
      where,
      skip,
      take: Number(limit),
      orderBy: { createdAt: 'desc' },
      include: { order: true },
    }),
    prisma.payment.count({ where }),
  ]);

  const totalSpending = payments.filter((p) => p.status === 'PAID').reduce((s, p) => s + p.amount, 0);
  const pending = payments.filter((p) => p.status === 'PENDING').reduce((s, p) => s + p.amount, 0);

  res.json(ok({ payments, totalSpending, pendingPayments: pending, page: Number(page) }));
}));

// GET /api/buyer/analytics/summary
router.get('/analytics/summary', asyncHandler(async (req: AuthRequest, res) => {
  const [totalOrders, pendingOrders, completedOrders, totalSpending] = await Promise.all([
    prisma.order.count({ where: { buyerId: req.user!.id } }),
    prisma.order.count({ where: { buyerId: req.user!.id, status: { in: ['PENDING', 'ACCEPTED', 'CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED'] } } }),
    prisma.order.count({ where: { buyerId: req.user!.id, status: { in: ['DELIVERED', 'COMPLETED'] } } }),
    prisma.payment.aggregate({ where: { buyerId: req.user!.id, status: 'PAID' }, _sum: { amount: true } }),
  ]);

  const recentOrders = await prisma.order.findMany({
    where: { buyerId: req.user!.id },
    orderBy: { createdAt: 'desc' },
    take: 5,
    include: { items: { include: { produce: { select: { cropName: true } } } }, seller: { select: { name: true } } },
  });

  res.json(ok({
    totalOrders,
    pendingOrders,
    completedOrders,
    totalSpending: totalSpending._sum.amount || 0,
    recentOrders,
  }));
}));

// GET /api/buyer/notifications
router.get('/notifications', asyncHandler(async (req: AuthRequest, res) => {
  const { unreadOnly, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = { userId: req.user!.id };
  if (unreadOnly === 'true') where.read = false;

  const [notifications, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({ where, skip, take: Number(limit), orderBy: { createdAt: 'desc' } }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId: req.user!.id, read: false } }),
  ]);
  res.json(ok({ notifications, total, unreadCount, page: Number(page) }));
}));

// PUT /api/buyer/notifications/:id/read
router.put('/notifications/:id/read', asyncHandler(async (req: AuthRequest, res) => {
  await prisma.notification.updateMany({ where: { id: req.params.id, userId: req.user!.id }, data: { read: true, readAt: new Date() } });
  res.json(ok(null, 'Marked as read'));
}));

export default router;
