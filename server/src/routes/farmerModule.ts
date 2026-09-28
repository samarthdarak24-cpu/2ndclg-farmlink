// Farmer module endpoints that are not covered by farmerProduceRouter.
//
//   GET/PUT  /api/farmer/profile            profile details
//   GET/POST /api/farmer/farms              farm list, create
//   PUT      /api/farmer/farms/:id          update a farm
//   POST     /api/farmer/farms/:id/crops    attach a crop to a farm
//   PUT      /api/farmer/notifications/read-all   mark every notification read
//
// Mounted at /api/farmer alongside farmerProduceRouter.

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authMiddleware, requireRole, type AuthRequest } from '../middleware/auth.js';
import { asyncHandler, ok, fail } from '../config/response.js';

export const farmerModuleRouter = Router();

farmerModuleRouter.use(authMiddleware);
farmerModuleRouter.use(requireRole('FARMER', 'ADMIN'));

async function requireProfile(userId: string) {
  return prisma.farmerProfile.findUnique({ where: { userId } });
}

// PUT /api/farmer/notifications/read-all
// Declared BEFORE any '/notifications/:id' style route so it is not captured.
farmerModuleRouter.put(
  '/notifications/read-all',
  asyncHandler(async (req: AuthRequest, res) => {
    const result = await prisma.notification.updateMany({
      where: { userId: req.userId!, read: false },
      data: { read: true },
    });
    res.json(ok({ updated: result.count }));
  })
);

// GET /api/farmer/profile
farmerModuleRouter.get(
  '/profile',
  asyncHandler(async (req: AuthRequest, res) => {
    const profile = await requireProfile(req.userId!);
    if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));
    res.json(ok(profile));
  })
);

// PUT /api/farmer/profile
farmerModuleRouter.put(
  '/profile',
  asyncHandler(async (req: AuthRequest, res) => {
    const schema = z.object({
      village: z.string().optional(),
      district: z.string().optional(),
      state: z.string().optional(),
      pincode: z.string().optional(),
      totalLandArea: z.number().nonnegative().optional(),
      landUnit: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(fail('Invalid profile payload', 'VALIDATION_ERROR'));
    }

    const profile = await requireProfile(req.userId!);
    if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));

    const updated = await prisma.farmerProfile.update({
      where: { id: profile.id },
      data: parsed.data,
    });
    res.json(ok(updated));
  })
);

// GET /api/farmer/farms
farmerModuleRouter.get(
  '/farms',
  asyncHandler(async (req: AuthRequest, res) => {
    const profile = await requireProfile(req.userId!);
    if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));

    const farms = await prisma.farm.findMany({
      where: { farmerId: profile.id },
      include: { plots: true },
      orderBy: { createdAt: 'asc' },
    });

    const totalAcreage = farms.reduce((s, f) => s + (f.totalArea ?? 0), 0);
    res.json(ok({ farms, total: farms.length, totalAcreage }));
  })
);

// POST /api/farmer/farms
farmerModuleRouter.post(
  '/farms',
  asyncHandler(async (req: AuthRequest, res) => {
    const schema = z.object({
      name: z.string().min(1),
      // Farm.location is a single required string in the schema.
      location: z.string().optional(),
      village: z.string().optional(),
      district: z.string().optional(),
      state: z.string().optional(),
      totalArea: z.number().nonnegative().optional(),
      soilType: z.string().optional(),
      irrigationType: z.string().optional(),
      latitude: z.number().optional(),
      longitude: z.number().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(fail('Invalid farm payload', 'VALIDATION_ERROR'));
    }

    const profile = await requireProfile(req.userId!);
    if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));

    const { village, district, state, location, ...rest } = parsed.data;
    const farm = await prisma.farm.create({
      data: {
        ...rest,
        // Compose a location string when the caller supplies address parts only.
        location:
          location ??
          [village ?? profile.village, district ?? profile.district, state ?? profile.state]
            .filter(Boolean)
            .join(', '),
        totalArea: parsed.data.totalArea ?? 0,
        farmerId: profile.id,
      },
    });
    res.status(201).json(ok(farm));
  })
);

// PUT /api/farmer/farms/:id
farmerModuleRouter.put(
  '/farms/:id',
  asyncHandler(async (req: AuthRequest, res) => {
    const profile = await requireProfile(req.userId!);
    if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));

    // Scope the lookup to the caller's own farms so one farmer cannot edit another's.
    const existing = await prisma.farm.findFirst({
      where: { id: req.params.id, farmerId: profile.id },
    });
    if (!existing) return res.status(404).json(fail('Farm not found', 'NOT_FOUND'));

    const schema = z.object({
      name: z.string().min(1).optional(),
      location: z.string().optional(),
      totalArea: z.number().nonnegative().optional(),
      soilType: z.string().optional(),
      irrigationType: z.string().optional(),
      latitude: z.number().optional(),
      longitude: z.number().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(fail('Invalid farm payload', 'VALIDATION_ERROR'));
    }

    const farm = await prisma.farm.update({ where: { id: existing.id }, data: parsed.data });
    res.json(ok(farm));
  })
);

// POST /api/farmer/farms/:id/crops
farmerModuleRouter.post(
  '/farms/:id/crops',
  asyncHandler(async (req: AuthRequest, res) => {
    const profile = await requireProfile(req.userId!);
    if (!profile) return res.status(404).json(fail('Farmer profile not found', 'NOT_FOUND'));

    const farm = await prisma.farm.findFirst({
      where: { id: req.params.id, farmerId: profile.id },
    });
    if (!farm) return res.status(404).json(fail('Farm not found', 'NOT_FOUND'));

    // Accept either a real cropId or a human crop name. The web client's
    // addFarmCrop() helper passes whatever the caller has to hand, which is
    // usually the crop name, so resolving (and lazily creating) by name keeps
    // that call from failing on vocabulary alone.
    const schema = z.object({
      cropId: z.string().min(1).optional(),
      cropName: z.string().min(1).optional(),
      name: z.string().optional(),
      area: z.number().nonnegative().optional(),
      plantingDate: z.string().optional(),
      expectedHarvestDate: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(fail('Invalid crop payload', 'VALIDATION_ERROR'));
    }

    let cropId = parsed.data.cropId;
    if (!cropId) {
      const wanted = (parsed.data.cropName ?? parsed.data.name ?? '').trim();
      if (!wanted) {
        return res.status(400).json(fail('Provide cropId or cropName', 'VALIDATION_ERROR'));
      }
      const found = await prisma.crop.findFirst({
        where: { name: { equals: wanted } },
      });
      cropId = found?.id
        ?? (await prisma.crop.create({ data: { name: wanted, category: 'GENERAL' } })).id;
    }

    const crop = await prisma.crop.findUnique({ where: { id: cropId } });
    if (!crop) return res.status(404).json(fail('Crop not found', 'NOT_FOUND'));

    const toDate = (v?: string) => (v ? new Date(v) : undefined);
    const plot = await prisma.farmPlot.create({
      data: {
        farmId: farm.id,
        cropId,
        // FarmPlot.name is required — default to the crop's own name.
        name: parsed.data.name ?? crop.name,
        area: parsed.data.area ?? 0,
        plantingDate: toDate(parsed.data.plantingDate),
        expectedHarvestDate: toDate(parsed.data.expectedHarvestDate),
      },
    });
    res.status(201).json(ok(plot));
  })
);

export default farmerModuleRouter;
