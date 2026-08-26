import { Router } from 'express';
import { prisma } from '../index.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler, ok, fail } from '../config/response.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();

// GET /api/marketplace - public listings
router.get('/', asyncHandler(async (req, res) => {
  const { crop, location, minQty, maxPrice, quality, page = '1', limit = '20' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = { status: 'ACTIVE' };

  if (crop) where.produce = { cropName: { contains: String(crop), mode: 'insensitive' } };
  if (location) where.produce = { ...where.produce, location: { contains: String(location), mode: 'insensitive' } };
  if (minQty) where.produce = { ...where.produce, availableQuantity: { gte: Number(minQty) } };
  if (maxPrice) where.produce = { ...where.produce, expectedPrice: { lte: Number(maxPrice) } };
  if (quality) where.produce = { ...where.produce, qualityGrade: quality };

  const [listings, total] = await Promise.all([
    prisma.marketplaceListing.findMany({
      where,
      skip,
      take: Number(limit),
      orderBy: { createdAt: 'desc' },
      include: {
        produce: {
          include: {
            farmer: { select: { id: true, code: true, village: true, district: true, state: true, verificationStatus: true } },
          },
        },
        offers: { where: { status: 'PENDING' } },
      },
    }),
    prisma.marketplaceListing.count({ where }),
  ]);

  res.json(ok({ listings, total, page: Number(page), limit: Number(limit) }));
}));

// GET /api/marketplace/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const listing = await prisma.marketplaceListing.findUnique({
    where: { id: req.params.id },
    include: {
      produce: { include: { farmer: true } },
      offers: { include: { /* farmer offer details */ }, orderBy: { createdAt: 'desc' } },
    },
  });
  if (!listing) return res.status(404).json(fail('Listing not found', 'NOT_FOUND'));
  // Increment view count
  await prisma.marketplaceListing.update({ where: { id: listing.id }, data: { viewCount: { increment: 1 } } });
  res.json(ok(listing));
}));

// POST /api/marketplace/:id/offer - farmer makes an offer
router.post('/:id/offer', authenticate, asyncHandler(async (req: AuthRequest, res) => {
  if (req.user!.role !== 'FARMER') return res.status(403).json(fail('Only farmers can make offers', 'FORBIDDEN'));
  const profile = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));

  const listing = await prisma.marketplaceListing.findUnique({ where: { id: req.params.id } });
  if (!listing) return res.status(404).json(fail('Listing not found', 'NOT_FOUND'));
  if (listing.status !== 'ACTIVE') return res.status(400).json(fail('Listing is not active', 'LISTING_INACTIVE'));

  const { quantity, pricePerUnit, message, produceId } = req.body;
  const totalAmount = quantity * pricePerUnit;

  const offer = await prisma.farmerOffer.create({
    data: {
      listingId: listing.id,
      farmerId: profile.id,
      produceId: produceId || null,
      quantity,
      pricePerUnit,
      totalAmount,
      message,
      status: 'PENDING',
    },
  });

  // Notify marketplace owner (buyer/FPO)
  res.status(201).json(ok(offer, 'Offer submitted'));
}));

export default router;
