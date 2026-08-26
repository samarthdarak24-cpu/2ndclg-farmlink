import { Router } from 'express';
import { prisma } from '../index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate, farmValidation, produceValidation } from '../middleware/validate.js';
import { asyncHandler, ok, fail } from '../config/response.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/farmer/profile
router.get('/profile', asyncHandler(async (req: AuthRequest, res) => {
  if (req.user!.role !== 'FARMER') {
    return res.status(403).json(fail('Farmer access required', 'FORBIDDEN'));
  }
  const profile = await prisma.farmerProfile.findUnique({
    where: { userId: req.user!.id },
    include: { user: { select: { id: true, name: true, email: true, phone: true, status: true, createdAt: true } } },
  });
  if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));
  res.json(ok(profile));
}));

// PUT /api/farmer/profile
router.put('/profile', asyncHandler(async (req: AuthRequest, res) => {
  const { village, district, state, pincode, preferredLanguage, bankAccountNumber, bankIfsc, bankName } = req.body;
  const profile = await prisma.farmerProfile.update({
    where: { userId: req.user!.id },
    data: { village, district, state, pincode, preferredLanguage, bankAccountNumber, bankIfsc, bankName },
  });
  res.json(ok(profile, 'Profile updated'));
}));

// GET /api/farmer/farms
router.get('/farms', asyncHandler(async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));
  const farms = await prisma.farm.findMany({
    where: { farmerId: profile.id },
    include: { farmCrops: true },
    orderBy: { createdAt: 'desc' },
  });
  const totalAcreage = farms.reduce((s, f) => s + f.totalAcreage, 0);
  res.json(ok({ farms, totalAcreage }));
}));

// POST /api/farmer/farms
router.post('/farms', validate(farmValidation), asyncHandler(async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));
  const farm = await prisma.farm.create({
    data: { farmerId: profile.id, ...req.body },
    include: { farmCrops: true },
  });
  res.status(201).json(ok(farm, 'Farm added'));
}));

// PUT /api/farmer/farms/:id
router.put('/farms/:id', asyncHandler(async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));
  const farm = await prisma.farm.findFirst({ where: { id: req.params.id, farmerId: profile.id } });
  if (!farm) return res.status(404).json(fail('Farm not found', 'NOT_FOUND'));
  const updated = await prisma.farm.update({
    where: { id: farm.id },
    data: req.body,
    include: { farmCrops: true },
  });
  res.json(ok(updated, 'Farm updated'));
}));

// DELETE /api/farmer/farms/:id
router.delete('/farms/:id', asyncHandler(async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));
  const farm = await prisma.farm.findFirst({ where: { id: req.params.id, farmerId: profile.id } });
  if (!farm) return res.status(404).json(fail('Farm not found', 'NOT_FOUND'));
  await prisma.farm.delete({ where: { id: farm.id } });
  res.json(ok(null, 'Farm deleted'));
}));

// POST /api/farmer/farms/:id/crops
router.post('/farms/:id/crops', asyncHandler(async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));
  const farm = await prisma.farm.findFirst({ where: { id: req.params.id, farmerId: profile.id } });
  if (!farm) return res.status(404).json(fail('Farm not found', 'NOT_FOUND'));
  const crop = await prisma.farmCrop.create({ data: { farmId: farm.id, ...req.body } });
  res.status(201).json(ok(crop, 'Crop added to farm'));
}));

// DELETE /api/farmer/farms/:id/crops/:cropId
router.delete('/farms/:id/crops/:cropId', asyncHandler(async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));
  const farm = await prisma.farm.findFirst({ where: { id: req.params.id, farmerId: profile.id } });
  if (!farm) return res.status(404).json(fail('Farm not found', 'NOT_FOUND'));
  await prisma.farmCrop.deleteMany({ where: { id: req.params.cropId, farmId: farm.id } });
  res.json(ok(null, 'Crop removed from farm'));
}));

// GET /api/farmer/produce
router.get('/produce', asyncHandler(async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));
  const { status, crop, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = { farmerId: profile.id };
  if (status) where.status = status;
  if (crop) where.cropName = { contains: String(crop), mode: 'insensitive' };
  const [produce, total] = await Promise.all([
    prisma.produce.findMany({ where, skip, take: Number(limit), orderBy: { createdAt: 'desc' } }),
    prisma.produce.count({ where }),
  ]);
  res.json(ok({ produce, total, page: Number(page), limit: Number(limit) }));
}));

// POST /api/farmer/produce
router.post('/produce', validate(produceValidation), asyncHandler(async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));
  const { cropName, quantity, images, status: reqStatus, farmId, ...rest } = req.body;

  // Get or create crop
  let crop = await prisma.crop.findUnique({ where: { name: cropName } });
  if (!crop) crop = await prisma.crop.create({ data: { name: cropName, category: 'General' } });

  const produce = await prisma.produce.create({
    data: {
      farmerId: profile.id,
      farmId: farmId || undefined,
      cropId: crop.id,
      cropName,
      quantity,
      availableQuantity: quantity,
      images: images || [],
      status: reqStatus || 'DRAFT',
      ...rest,
    },
  });
  res.status(201).json(ok(produce, 'Produce added'));
}));

// PUT /api/farmer/produce/:id
router.put('/produce/:id', asyncHandler(async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));
  const produce = await prisma.produce.findFirst({ where: { id: req.params.id, farmerId: profile.id } });
  if (!produce) return res.status(404).json(fail('Produce not found', 'NOT_FOUND'));
  const updated = await prisma.produce.update({ where: { id: produce.id }, data: req.body });
  res.json(ok(updated, 'Produce updated'));
}));

// DELETE /api/farmer/produce/:id
router.delete('/produce/:id', asyncHandler(async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));
  const produce = await prisma.produce.findFirst({ where: { id: req.params.id, farmerId: profile.id } });
  if (!produce) return res.status(404).json(fail('Produce not found', 'NOT_FOUND'));
  // Check for active orders
  const activeOrders = await prisma.orderItem.count({
    where: { produceId: produce.id, order: { status: { notIn: ['DELIVERED', 'CANCELLED', 'REJECTED'] } } },
  });
  if (activeOrders > 0) {
    return res.status(409).json(fail('Cannot delete: active orders exist', 'HAS_ACTIVE_ORDERS'));
  }
  await prisma.produce.delete({ where: { id: produce.id } });
  res.json(ok(null, 'Produce deleted'));
}));

// POST /api/farmer/produce/:id/publish
router.post('/produce/:id/publish', asyncHandler(async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));
  const produce = await prisma.produce.findFirst({ where: { id: req.params.id, farmerId: profile.id } });
  if (!produce) return res.status(404).json(fail('Produce not found', 'NOT_FOUND'));
  if (produce.availableQuantity <= 0) {
    return res.status(400).json(fail('Available quantity must be positive', 'INVALID_QUANTITY'));
  }

  const updated = await prisma.produce.update({
    where: { id: produce.id },
    data: { status: 'ACTIVE', publishedAt: new Date() },
  });

  // Create traceability batch
  const batchCode = `KNX-${produce.cropName.substring(0, 3).toUpperCase()}-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
  await prisma.traceabilityBatch.create({
    data: {
      produceId: produce.id,
      farmerId: profile.id,
      batchCode,
      harvestDate: produce.harvestDate || new Date(),
      origin: produce.location || '',
    },
  });

  res.json(ok(updated, 'Produce published'));
}));

// PUT /api/farmer/produce/:id/quantity
router.put('/produce/:id/quantity', asyncHandler(async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));
  const produce = await prisma.produce.findFirst({ where: { id: req.params.id, farmerId: profile.id } });
  if (!produce) return res.status(404).json(fail('Produce not found', 'NOT_FOUND'));
  const { availableQuantity } = req.body;
  if (availableQuantity < 0) return res.status(400).json(fail('Quantity cannot be negative', 'INVALID_QUANTITY'));
  const updated = await prisma.produce.update({
    where: { id: produce.id },
    data: { availableQuantity, status: availableQuantity === 0 ? 'SOLD_OUT' : produce.status },
  });
  res.json(ok(updated, 'Quantity updated'));
}));

// GET /api/farmer/orders
router.get('/orders', asyncHandler(async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));
  const { status, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = { sellerId: req.user!.id };
  if (status) where.status = status;
  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      skip,
      take: Number(limit),
      orderBy: { createdAt: 'desc' },
      include: {
        items: { include: { produce: true } },
        buyer: { select: { id: true, name: true, email: true } },
        statusHistory: { orderBy: { createdAt: 'desc' } },
        shipment: true,
        payments: true,
      },
    }),
    prisma.order.count({ where }),
  ]);
  res.json(ok({ orders, total, page: Number(page), limit: Number(limit) }));
}));

// GET /api/farmer/orders/:id
router.get('/orders/:id', asyncHandler(async (req: AuthRequest, res) => {
  const order = await prisma.order.findFirst({
    where: { id: req.params.id, sellerId: req.user!.id },
    include: {
      items: { include: { produce: true } },
      buyer: { select: { id: true, name: true, email: true, phone: true } },
      statusHistory: { orderBy: { createdAt: 'desc' } },
      shipment: { include: { events: true } },
      payments: true,
    },
  });
  if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));
  res.json(ok(order));
}));

// POST /api/farmer/orders/:id/accept
router.post('/orders/:id/accept', asyncHandler(async (req: AuthRequest, res) => {
  const order = await prisma.order.findFirst({ where: { id: req.params.id, sellerId: req.user!.id } });
  if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));
  if (order.status !== 'PENDING') return res.status(400).json(fail('Order cannot be accepted in current status', 'INVALID_STATUS'));

  await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: order.id }, data: { status: 'ACCEPTED' } });
    await tx.orderStatusHistory.create({
      data: { orderId: order.id, fromStatus: 'PENDING', toStatus: 'ACCEPTED', note: 'Farmer accepted order' },
    });

    // Reserve inventory
    for (const item of order.items) {
      await tx.produce.update({
        where: { id: item.produceId },
        data: { availableQuantity: { decrement: item.quantity } },
      });
    }

    // Create shipment
    await tx.shipment.create({
      data: {
        orderId: order.id,
        pickupLocation: order.deliveryLocation,
        deliveryLocation: order.deliveryLocation,
        status: 'PENDING',
        estimatedDelivery: new Date(Date.now() + 3 * 864e5),
      },
    });

    // Notify buyer
    await tx.notification.create({
      data: {
        userId: order.buyerId,
        type: 'ORDER_ACCEPTED',
        title: 'Order Accepted',
        message: `Your order ${order.id} has been accepted by the farmer.`,
      },
    });
  });

  const updated = await prisma.order.findUnique({
    where: { id: order.id },
    include: { items: { include: { produce: true } }, statusHistory: true, shipment: true },
  });
  res.json(ok(updated, 'Order accepted'));
}));

// POST /api/farmer/orders/:id/reject
router.post('/orders/:id/reject', asyncHandler(async (req: AuthRequest, res) => {
  const order = await prisma.order.findFirst({ where: { id: req.params.id, sellerId: req.user!.id } });
  if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));
  if (order.status !== 'PENDING') return res.status(400).json(fail('Order cannot be rejected in current status', 'INVALID_STATUS'));
  await prisma.$transaction([
    prisma.order.update({ where: { id: order.id }, data: { status: 'REJECTED' } }),
    prisma.orderStatusHistory.create({
      data: { orderId: order.id, fromStatus: 'PENDING', toStatus: 'REJECTED', note: req.body.note || 'Farmer rejected order' },
    }),
    prisma.notification.create({
      data: { userId: order.buyerId, type: 'ORDER_REJECTED', title: 'Order Rejected', message: `Your order ${order.id} was rejected by the farmer.` },
    }),
  ]);
  res.json(ok(null, 'Order rejected'));
}));

// POST /api/farmer/orders/:id/ship
router.post('/orders/:id/ship', asyncHandler(async (req: AuthRequest, res) => {
  const order = await prisma.order.findFirst({ where: { id: req.params.id, sellerId: req.user!.id } });
  if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));
  if (!['ACCEPTED', 'PROCESSING', 'PACKED', 'READY_FOR_PICKUP'].includes(order.status)) {
    return res.status(400).json(fail('Order must be accepted before shipping', 'INVALID_STATUS'));
  }

  await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: order.id }, data: { status: 'SHIPPED' } });
    await tx.orderStatusHistory.create({ data: { orderId: order.id, fromStatus: order.status, toStatus: 'SHIPPED', note: 'Order shipped' } });
    await tx.shipment.update({ where: { orderId: order.id }, data: { status: 'IN_TRANSIT' } });
    await tx.notification.create({
      data: { userId: order.buyerId, type: 'ORDER_SHIPPED', title: 'Order Shipped', message: `Your order ${order.id} has been shipped.` },
    });
  });

  const updated = await prisma.order.findUnique({ where: { id: order.id }, include: { shipment: true } });
  res.json(ok(updated, 'Order shipped'));
}));

// GET /api/farmer/payments
router.get('/payments', asyncHandler(async (req: AuthRequest, res) => {
  const { status, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = { sellerId: req.user!.id };
  if (status) where.status = status;
  const [payments, total] = await Promise.all([
    prisma.payment.findMany({ where, skip, take: Number(limit), orderBy: { createdAt: 'desc' }, include: { order: true, buyer: { select: { id: true, name: true, email: true } } } }),
    prisma.payment.count({ where }),
  ]);
  const earnings = payments.filter((p) => p.status === 'PAID').reduce((s, p) => s + p.amount, 0);
  res.json(ok({ payments, total, earnings, page: Number(page), limit: Number(limit) }));
}));

// GET /api/farmer/schemes
router.get('/schemes', asyncHandler(async (req: AuthRequest, res) => {
  const { state, crop, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = { isActive: true, targetRole: { in: ['FARMER', 'ALL'] } };
  if (state && state !== 'All') where.OR = [{ state: state }, { state: null }];
  if (crop && crop !== 'All') where.OR = [{ crop: crop }, { crop: null }];
  const [schemes, total] = await Promise.all([
    prisma.governmentScheme.findMany({ where, skip, take: Number(limit), orderBy: { name: 'asc' } }),
    prisma.governmentScheme.count({ where }),
  ]);
  res.json(ok({ schemes, total }));
}));

// GET /api/farmer/notifications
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
  res.json(ok({ notifications, total, unreadCount }));
}));

// PUT /api/farmer/notifications/:id/read
router.put('/notifications/:id/read', asyncHandler(async (req: AuthRequest, res) => {
  const notif = await prisma.notification.findFirst({ where: { id: req.params.id, userId: req.user!.id } });
  if (!notif) return res.status(404).json(fail('Notification not found', 'NOT_FOUND'));
  await prisma.notification.update({ where: { id: notif.id }, data: { read: true, readAt: new Date() } });
  res.json(ok(null, 'Notification marked as read'));
}));

// PUT /api/farmer/notifications/read-all
router.put('/notifications/read-all', asyncHandler(async (req: AuthRequest, res) => {
  await prisma.notification.updateMany({ where: { userId: req.user!.id, read: false }, data: { read: true, readAt: new Date() } });
  res.json(ok(null, 'All notifications marked as read'));
}));

// GET /api/farmer/analytics/summary
router.get('/analytics/summary', asyncHandler(async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));

  const [farms, produce, orders, payments] = await Promise.all([
    prisma.farm.findMany({ where: { farmerId: profile.id } }),
    prisma.produce.findMany({ where: { farmerId: profile.id } }),
    prisma.order.findMany({ where: { sellerId: req.user!.id } }),
    prisma.payment.findMany({ where: { sellerId: req.user!.id } }),
  ]);

  const totalAcreage = farms.reduce((s, f) => s + f.totalAcreage, 0);
  const activeProduce = produce.filter((p) => p.status === 'ACTIVE').length;
  const activeOrders = orders.filter((o) => !['DELIVERED', 'CANCELLED', 'REJECTED', 'COMPLETED'].includes(o.status)).length;
  const revenue = payments.filter((p) => p.status === 'PAID').reduce((s, p) => s + p.amount, 0);
  const pendingPayment = payments.filter((p) => p.status === 'PENDING').reduce((s, p) => s + p.amount, 0);

  res.json(ok({
    totalAcreage,
    activeProduce,
    activeOrders,
    revenue,
    pendingPayment,
    totalOrders: orders.length,
    deliveredOrders: orders.filter((o) => o.status === 'DELIVERED').length,
  }));
}));

export default router;
