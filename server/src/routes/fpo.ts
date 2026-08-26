import { Router } from 'express';
import { prisma } from '../index.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler, ok, fail } from '../config/response.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// All routes require FPO role
router.use((req: AuthRequest, res, next) => {
  if (req.user!.role !== 'FPO') return res.status(403).json(fail('FPO access required', 'FORBIDDEN'));
  next();
});

// GET /api/fpo/profile
router.get('/profile', asyncHandler(async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({
    where: { userId: req.user!.id },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, status: true } },
      farmers: { include: { farmer: { include: { user: { select: { id: true, name: true, email: true, phone: true } } } } } },
    },
  });
  if (!fpo) return res.status(404).json(fail('FPO profile not found', 'NOT_FOUND'));
  res.json(ok(fpo));
}));

// PUT /api/fpo/profile
router.put('/profile', asyncHandler(async (req: AuthRequest, res) => {
  const { name, contactPerson, address, district, state, pincode } = req.body;
  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));
  const updated = await prisma.fpo.update({
    where: { id: fpo.id },
    data: { name, contactPerson, address, district, state, pincode },
  });
  res.json(ok(updated, 'Profile updated'));
}));

// GET /api/fpo/farmers - list member farmers
router.get('/farmers', asyncHandler(async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));
  const members = await prisma.fpoFarmer.findMany({
    where: { fpoId: fpo.id },
    include: {
      farmer: {
        include: {
          user: { select: { id: true, name: true, email: true, phone: true } },
          farms: { include: { farmCrops: true } },
          produce: { where: { status: 'ACTIVE' }, select: { id: true, cropName: true, quantity: true, availableQuantity: true, qualityGrade: true } },
        },
      },
    },
    orderBy: { joinedAt: 'desc' },
  });
  const farmers = members.map((m) => ({ ...m.farmer, joinedAt: m.joinedAt }));
  res.json(ok({ farmers, total: farmers.length }));
}));

// POST /api/fpo/farmers - add farmer to FPO (by email or farmer code)
router.post('/farmers', asyncHandler(async (req: AuthRequest, res) => {
  const { farmerCode } = req.body;
  if (!farmerCode) return res.status(400).json(fail('Farmer code required', 'VALIDATION_ERROR'));

  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));

  const farmerProfile = await prisma.farmerProfile.findUnique({ where: { code: farmerCode } });
  if (!farmerProfile) return res.status(404).json(fail('Farmer not found with this code', 'NOT_FOUND'));

  const existing = await prisma.fpoFarmer.findUnique({ where: { fpoId_farmerId: { fpoId: fpo.id, farmerId: farmerProfile.id } } });
  if (existing) return res.status(409).json(fail('Farmer already member of this FPO', 'ALREADY_MEMBER'));

  const member = await prisma.fpoFarmer.create({
    data: { fpoId: fpo.id, farmerId: farmerProfile.id },
    include: { farmer: { include: { user: { select: { id: true, name: true, email: true } } } } },
  });

  await prisma.notification.create({
    data: {
      userId: farmerProfile.userId,
      type: 'FARMER_JOINED_FPO',
      title: 'Added to FPO',
      message: `You have been added to ${fpo.name}.`,
    },
  });

  res.status(201).json(ok(member, 'Farmer added to FPO'));
}));

// DELETE /api/fpo/farmers/:farmerId - remove farmer from FPO
router.delete('/farmers/:farmerId', asyncHandler(async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));

  await prisma.fpoFarmer.deleteMany({
    where: { fpoId: fpo.id, farmerId: req.params.farmerId },
  });
  res.json(ok(null, 'Farmer removed from FPO'));
}));

// GET /api/fpo/inventory
router.get('/inventory', asyncHandler(async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));

  const inventory = await prisma.inventory.findMany({
    where: { fpoId: fpo.id },
    include: { crop: true },
    orderBy: { cropName: 'asc' },
  });
  res.json(ok({ inventory, total: inventory.length }));
}));

// GET /api/fpo/aggregation - aggregation batches
router.get('/aggregation', asyncHandler(async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));

  const batches = await prisma.aggregationBatch.findMany({
    where: { fpoId: fpo.id },
    include: {
      items: { include: { produce: { select: { cropName: true, farmerId: true, qualityGrade: true } } } },
      crop: true,
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json(ok({ batches, total: batches.length }));
}));

// POST /api/fpo/aggregation - create aggregation batch
router.post('/aggregation', asyncHandler(async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));

  const { cropId, cropName } = req.body;
  const batch = await prisma.aggregationBatch.create({
    data: { fpoId: fpo.id, cropId, cropName, status: 'OPEN', totalQuantity: 0 },
    include: { items: true, crop: true },
  });
  res.status(201).json(ok(batch, 'Aggregation batch created'));
}));

// POST /api/fpo/aggregation/:batchId/items - add item to batch
router.post('/aggregation/:batchId/items', asyncHandler(async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));

  const batch = await prisma.aggregationBatch.findFirst({ where: { id: req.params.batchId, fpoId: fpo.id } });
  if (!batch) return res.status(404).json(fail('Batch not found', 'NOT_FOUND'));

  const { farmerId, produceId, quantity, qualityGrade, pricePerKg } = req.body;

  // Verify farmer is member of this FPO
  const member = await prisma.fpoFarmer.findUnique({ where: { fpoId_farmerId: { fpoId: fpo.id, farmerId } } });
  if (!member) return res.status(403).json(fail('Farmer not member of this FPO', 'FORBIDDEN'));

  const item = await prisma.aggregationItem.create({
    data: { batchId: batch.id, farmerId, produceId, quantity, qualityGrade, pricePerKg },
  });

  // Update batch total
  const allItems = await prisma.aggregationItem.findMany({ where: { batchId: batch.id } });
  await prisma.aggregationBatch.update({
    where: { id: batch.id },
    data: { totalQuantity: allItems.reduce((s, i) => s + i.quantity, 0) },
  });

  // Update FPO inventory
  await prisma.inventory.upsert({
    where: { fpoId_cropId: { fpoId: fpo.id, cropId: batch.cropId } },
    create: { fpoId: fpo.id, cropId: batch.cropId, cropName: batch.cropName, available: quantity },
    update: { available: { increment: quantity } },
  });

  res.status(201).json(ok(item, 'Item added to batch'));
}));

// PUT /api/fpo/aggregation/:batchId/status - close/complete batch
router.put('/aggregation/:batchId/status', asyncHandler(async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));

  const batch = await prisma.aggregationBatch.findFirst({ where: { id: req.params.batchId, fpoId: fpo.id } });
  if (!batch) return res.status(404).json(fail('Batch not found', 'NOT_FOUND'));

  const { status, qualityGrade } = req.body;
  const updated = await prisma.aggregationBatch.update({
    where: { id: batch.id },
    data: { status, qualityGrade },
  });
  res.json(ok(updated, `Batch ${status.toLowerCase()}`));
}));

// GET /api/fpo/orders - FPO's orders (as seller)
router.get('/orders', asyncHandler(async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));

  const { status, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where: { fpoId: fpo.id, ...(status ? { status: status as string } : {}) },
      skip,
      take: Number(limit),
      orderBy: { createdAt: 'desc' },
      include: {
        items: { include: { produce: { select: { cropName: true, availableQuantity: true } } } },
        buyer: { select: { id: true, name: true, email: true, phone: true } },
        shipment: { include: { events: true } },
        payments: true,
      },
    }),
    prisma.order.count({ where: { fpoId: fpo.id } }),
  ]);

  res.json(ok({ orders, total, page: Number(page), limit: Number(limit) }));
}));

// GET /api/fpo/orders/:id
router.get('/orders/:id', asyncHandler(async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));

  const order = await prisma.order.findFirst({
    where: { id: req.params.id, fpoId: fpo.id },
    include: {
      items: { include: { produce: true } },
      buyer: { select: { id: true, name: true, email: true, phone: true } },
      statusHistory: { orderBy: { createdAt: 'asc' } },
      shipment: { include: { events: true } },
      payments: true,
    },
  });
  if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));
  res.json(ok(order));
}));

// POST /api/fpo/orders/:id/accept
router.post('/orders/:id/accept', asyncHandler(async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));

  const order = await prisma.order.findFirst({ where: { id: req.params.id, fpoId: fpo.id } });
  if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));
  if (order.status !== 'PENDING') return res.status(400).json(fail('Order cannot be accepted in current status', 'INVALID_STATUS'));

  const updated = await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: order.id }, data: { status: 'CONFIRMED' } });
    await tx.orderStatusHistory.create({ data: { orderId: order.id, fromStatus: 'PENDING', toStatus: 'CONFIRMED', note: 'FPO accepted order' } });
    await tx.notification.create({
      data: { userId: order.buyerId, type: 'ORDER_ACCEPTED', title: 'Order Accepted', message: `Your order ${order.id} has been accepted by the FPO.` },
    });
    return tx.order.findUnique({ where: { id: order.id }, include: { items: true, buyer: true, payments: true } });
  });

  res.json(ok(updated, 'Order accepted'));
}));

// POST /api/fpo/orders/:id/reject
router.post('/orders/:id/reject', asyncHandler(async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));

  const order = await prisma.order.findFirst({ where: { id: req.params.id, fpoId: fpo.id } });
  if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));
  if (order.status !== 'PENDING') return res.status(400).json(fail('Order cannot be rejected', 'INVALID_STATUS'));

  await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: order.id }, data: { status: 'REJECTED' } });
    await tx.orderStatusHistory.create({ data: { orderId: order.id, fromStatus: 'PENDING', toStatus: 'REJECTED', note: req.body.note || 'Rejected by FPO' } });
    await tx.notification.create({
      data: { userId: order.buyerId, type: 'ORDER_REJECTED', title: 'Order Rejected', message: `Order ${order.id} was rejected by the FPO.` },
    });
  });

  res.json(ok(null, 'Order rejected'));
}));

// POST /api/fpo/orders/:id/ship
router.post('/orders/:id/ship', asyncHandler(async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));

  const order = await prisma.order.findFirst({ where: { id: req.params.id, fpoId: fpo.id } });
  if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));

  const shippable = ['CONFIRMED', 'PROCESSING', 'PACKED', 'READY_FOR_PICKUP'];
  if (!shippable.includes(order.status)) return res.status(400).json(fail('Order cannot be shipped in current status', 'INVALID_STATUS'));

  const updated = await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: order.id }, data: { status: 'SHIPPED' } });
    await tx.orderStatusHistory.create({ data: { orderId: order.id, fromStatus: order.status, toStatus: 'SHIPPED', note: 'Order shipped' } });

    const shipment = await tx.shipment.findUnique({ where: { orderId: order.id } });
    if (shipment) {
      await tx.shipment.update({ where: { orderId: order.id }, data: { status: 'IN_TRANSIT' } });
    } else {
      await tx.shipment.create({
        data: {
          orderId: order.id,
          pickupLocation: fpo.location || 'FPO Warehouse',
          deliveryLocation: order.deliveryLocation,
          status: 'IN_TRANSIT',
        },
      });
    }

    await tx.notification.create({
      data: { userId: order.buyerId, type: 'ORDER_SHIPPED', title: 'Order Shipped', message: `Order ${order.id} has been shipped.` },
    });
    return tx.order.findUnique({ where: { id: order.id }, include: { items: true, buyer: true, shipment: { include: { events: true } } } });
  });

  res.json(ok(updated, 'Order shipped'));
}));

// GET /api/fpo/payments
router.get('/payments', asyncHandler(async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));

  const orders = await prisma.order.findMany({
    where: { fpoId: fpo.id },
    select: { id: true },
  });
  const orderIds = orders.map((o) => o.id);

  const payments = await prisma.payment.findMany({
    where: { orderId: { in: orderIds } },
    orderBy: { createdAt: 'desc' },
    include: { order: true, buyer: { select: { id: true, name: true, email: true } } },
  });

  const totalReceived = payments.filter((p) => p.status === 'PAID').reduce((s, p) => s + p.amount, 0);
  const pending = payments.filter((p) => p.status === 'PENDING').reduce((s, p) => s + p.amount, 0);

  res.json(ok({ payments, totalReceived, pendingPayments: pending }));
}));

// GET /api/fpo/settlements - farmer settlements
router.get('/settlements', asyncHandler(async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));

  // Get all aggregation batches with their items
  const batches = await prisma.aggregationBatch.findMany({
    where: { fpoId: fpo.id },
    include: {
      items: {
        include: {
          produce: { select: { farmerId: true, cropName: true } },
        },
      },
    },
  });

  // Compute settlement per farmer
  const farmerMap: Record<string, any> = {};
  for (const batch of batches) {
    for (const item of batch.items) {
      const fid = item.farmerId;
      if (!farmerMap[fid]) {
        farmerMap[fid] = { farmerId: fid, batches: [], totalQty: 0, totalAmount: 0, status: 'PENDING' };
      }
      farmerMap[fid].totalQty += item.quantity;
      farmerMap[fid].totalAmount += item.quantity * (item.pricePerKg || 0);
      if (!farmerMap[fid].batches.includes(batch.id)) farmerMap[fid].batches.push(batch.id);
    }
  }

  // Get farmer details
  const farmerIds = Object.keys(farmerMap);
  const farmerProfiles = await prisma.farmerProfile.findMany({
    where: { id: { in: farmerIds } },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  const settlements = farmerProfiles.map((fp) => ({
    farmer: { id: fp.id, name: fp.user.name, email: fp.user.email },
    quantity: farmerMap[fp.id].totalQty,
    amount: farmerMap[fp.id].totalAmount,
    status: farmerMap[fp.id].status,
  }));

  res.json(ok({ settlements, total: settlements.length }));
}));

// GET /api/fpo/analytics/summary
router.get('/analytics/summary', asyncHandler(async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({ where: { userId: req.user!.id } });
  if (!fpo) return res.status(404).json(fail('FPO not found', 'NOT_FOUND'));

  const [farmerCount, activeOrders, completedOrders, totalRevenue, inventory, aggregationBatches] = await Promise.all([
    prisma.fpoFarmer.count({ where: { fpoId: fpo.id } }),
    prisma.order.count({ where: { fpoId: fpo.id, status: { in: ['PENDING', 'ACCEPTED', 'CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED'] } } }),
    prisma.order.count({ where: { fpoId: fpo.id, status: 'DELIVERED' } }),
    prisma.order.aggregate({ where: { fpoId: fpo.id, status: 'DELIVERED' }, _sum: { totalAmount: true } }),
    prisma.inventory.findMany({ where: { fpoId: fpo.id } }),
    prisma.aggregationBatch.findMany({ where: { fpoId: fpo.id } }),
  ]);

  const totalInventory = inventory.reduce((s, i) => s + i.available, 0);
  const pendingPayments = inventory.reduce((s, i) => s + (i.reserved * 25), 0); // rough estimate

  res.json(ok({
    totalFarmers: farmerCount,
    activeOrders,
    completedOrders,
    totalRevenue: totalRevenue._sum.totalAmount || 0,
    totalInventory,
    pendingPayments,
    totalBatches: aggregationBatches.length,
    inventoryByCrop: inventory.map((i) => ({ cropName: i.cropName, available: i.available, reserved: i.reserved })),
  }));
}));

// GET /api/fpo/notifications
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

// PUT /api/fpo/notifications/:id/read
router.put('/notifications/:id/read', asyncHandler(async (req: AuthRequest, res) => {
  await prisma.notification.updateMany({ where: { id: req.params.id, userId: req.user!.id }, data: { read: true, readAt: new Date() } });
  res.json(ok(null, 'Marked as read'));
}));

export default router;
