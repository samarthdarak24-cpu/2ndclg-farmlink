import { Router } from 'express';
import { prisma } from '../index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler, ok, fail } from '../config/response.js';
import { findSchemes } from '../data/schemes.js';
import { listingsWithImages } from '../lib/images.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);
router.use(requireRole('ADMIN'));

// GET /api/admin/overview
router.get('/overview', asyncHandler(async (req: AuthRequest, res) => {
  const [users, farmers, fpos, buyers, orders, payments, produce, orderStatusGroups] = await Promise.all([
    prisma.user.count(),
    prisma.farmerProfile.count(),
    // There is no separate Fpo model — FPOs are Users with role FPO.
    prisma.user.count({ where: { role: 'FPO' } }),
    prisma.buyer.count(),
    prisma.order.count(),
    prisma.payment.findMany(),
    prisma.produceListing.findMany(),
    // Status breakdown for the Platform Reports KPIs. Without this the Reports
    // page read `completedOrders` / `pendingOrders` off the response, found
    // nothing, and silently rendered 0 against a non-zero order count.
    prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);

  const totalGMV = payments.filter((p) => p.status === 'PAID').reduce((s, p) => s + p.amount, 0);
  const pendingPayments = payments.filter((p) => p.status === 'PENDING').length;
  const activeListings = produce.filter((p) => p.status === 'ACTIVE').length;

  // Terminal states settle the transaction; everything else is still moving.
  const COMPLETED_STATES = ['COMPLETED', 'PAYMENT_RELEASED', 'DELIVERED', 'ACCEPTED'];
  const CLOSED_STATES = ['CANCELLED', 'REFUNDED', 'DISPUTED'];
  const statusCounts = Object.fromEntries(
    orderStatusGroups.map((g) => [g.status, g._count._all]),
  );
  const completedOrders = Object.entries(statusCounts)
    .filter(([s]) => COMPLETED_STATES.includes(s))
    .reduce((sum, [, n]) => sum + n, 0);
  const closedOrders = Object.entries(statusCounts)
    .filter(([s]) => CLOSED_STATES.includes(s))
    .reduce((sum, [, n]) => sum + n, 0);
  const pendingOrders = orders - completedOrders - closedOrders;

  res.json(ok({
    totalUsers: users,
    totalFarmers: farmers,
    totalFpos: fpos,
    totalBuyers: buyers,
    totalOrders: orders,
    completedOrders,
    pendingOrders,
    closedOrders,
    ordersByStatus: statusCounts,
    totalGMV,
    pendingPayments,
    activeListings,
    // Produce panel KPIs. `quantity` is stored in quintals for most rows and in
    // kg for a few legacy ones, so report both a raw total and a kg-normalised
    // figure rather than silently mixing units.
    totalListings: produce.length,
    soldOut: produce.filter((p) => p.status === 'SOLD_OUT').length,
    totalQuantity: produce.reduce((s, p) => s + Number(p.availableQuantity ?? 0), 0),
    totalQuantityKg: produce.reduce((s, p) => s + (p.unit === 'qtl' ? Number(p.availableQuantity ?? 0) * 100 : Number(p.availableQuantity ?? 0)), 0),
  }));
}));

// GET /api/admin/listings
// Platform-wide produce listings. The admin Produce screen previously rendered
// four counters and nothing else, so no catalogue row could be inspected.
router.get('/listings', asyncHandler(async (req: AuthRequest, res) => {
  const { status, crop, q, page = '1', limit = '50' } = req.query;
  const where: any = {};
  if (status && String(status).toUpperCase() !== 'ALL') where.status = String(status).toUpperCase();
  if (crop) where.cropName = { contains: String(crop) };
  if (q) {
    where.OR = [
      { cropName: { contains: String(q) } },
      { location: { contains: String(q) } },
    ];
  }

  const take = Math.min(200, Number(limit));
  const [listings, total] = await Promise.all([
    prisma.produceListing.findMany({
      where,
      include: {
        crop: { select: { name: true, variety: true } },
        farmer: { select: { id: true, farmerId: true, village: true, district: true, state: true, user: { select: { name: true, role: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (Number(page) - 1) * take,
      take,
    }),
    prisma.produceListing.count({ where }),
  ]);

  res.json(ok({
    listings: listingsWithImages(listings).map((l: any) => ({
      id: l.id,
      cropName: l.cropName,
      variety: l.crop?.variety ?? null,
      quantity: l.quantity,
      availableQuantity: l.availableQuantity,
      unit: l.unit,
      expectedPrice: l.expectedPrice,
      qualityGrade: l.qualityGrade,
      qualityScore: l.qualityScore,
      images: l.images,
      status: l.status,
      location: l.location,
      harvestDate: l.harvestDate,
      createdAt: l.createdAt,
      // Credited to an FPO only when the seller's account really is an FPO.
      sellerType: l.farmer && l.farmer.user && l.farmer.user.role === 'FPO' ? 'FPO' : 'FARMER',
      sellerName: (l.farmer && l.farmer.user ? l.farmer.user.name : null) ?? (l.farmer ? l.farmer.farmerId : null) ?? '—',
      sellerCode: l.farmer ? l.farmer.farmerId : null,
    })),
    total,
    page: Number(page),
    limit: take,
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
    // Order has a `buyer` (Buyer) and a `farmer` (FarmerProfile) relation.
    // Buyer exposes companyName / contactPerson rather than a single name.
    prisma.order.findMany({
      where,
      skip,
      take: Number(limit),
      orderBy: { createdAt: 'desc' },
      include: {
        buyer: { select: { id: true, companyName: true, contactPerson: true, email: true } },
        farmer: { select: { id: true, farmerId: true, village: true, district: true, user: { select: { name: true } } } },
        // The admin orders table renders a crop column; without items it can
        // only ever show a placeholder. OrderItem carries no flat crop name —
        // the name lives on the related Crop row.
        items: {
          select: {
            id: true,
            quantity: true,
            pricePerUnit: true,
            total: true,
            crop: { select: { id: true, name: true, variety: true } },
          },
        },
      },
    }),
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
    // Payment links to `farmer` (FarmerProfile) and `order`, not to buyer/seller.
    prisma.payment.findMany({
      where,
      skip,
      take: Number(limit),
      orderBy: { createdAt: 'desc' },
      include: {
        farmer: { select: { id: true, farmerId: true, user: { select: { name: true } } } },
        order: { select: { id: true, orderNumber: true, totalAmount: true, status: true } },
      },
    }),
    prisma.payment.count({ where }),
  ]);

  res.json(ok({ payments, total }));
}));

// Platform commission retained on each settled order. Kept in sync with
// FPO_COMMISSION_RATE in src/pages/DashboardPages.tsx so the admin ledger and
// the FPO payout screen never disagree about what the platform took.
const PLATFORM_COMMISSION_RATE = 0.05;

// Order statuses that represent money the farmer is genuinely owed.
const REALISED_ORDER_STATUSES = ['DELIVERED', 'PAYMENT_RELEASED', 'COMPLETED'];

// GET /api/admin/settlements
//
// Platform-side settlement supervision: one row per FPO aggregating the
// realised orders raised against that FPO's listings, with the platform's
// commission and the net payable to the collective.
//
// Derived on read rather than persisted — there is no Settlement table and no
// commission column on Order, and the FPO screen computes the same figures the
// same way from `fpoOrderScope`. See PLAN-admin-settlements.md §2 (Option A).
router.get('/settlements', asyncHandler(async (_req: AuthRequest, res) => {
  const [fpos, orders] = await Promise.all([
    prisma.user.findMany({
      where: { role: 'FPO' },
      select: { id: true, name: true, email: true, status: true },
      orderBy: { name: 'asc' },
    }),
    // An order belongs to an FPO when any of its items points at a listing
    // carrying that FPO's id. This mirrors `fpoOrderWhere()` in gaps.ts and
    // `fpoOrderScope()` on the frontend.
    prisma.order.findMany({
      where: {
        status: { in: REALISED_ORDER_STATUSES as any },
        items: { some: { listing: { fpoId: { not: null } } } },
      },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        totalAmount: true,
        deliveredAt: true,
        createdAt: true,
        items: { select: { listing: { select: { fpoId: true } } } },
      },
    }),
  ]);

  // Roll each order up under the FPO that owns the listing it was raised on.
  const byFpo = new Map<string, { orders: number; gross: number; lastOrderAt: Date | null }>();
  for (const o of orders) {
    const fpoId = o.items.find((it) => it.listing?.fpoId)?.listing?.fpoId;
    if (!fpoId) continue;
    const bucket = byFpo.get(fpoId) ?? { orders: 0, gross: 0, lastOrderAt: null };
    bucket.orders += 1;
    bucket.gross += o.totalAmount ?? 0;
    const when = o.deliveredAt ?? o.createdAt;
    if (when && (!bucket.lastOrderAt || when > bucket.lastOrderAt)) bucket.lastOrderAt = when;
    byFpo.set(fpoId, bucket);
  }

  const settlements = fpos
    .map((f) => {
      const bucket = byFpo.get(f.id) ?? { orders: 0, gross: 0, lastOrderAt: null };
      const commission = Math.round(bucket.gross * PLATFORM_COMMISSION_RATE);
      return {
        id: f.id,
        fpoId: f.id,
        name: f.name,
        email: f.email,
        orders: bucket.orders,
        gross: bucket.gross,
        commission,
        net: bucket.gross - commission,
        period: bucket.lastOrderAt ?? null,
        // No persisted settlement state yet, so anything with realised orders
        // is outstanding until an admin batch is prepared.
        status: bucket.orders === 0 ? 'NO_ACTIVITY' : 'PENDING',
      };
    })
    // FPOs with no realised orders are noise on a settlement ledger.
    .filter((s) => s.orders > 0);

  res.json(ok({
    settlements,
    total: settlements.length,
    totalGMV: settlements.reduce((s, r) => s + r.gross, 0),
    totalCommission: settlements.reduce((s, r) => s + r.commission, 0),
    totalNet: settlements.reduce((s, r) => s + r.net, 0),
    commissionRate: PLATFORM_COMMISSION_RATE,
  }));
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
    prisma.farmerProfile.update({ where: { id: profile.id }, data: { verificationStatus: newStatus } }),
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
  const { state, crop } = req.query;
  res.json(ok(findSchemes({ state: state as string, crop: crop as string })));
}));

// POST /api/admin/schemes
// Schemes are a static catalogue (no GovernmentScheme table), so creation is
// acknowledged but not persisted. Returns 501 rather than silently pretending
// to save, so the caller can tell the difference.
router.post('/schemes', asyncHandler(async (req: AuthRequest, res) => {
  res.status(501).json(
    fail(
      'Scheme catalogue is static reference data and cannot be modified at runtime.',
      'NOT_IMPLEMENTED'
    )
  );
}));

export default router;
