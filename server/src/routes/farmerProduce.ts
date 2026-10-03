import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authMiddleware } from '../middleware/auth.js';
import { asyncHandler, ok, fail } from '../config/response.js';
import { listingWithImages, listingsWithImages } from '../lib/images.js';
import { z } from 'zod';

const router = Router();
router.use(authMiddleware);

/**
 * Resolve a crop name to a Crop row, creating one if it does not yet exist.
 * The voice assistant only knows a crop *name* (e.g. "tomato"), never a
 * cropId, so this keeps the produce-create contract name-only.
 */
async function resolveCrop(cropName: string) {
  const name = cropName.trim();
  // NOTE: SQLite (this project's DB) does not support Prisma `mode: 'insensitive'`,
  // so we match by exact name. Crops are created by this route, so exact match is fine.
  let crop = await prisma.crop.findFirst({ where: { name } });
  if (crop) return crop;
  try {
    crop = await prisma.crop.create({ data: { name, category: 'GENERAL' } });
  } catch {
    // Race / unique-constraint: someone else created it concurrently.
    crop = await prisma.crop.findFirst({ where: { name } });
  }
  if (!crop) throw new Error(`Unable to resolve crop "${name}"`);
  return crop;
}

function requireFarmer(req: any) {
  return prisma.farmerProfile.findUnique({ where: { userId: req.userId! } });
}

// POST /api/farmer/produce
router.post('/produce', asyncHandler(async (req: any, res) => {
  const farmer = await requireFarmer(req);
  if (!farmer) return res.status(403).json(fail('Only farmers can add produce', 'FORBIDDEN'));

  const body = z
    .object({
      cropName: z.string(),
      quantity: z.number().positive(),
      expectedPrice: z.number().positive(),
      // `.nullish()` because callers (the voice tools) send explicit `null`
      // for fields they don't know, and SQLite/zod rejects bare `.optional()`.
      unit: z.string().nullish(),
      location: z.string().nullish(),
      qualityGrade: z.string().nullish(),
      harvestDate: z.string().nullish(),
      availableFrom: z.string().nullish(),
      status: z.string().nullish(),
    })
    .parse(req.body);

  const crop = await resolveCrop(body.cropName);

  const listing = await prisma.produceListing.create({
    data: {
      farmerId: farmer.id,
      cropId: crop.id,
      cropName: body.cropName,
      quantity: body.quantity,
      availableQuantity: body.quantity,
      unit: body.unit || 'qtl',
      expectedPrice: body.expectedPrice,
      qualityGrade: body.qualityGrade || 'A',
      harvestDate: body.harvestDate || body.availableFrom || null,
      location: body.location || '',
      status: (body.status as any) || 'ACTIVE',
      minimumOrderQuantity: 1,
      images: '[]',
    },
  });

  res.status(201).json(ok(listingWithImages(listing), 'Produce created'));
}));

// GET /api/farmer/produce (current farmer's listings)
router.get('/produce', asyncHandler(async (req: any, res) => {
  const farmer = await requireFarmer(req);
  const listings = await prisma.produceListing.findMany({
    where: { farmerId: farmer?.id },
    include: { crop: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(ok(listingsWithImages(listings)));
}));

// GET /api/farmer/produce/:id
router.get('/produce/:id', asyncHandler(async (req: any, res) => {
  const listing = await prisma.produceListing.findUnique({
    where: { id: req.params.id },
    include: { crop: true },
  });
  if (!listing) return res.status(404).json(fail('Listing not found', 'NOT_FOUND'));
  res.json(ok(listingWithImages(listing)));
}));

// PUT /api/farmer/produce/:id
router.put('/produce/:id', asyncHandler(async (req: any, res) => {
  const farmer = await requireFarmer(req);
  if (!farmer) return res.status(403).json(fail('Not authorized', 'FORBIDDEN'));

  const listing = await prisma.produceListing.findUnique({ where: { id: req.params.id } });
  if (!listing) return res.status(404).json(fail('Listing not found', 'NOT_FOUND'));
  if (listing.farmerId !== farmer.id)
    return res.status(403).json(fail('Not authorized', 'FORBIDDEN'));

  const { expectedPrice, quantity, location, qualityGrade, status } = req.body;
  const data: any = {};
  if (expectedPrice !== undefined) data.expectedPrice = expectedPrice;
  if (quantity !== undefined) {
    data.quantity = quantity;
    data.availableQuantity = quantity;
  }
  if (location !== undefined) data.location = location;
  if (qualityGrade !== undefined) data.qualityGrade = qualityGrade;
  if (status !== undefined) data.status = status;

  const updated = await prisma.produceListing.update({
    where: { id: req.params.id },
    data,
  });
  res.json(ok(listingWithImages(updated), 'Produce updated'));
}));

// DELETE /api/farmer/produce/:id
router.delete('/produce/:id', asyncHandler(async (req: any, res) => {
  const farmer = await requireFarmer(req);
  if (!farmer) return res.status(403).json(fail('Not authorized', 'FORBIDDEN'));

  const listing = await prisma.produceListing.findUnique({ where: { id: req.params.id } });
  if (!listing) return res.status(404).json(fail('Listing not found', 'NOT_FOUND'));
  if (listing.farmerId !== farmer.id)
    return res.status(403).json(fail('Not authorized', 'FORBIDDEN'));

  await prisma.produceListing.delete({ where: { id: req.params.id } });
  res.json(ok(null, 'Produce deleted'));
}));

export default router;
