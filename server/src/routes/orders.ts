import { Router } from 'express';
import { prisma } from '../index.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler, ok, fail } from '../config/response.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/orders - all orders for current user (buyer or seller)
router.get('/', asyncHandler(async (req: AuthRequest, res) => {
  const { role, id } = req.user!;
  const { status, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);

  let where: any = {};
  if (role === 'BUYER') where.buyerId = id;
  else if (['FARMER', 'FPO'].includes(role)) where.sellerId = id;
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
        seller: { select: { id: true, name: true, email: true } },
        shipment: true,
        payments: true,
      },
    }),
    prisma.order.count({ where }),
  ]);

  res.json(ok({ orders, total, page: Number(page), limit: Number(limit) }));
}));

// GET /api/orders/:id
router.get('/:id', asyncHandler(async (req: AuthRequest, res) => {
  const order = await prisma.order.findFirst({
    where: {
      id: req.params.id,
      OR: [{ buyerId: req.user!.id }, { sellerId: req.user!.id }],
    },
    include: {
      items: { include: { produce: true } },
      buyer: { select: { id: true, name: true, email: true, phone: true } },
      seller: { select: { id: true, name: true, email: true, phone: true } },
      statusHistory: { orderBy: { createdAt: 'asc' } },
      shipment: { include: { events: true } },
      payments: true,
    },
  });
  if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));
  res.json(ok(order));
}));

// POST /api/orders - buyer creates order
router.post('/', asyncHandler(async (req: AuthRequest, res) => {
  if (req.user!.role !== 'BUYER') return res.status(403).json(fail('Only buyers can place orders', 'FORBIDDEN'));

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
    // Reserve inventory
    await tx.produce.update({
      where: { id: produceId },
      data: { availableQuantity: { decrement: quantity } },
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
          create: {
            produceId,
            quantity,
            pricePerUnit,
            subtotal,
          },
        },
        statusHistory: {
          create: { toStatus: 'PENDING', note: 'Order placed by buyer' },
        },
      },
      include: { items: { include: { produce: true } } },
    });

    // Create payment record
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

    // Notify seller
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

// POST /api/orders/:id/cancel - buyer cancels
router.post('/:id/cancel', asyncHandler(async (req: AuthRequest, res) => {
  const order = await prisma.order.findFirst({
    where: { id: req.params.id, buyerId: req.user!.id },
    include: { items: true },
  });
  if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));
  if (!['PENDING', 'ACCEPTED'].includes(order.status)) {
    return res.status(400).json(fail('Order cannot be cancelled in current status', 'INVALID_STATUS'));
  }

  await prisma.$transaction(async (tx) => {
    // Release reserved inventory
    for (const item of order.items) {
      await tx.produce.update({
        where: { id: item.produceId },
        data: { availableQuantity: { increment: item.quantity } },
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

// POST /api/orders/:id/status - generic status update (used by farmer/FPO)
router.post('/:id/status', asyncHandler(async (req: AuthRequest, res) => {
  const { status, note } = req.body;
  const order = await prisma.order.findFirst({
    where: { id: req.params.id, sellerId: req.user!.id },
  });
  if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));

  const validTransitions: Record<string, string[]> = {
    PENDING: ['ACCEPTED', 'REJECTED'],
    ACCEPTED: ['CONFIRMED', 'CANCELLED'],
    CONFIRMED: ['PROCESSING'],
    PROCESSING: ['PACKED', 'CANCELLED'],
    PACKED: ['READY_FOR_PICKUP'],
    READY_FOR_PICKUP: ['SHIPPED'],
    SHIPPED: ['DELIVERED'],
    DELIVERED: ['COMPLETED'],
  };

  if (!validTransitions[order.status]?.includes(status)) {
    return res.status(400).json(fail(`Cannot move from ${order.status} to ${status}`, 'INVALID_TRANSITION'));
  }

  await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: order.id }, data: { status } });
    await tx.orderStatusHistory.create({ data: { orderId: order.id, fromStatus: order.status, toStatus: status, note } });

    if (status === 'SHIPPED') {
      await tx.shipment.update({ where: { orderId: order.id }, data: { status: 'IN_TRANSIT' } });
    }
    if (status === 'DELIVERED') {
      await tx.shipment.update({ where: { orderId: order.id }, data: { status: 'DELIVERED', actualDelivery: new Date() } });
      await tx.payment.updateMany({ where: { orderId: order.id }, data: { status: 'PAID', paidAt: new Date() } });
    }

    // Notify buyer
    await tx.notification.create({
      data: {
        userId: order.buyerId,
        type: status === 'SHIPPED' ? 'ORDER_SHIPPED' : status === 'DELIVERED' ? 'ORDER_DELIVERED' : 'SYSTEM',
        title: `Order ${status}`,
        message: `Order ${order.id} has been updated to ${status}.`,
      },
    });
  });

  const updated = await prisma.order.findUnique({
    where: { id: order.id },
    include: { items: { include: { produce: true } }, statusHistory: true, shipment: true, payments: true },
  });
  res.json(ok(updated, `Order status updated to ${status}`));
}));

export default router;
