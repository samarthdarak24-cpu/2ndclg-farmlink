// FPO module endpoints beyond the analytics summary.
//
//   GET  /api/fpo/farmers        member farmers (derived from listings)
//   POST /api/fpo/farmers        attach a farmer by their farmerId code
//   GET  /api/fpo/inventory      aggregated stock by crop
//   GET  /api/fpo/aggregation    aggregation batches
//   POST /api/fpo/aggregation    create a batch
//   GET  /api/fpo/payments       receivables
//   GET  /api/fpo/settlements    farmer payouts
//
// There is no Fpo or FpoMember table: an FPO is a User with role FPO, and
// membership is expressed by ProduceListing.fpoId. Everything here derives from
// those two facts plus Order/Payment rows.

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authMiddleware, requireRole, type AuthRequest } from '../middleware/auth.js';
import { listingsWithImages } from '../lib/images.js';
import { asyncHandler, ok, fail } from '../config/response.js';

export const fpoModuleRouter = Router();

fpoModuleRouter.use(authMiddleware);
fpoModuleRouter.use(requireRole('FPO', 'ADMIN'));

const IN_FLIGHT = [
  'PENDING_PAYMENT', 'PAYMENT_PROCESSING', 'ESCROW_FUNDED', 'PENDING', 'CONFIRMED',
  'QUALITY_VERIFIED', 'PREPARING', 'PROCESSING', 'PICKUP_SCHEDULED',
  'READY_FOR_DISPATCH', 'SHIPPED', 'IN_TRANSIT', 'BUYER_CONFIRMATION',
];
const REALISED = ['DELIVERED', 'PAYMENT_RELEASED', 'COMPLETED'];

/** Member farmer profile ids for the FPO identified by `userId`. */
async function memberIds(userId: string): Promise<string[]> {
  const rows = await prisma.produceListing.findMany({
    where: { fpoId: userId },
    select: { farmerId: true },
    distinct: ['farmerId'],
  });
  return rows.map((r) => r.farmerId);
}

/**
 * Resolve a crop name to a Crop row, creating one if it does not yet exist.
 * Mirrors the farmer-produce route so the FPO listing contract is name-only.
 */
async function resolveCrop(cropName: string) {
  const name = cropName.trim();
  let crop = await prisma.crop.findFirst({ where: { name } });
  if (crop) return crop;
  try {
    crop = await prisma.crop.create({ data: { name, category: 'GENERAL' } });
  } catch {
    crop = await prisma.crop.findFirst({ where: { name } });
  }
  if (!crop) throw new Error(`Unable to resolve crop "${name}"`);
  return crop;
}

// GET /api/fpo/farmers
fpoModuleRouter.get(
  '/farmers',
  asyncHandler(async (req: AuthRequest, res) => {
    const ids = await memberIds(req.userId!);
    if (!ids.length) return res.json(ok({ farmers: [], total: 0 }));

    const farmers = await prisma.farmerProfile.findMany({
      where: { id: { in: ids } },
      include: { user: { select: { name: true, email: true, phone: true } } },
      orderBy: { farmerId: 'asc' },
    });

    // Contribution per farmer, so the FPO can see who supplies what.
    const totals = await prisma.produceListing.groupBy({
      by: ['farmerId'],
      where: { farmerId: { in: ids } },
      _sum: { quantity: true },
      _count: true,
    });
    const contrib = new Map(totals.map((t) => [t.farmerId, t]));

    res.json(
      ok({
        farmers: farmers.map((f) => ({
          id: f.id,
          farmerId: f.farmerId,
          name: f.user?.name ?? null,
          email: f.user?.email ?? null,
          phone: f.user?.phone ?? null,
          village: f.village,
          district: f.district,
          state: f.state,
          verificationStatus: f.verificationStatus,
          totalSupplied: contrib.get(f.id)?._sum.quantity ?? 0,
          listingCount: contrib.get(f.id)?._count ?? 0,
        })),
        total: farmers.length,
      })
    );
  })
);

// POST /api/fpo/farmers  { farmerCode }
fpoModuleRouter.post(
  '/farmers',
  asyncHandler(async (req: AuthRequest, res) => {
    const parsed = z.object({ farmerCode: z.string().min(1) }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(fail('farmerCode is required', 'VALIDATION_ERROR'));
    }

    const farmer = await prisma.farmerProfile.findUnique({
      where: { farmerId: parsed.data.farmerCode },
      include: { listings: true },
    });
    if (!farmer) return res.status(404).json(fail('No farmer with that code', 'NOT_FOUND'));

    // Membership is expressed by tagging the farmer's listings with this FPO.
    const target = farmer.listings.filter((l) => l.fpoId === null);
    if (!target.length) {
      return res.status(409).json(
        fail('Farmer has no unassigned listings to attach', 'ALREADY_MEMBER')
      );
    }

    await prisma.produceListing.updateMany({
      where: { id: { in: target.map((l) => l.id) } },
      data: { fpoId: req.userId! },
    });

    res.status(201).json(
      ok({ farmerId: farmer.farmerId, attachedListings: target.length })
    );
  })
);

// GET /api/fpo/listings  — all produce listings attributed to this FPO
fpoModuleRouter.get(
  '/listings',
  asyncHandler(async (req: AuthRequest, res) => {
    const listings = await prisma.produceListing.findMany({
      where: { fpoId: req.userId! },
      include: { crop: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json(ok(listingsWithImages(listings)));
  })
);

// POST /api/fpo/listings
//   { cropName, quantity, expectedPrice, unit?, location?, qualityGrade?, harvestDate?, status? }
// Creates a ProduceListing owned by the FPO. A ProduceListing requires a
// farmerId (FK) but there is no Fpo table — an FPO aggregates member produce,
// so we attribute the listing to a member farmer when one exists, otherwise we
// (re)use a FarmerProfile owned by the FPO user so the FPO can list its own
// bulk / aggregated stock.
fpoModuleRouter.post(
  '/listings',
  asyncHandler(async (req: AuthRequest, res) => {
    const parsed = z
      .object({
        cropName: z.string().min(1),
        quantity: z.number().positive(),
        expectedPrice: z.number().positive(),
        unit: z.string().nullish(),
        location: z.string().nullish(),
        qualityGrade: z.string().nullish(),
        harvestDate: z.string().nullish(),
        status: z.string().nullish(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json(fail('cropName, quantity and expectedPrice are required', 'VALIDATION_ERROR'));
    }
    const b = parsed.data;

    const crop = await resolveCrop(b.cropName);

    let farmerId = (await memberIds(req.userId!))[0];
    if (!farmerId) {
      const existing = await prisma.farmerProfile.findUnique({
        where: { userId: req.userId! },
      });
      if (existing) {
        farmerId = existing.id;
      } else {
        // The first listing an FPO creates used to mint a FarmerProfile owned
        // by the FPO *user*. That single row then became the FPO's only
        // "member", so `memberIds()` returned the collective itself and every
        // member-derived view (settlements, procurement, aggregation) silently
        // reported one member with no orders. Post the stock under the first
        // real member instead; if there is none yet, refuse rather than
        // fabricate a member.
        const firstMember = await prisma.produceListing.findFirst({
          where: { fpoId: req.userId!, farmerId: { not: '' } },
          select: { farmerId: true },
        });
        if (!firstMember) {
          return res.status(400).json(
            fail(
              'Add a member farmer before publishing FPO stock — listings must be attributed to a member.',
              'NO_MEMBERS'
            )
          );
        }
        farmerId = firstMember.farmerId;
      }
    }

    const listing = await prisma.produceListing.create({
      data: {
        farmerId,
        fpoId: req.userId!,
        cropId: crop.id,
        cropName: b.cropName,
        quantity: b.quantity,
        availableQuantity: b.quantity,
        unit: b.unit || 'qtl',
        expectedPrice: b.expectedPrice,
        minimumOrderQuantity: 1,
        qualityGrade: b.qualityGrade || 'A',
        status: (b.status as any) || 'ACTIVE',
        harvestDate: b.harvestDate || null,
        location: b.location || '',
        images: '[]',
      },
    });

    res.status(201).json(ok(listing, 'Listing created'));
  })
);

// GET /api/fpo/inventory
fpoModuleRouter.get(
  '/inventory',
  asyncHandler(async (req: AuthRequest, res) => {
    const listings = await prisma.produceListing.findMany({
      where: { fpoId: req.userId! },
      select: { id: true, cropId: true, quantity: true, expectedPrice: true, status: true },
    });

    const crops = await prisma.crop.findMany({
      where: { id: { in: [...new Set(listings.map((l) => l.cropId))] } },
      select: { id: true, name: true, category: true },
    });
    const cropMap = new Map(crops.map((c) => [c.id, c]));

    const rows = new Map<
      string,
      { cropId: string; cropName: string; category: string | null; available: number; sold: number; value: number }
    >();
    for (const l of listings) {
      const crop = cropMap.get(l.cropId);
      const key = l.cropId;
      const row =
        rows.get(key) ??
        {
          cropId: key,
          cropName: crop?.name ?? 'Unknown',
          category: crop?.category ?? null,
          available: 0,
          sold: 0,
          value: 0,
        };
      if (l.status === 'ACTIVE') {
        row.available += l.quantity;
        row.value += l.quantity * l.expectedPrice;
      } else {
        row.sold += l.quantity;
      }
      rows.set(key, row);
    }

    const inventory = [...rows.values()].sort((a, b) => b.available - a.available);
    res.json(
      ok({
        inventory,
        total: inventory.length,
        totalAvailable: inventory.reduce((s, r) => s + r.available, 0),
        totalValue: inventory.reduce((s, r) => s + r.value, 0),
      })
    );
  })
);

// GET /api/fpo/aggregation
fpoModuleRouter.get(
  '/aggregation',
  asyncHandler(async (req: AuthRequest, res) => {
    const ids = await memberIds(req.userId!);
    const batches = await prisma.traceabilityBatch.findMany({
      where: { farmerId: { in: ids.length ? ids : ['__none__'] } },
      select: {
        id: true,
        batchCode: true,
        qualityGrade: true,
        verified: true,
        quantity: true,
        createdAt: true,
        cropId: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const crops = await prisma.crop.findMany({
      select: { id: true, name: true },
    });
    const cropMap = new Map(crops.map((c) => [c.id, c.name]));

    // Derive a real pooled value from the crop's latest market (mandi) modal
    // price x batch quantity, so the "Pool value" card is data-backed rather
    // than a hardcoded 0. Aggregation batches store quantity in quintals and
    // mandi modal prices are quoted per quintal.
    const mps = await prisma.marketPrice.findMany({
      where: { cropId: { in: crops.map((c) => c.id) } },
      select: { cropId: true, modalPrice: true, date: true },
      orderBy: { date: 'desc' },
    });
    const priceMap = new Map<string, number>();
    for (const m of mps) if (!priceMap.has(m.cropId)) priceMap.set(m.cropId, m.modalPrice);

    res.json(
      ok({
        batches: batches.map((b) => {
          const price = priceMap.get(b.cropId) ?? 0;
          return {
            id: b.id,
            batchCode: b.batchCode,
            status: b.verified ? 'GRADED' : 'LISTED',
            value: Math.round(Number(b.quantity) * price),
            createdAt: b.createdAt,
            supplier: null,
            items: [{ crop: cropMap.get(b.cropId) ?? 'Unknown', quantity: b.quantity }],
            totalQuantity: b.quantity,
            qualityGrade: b.qualityGrade ?? 'B',
          };
        }),
        total: batches.length,
      })
    );
  })
);

// POST /api/fpo/aggregation  { cropId, cropName }
fpoModuleRouter.post(
  '/aggregation',
  asyncHandler(async (req: AuthRequest, res) => {
    const parsed = z
      .object({
        cropId: z.string().min(1).optional(),
        cropName: z.string().min(1).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(fail('cropId or cropName is required', 'VALIDATION_ERROR'));
    }

    // Resolve the crop by id first, then by name, then create it. Callers
    // (the web client and the voice assistant) frequently pass a crop *name*
    // in the cropId slot, which used to 404 with "Crop not found".
    let crop = parsed.data.cropId
      ? await prisma.crop.findUnique({ where: { id: parsed.data.cropId } })
      : null;

    if (!crop) {
      const wanted = (parsed.data.cropName ?? parsed.data.cropId ?? '').trim();
      if (!wanted) {
        return res.status(400).json(fail('cropId or cropName is required', 'VALIDATION_ERROR'));
      }
      crop = await prisma.crop.findFirst({ where: { name: wanted } });
      if (!crop) {
        crop = await prisma.crop.create({ data: { name: wanted, category: 'GENERAL' } });
      }
    }
    if (!crop) return res.status(404).json(fail('Crop not found', 'NOT_FOUND'));

    const farmerId = (await memberIds(req.userId!))[0];
    if (!farmerId) return res.status(400).json(fail('FPO must have a member farmer before creating a batch', 'NO_MEMBERS'));

    const batch = await prisma.traceabilityBatch.create({
      data: {
        batchCode: `FPO-${Date.now()}`,
        cropId: crop.id,
        farmerId,
        quantity: 0,
        origin: 'FPO aggregation hub',
        harvestDate: new Date().toISOString().slice(0, 10),
      },
    });

    res.status(201).json(ok({ batch, cropName: crop.name }));
  })
);

// GET /api/fpo/payments
fpoModuleRouter.get(
  '/payments',
  asyncHandler(async (req: AuthRequest, res) => {
    const ids = await memberIds(req.userId!);
    if (!ids.length) return res.json(ok({ payments: [], total: 0 }));

    const payments = await prisma.payment.findMany({
      where: { farmerId: { in: ids } },
      include: {
        farmer: { select: { farmerId: true, user: { select: { name: true } } } },
        order: { select: { orderNumber: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(
      ok({
        payments: payments.map((p) => ({
          id: p.id,
          orderNumber: p.order?.orderNumber ?? null,
          farmer: p.farmer?.user?.name ?? p.farmer?.farmerId ?? null,
          amount: p.amount,
          status: p.status,
          method: p.method,
          paidAt: p.paidAt,
          createdAt: p.createdAt,
        })),
        total: payments.length,
        received: payments.filter((p) => p.status === 'PAID').reduce((s, p) => s + p.amount, 0),
        pending: payments
          .filter((p) => p.status === 'PENDING' || p.status === 'PROCESSING')
          .reduce((s, p) => s + p.amount, 0),
      })
    );
  })
);

// GET /api/fpo/settlements
fpoModuleRouter.get(
  '/settlements',
  asyncHandler(async (req: AuthRequest, res) => {
    const ids = await memberIds(req.userId!);
    if (!ids.length) return res.json(ok({ settlements: [], total: 0 }));

    const farmers = await prisma.farmerProfile.findMany({
      where: { id: { in: ids } },
      include: { user: { select: { name: true } } },
    });

    // Per-farmer payout position: realised order value vs what has been paid.
    const orders = await prisma.order.findMany({
      where: { farmerId: { in: ids } },
      select: { farmerId: true, status: true, totalAmount: true },
    });
    const payments = await prisma.payment.findMany({
      where: { farmerId: { in: ids } },
      select: { farmerId: true, status: true, amount: true },
    });

    const settlements = farmers.map((f) => {
      const earned = orders
        .filter((o) => o.farmerId === f.id && REALISED.includes(o.status))
        .reduce((s, o) => s + o.totalAmount, 0);
      const paid = payments
        .filter((p) => p.farmerId === f.id && p.status === 'PAID')
        .reduce((s, p) => s + p.amount, 0);
      return {
        farmerId: f.farmerId,
        name: f.user?.name ?? null,
        village: f.village,
        earned,
        paid,
        outstanding: Math.max(0, earned - paid),
      };
    });

    res.json(
      ok({
        settlements,
        total: settlements.length,
        totalOutstanding: settlements.reduce((s, r) => s + r.outstanding, 0),
      })
    );
  })
);

export default fpoModuleRouter;
