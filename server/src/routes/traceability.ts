import { Router } from 'express';
import { prisma } from '../index.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler, ok, fail } from '../config/response.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();

// Public: GET /api/traceability/:batchCode
router.get('/:batchCode', asyncHandler(async (req, res) => {
  const batch = await prisma.traceabilityBatch.findUnique({
    where: { batchCode: req.params.batchCode },
    include: {
      events: { orderBy: { timestamp: 'asc' } },
      produce: { select: { cropName: true, qualityGrade: true, harvestDate: true, images: true } },
      farmer: { select: { village: true, district: true, state: true, verificationStatus: true } },
    },
  });

  if (!batch) return res.status(404).json(fail('Batch not found', 'NOT_FOUND'));

  // Return only safe/public information
  res.json(ok({
    batchCode: batch.batchCode,
    cropName: batch.produce?.cropName,
    qualityGrade: batch.produce?.qualityGrade,
    harvestDate: batch.produce?.harvestDate,
    origin: batch.origin,
    destination: batch.destination,
    status: batch.events.length > 0 ? batch.events[batch.events.length - 1].eventType : 'UNKNOWN',
    events: batch.events.map((e) => ({
      eventType: e.eventType,
      location: e.location,
      description: e.description,
      timestamp: e.timestamp,
    })),
    verified: batch.farmer?.verificationStatus === 'VERIFIED',
  }));
}));

// Authenticated: GET /api/traceability
router.get('/', authenticate, asyncHandler(async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!profile) return res.status(404).json(fail('Profile not found', 'NOT_FOUND'));

  const batches = await prisma.traceabilityBatch.findMany({
    where: { farmerId: profile.id },
    include: { events: { orderBy: { timestamp: 'desc' }, take: 5 }, produce: { select: { cropName: true, qualityGrade: true } } },
    orderBy: { createdAt: 'desc' },
  });

  res.json(ok(batches));
}));

// POST /api/traceability/:batchCode/events - add trace event
router.post('/:batchCode/events', authenticate, asyncHandler(async (req: AuthRequest, res) => {
  const batch = await prisma.traceabilityBatch.findFirst({
    where: { batchCode: req.params.batchCode, farmerId: (await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } }))?.id },
  });
  if (!batch) return res.status(404).json(fail('Batch not found', 'NOT_FOUND'));

  const event = await prisma.traceabilityEvent.create({
    data: { batchId: batch.id, eventType: req.body.eventType, location: req.body.location, description: req.body.description },
  });
  res.status(201).json(ok(event));
}));

export default router;
