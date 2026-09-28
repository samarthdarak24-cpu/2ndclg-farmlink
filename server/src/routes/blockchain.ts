import { Router } from 'express';
import crypto from 'crypto';
import { asyncHandler, ok, fail } from '../config/response.js';
import { authenticate } from '../middleware/auth.js';
import type { AuthRequest } from '../middleware/auth.js';
import { prisma } from '../lib/prisma.js';

const router = Router();

function sha256(data: string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

interface TraceRecord {
  id: string;
  batchCode: string;
  product: string;
  farmerId: string;
  farmerName: string;
  origin: string;
  harvestDate: string;
  qualityGrade: string;
  currentHolder: string;
  journey: {
    stage: string;
    location: string;
    timestamp: string;
    verified: boolean;
    hash: string;
    actor: string;
  }[];
  certifications: { name: string; issuer: string; validUntil: string }[];
  nftCertId?: string;
  consumerViews: number;
  trustScore: number;
  createdAt: string;
}

interface SmartContract {
  id: string;
  name: string;
  type: 'QUALITY_GUARANTEE' | 'PAYMENT_ESCROW' | 'DELIVERY_CONDITIONS' | 'PRICE_LOCK';
  status: 'ACTIVE' | 'COMPLETED' | 'DISPUTED';
  executions: number;
  totalValue: number;
  conditions: { name: string; status: 'pending' | 'met' | 'failed'; progress: number }[];
  createdAt: string;
}

const traces: TraceRecord[] = [
  {
    id: 'T001', batchCode: 'KNX-TMT-2026-01000', product: 'Tomatoes',
    farmerId: 'F001', farmerName: 'Ramesh Kumar', origin: 'Nashik, Maharashtra',
    harvestDate: '2026-08-20', qualityGrade: 'A+', currentHolder: 'FPO Hub',
    journey: [
      { stage: 'Farm Origin', location: 'Nashik Farm', timestamp: '2026-08-20T08:00:00Z', verified: true, hash: sha256('T001-origin'), actor: 'Farmer' },
      { stage: 'Quality Check', location: 'FPO Center', timestamp: '2026-08-20T14:00:00Z', verified: true, hash: sha256('T001-quality'), actor: 'FPO Inspector' },
      { stage: 'Aggregation', location: 'FPO Hub', timestamp: '2026-08-21T10:00:00Z', verified: true, hash: sha256('T001-agg'), actor: 'FPO System' },
      { stage: 'Shipment Dispatch', location: 'Nashik Logistics', timestamp: '2026-08-22T06:00:00Z', verified: true, hash: sha256('T001-ship'), actor: 'Logistics Partner' },
      { stage: 'In Transit', location: 'Mumbai Highway', timestamp: '2026-08-22T12:00:00Z', verified: true, hash: sha256('T001-transit'), actor: 'GPS Tracker' },
    ],
    certifications: [
      { name: 'Organic Certification', issuer: 'APEDA', validUntil: '2027-08-20' },
      { name: 'Quality Grade A+', issuer: 'KisanNexus AI', validUntil: 'Permanent' },
    ],
    nftCertId: 'NFT-KNX-0xA1B2C3D4',
    consumerViews: 1247,
    trustScore: 98,
    createdAt: '2026-08-20T08:00:00Z',
  },
  {
    id: 'T002', batchCode: 'KNX-ONI-2026-01001', product: 'Red Onion',
    farmerId: 'F002', farmerName: 'Suresh Patel', origin: 'Pune, Maharashtra',
    harvestDate: '2026-08-18', qualityGrade: 'A', currentHolder: 'Buyer Warehouse',
    journey: [
      { stage: 'Farm Origin', location: 'Pune Farm', timestamp: '2026-08-18T07:00:00Z', verified: true, hash: sha256('T002-origin'), actor: 'Farmer' },
      { stage: 'Quality Check', location: 'FPO Center', timestamp: '2026-08-18T13:00:00Z', verified: true, hash: sha256('T002-quality'), actor: 'FPO Inspector' },
      { stage: 'Packaging', location: 'FPO Packing Unit', timestamp: '2026-08-19T09:00:00Z', verified: true, hash: sha256('T002-pack'), actor: 'Packing Staff' },
      { stage: 'Dispatched', location: 'Pune Hub', timestamp: '2026-08-20T05:00:00Z', verified: true, hash: sha256('T002-dispatch'), actor: 'Logistics' },
    ],
    certifications: [
      { name: 'GAP Certified', issuer: 'FAO', validUntil: '2026-12-31' },
    ],
    consumerViews: 832,
    trustScore: 95,
    createdAt: '2026-08-18T07:00:00Z',
  },
];

const contracts: SmartContract[] = [
  {
    id: 'SC001', name: 'Quality Guarantee', type: 'QUALITY_GUARANTEE',
    status: 'ACTIVE', executions: 24, totalValue: 240000,
    conditions: [
      { name: 'AI Quality Score ≥ 85/100', status: 'met', progress: 100 },
      { name: 'Verified Origin', status: 'met', progress: 100 },
      { name: 'Blockchain Recorded', status: 'met', progress: 100 },
    ],
    createdAt: '2026-08-01T00:00:00Z',
  },
  {
    id: 'SC002', name: 'Payment Escrow', type: 'PAYMENT_ESCROW',
    status: 'ACTIVE', executions: 18, totalValue: 180000,
    conditions: [
      { name: 'Advance 20% on Order', status: 'met', progress: 100 },
      { name: 'Dispatch 40% on Shipment', status: 'pending', progress: 0 },
      { name: 'Delivery 30% on Receipt', status: 'pending', progress: 0 },
      { name: 'Final 10% after 7 days', status: 'pending', progress: 0 },
    ],
    createdAt: '2026-08-05T00:00:00Z',
  },
  {
    id: 'SC003', name: 'Price Lock Contract', type: 'PRICE_LOCK',
    status: 'COMPLETED', executions: 32, totalValue: 320000,
    conditions: [
      { name: 'Fixed Price ₹2800/Qtl', status: 'met', progress: 100 },
      { name: 'Min Quality Grade B+', status: 'met', progress: 100 },
      { name: 'Delivery within 7 days', status: 'met', progress: 100 },
    ],
    createdAt: '2026-07-20T00:00:00Z',
  },
];

/**
 * Project real TraceabilityBatch rows onto the TraceRecord shape the UI reads.
 *
 * These endpoints used to serve only the hardcoded `traces` demo array, whose
 * farmerId values ('F001'/'F002') can never match a real cuid, so
 * GET /trace always returned an empty list and the traceability and verify
 * screens had nothing to show. Reading the database makes the feature real.
 *
 * Passing no farmerId returns every batch (used for buyer/admin viewers).
 */
async function loadDbTraces(farmerId?: string): Promise<TraceRecord[]> {
  const batches = await prisma.traceabilityBatch.findMany({
    where: farmerId ? { farmerId } : undefined,
    include: { events: { orderBy: { timestamp: 'asc' } } },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  if (!batches.length) return [];

  const cropIds = [...new Set(batches.map((b) => b.cropId))];
  const crops = await prisma.crop.findMany({ where: { id: { in: cropIds } } });
  const cropName = new Map(crops.map((c) => [c.id, c.name]));

  return batches.map((b) => ({
    id: b.id,
    batchCode: b.batchCode,
    product: cropName.get(b.cropId) ?? 'Produce',
    farmerId: b.farmerId,
    farmerName: '',
    origin: b.origin,
    harvestDate: b.harvestDate,
    qualityGrade: b.qualityGrade ?? 'B',
    currentHolder: b.events.length ? b.events[b.events.length - 1].location ?? 'In transit' : 'Farm',
    journey: b.events.map((e) => ({
      stage: e.eventType,
      location: e.location ?? b.origin,
      timestamp: e.timestamp.toISOString(),
      verified: Boolean(e.blockchainHash),
      hash: e.blockchainHash ?? sha256(`${b.batchCode}-${e.eventType}-${e.timestamp.toISOString()}`),
      actor: e.actor ?? 'System',
    })),
    certifications: [],
    consumerViews: 0,
    trustScore: b.verified ? 95 : 88,
    createdAt: b.createdAt.toISOString(),
  }));
}

/** Find one trace by batch code across the database and the demo records. */
async function findTrace(batchCode: string): Promise<TraceRecord | undefined> {
  const dbTraces = await loadDbTraces();
  return (
    dbTraces.find((t) => t.batchCode === batchCode || t.id === batchCode) ??
    traces.find((t) => t.batchCode === batchCode || t.id === batchCode)
  );
}

router.get(
  '/trace/:batchCode',
  asyncHandler(async (req, res) => {
    const trace = await findTrace(req.params.batchCode);
    if (!trace) return res.status(404).json(fail('Trace record not found', 'NOT_FOUND'));
    res.json(ok(trace));
  })
);

router.get(
  '/trace',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    // Prefer the signed-in user's own batches; fall back to every batch so
    // buyers and admins can still browse the chain.
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
    let dbTraces = await loadDbTraces(farmer?.id);
    if (!dbTraces.length) dbTraces = await loadDbTraces();

    const demoTraces = traces.filter((t) => t.farmerId === req.user!.id);
    res.json(ok([...dbTraces, ...demoTraces]));
  })
);

router.post(
  '/trace',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { product, farmerName, origin, harvestDate, qualityGrade } = req.body;
    if (!product || !origin) return res.status(400).json(fail('Product and origin required', 'VALIDATION'));

    const trace: TraceRecord = {
      id: `T${Date.now().toString(36).toUpperCase()}`,
      batchCode: `KNX-${product.toUpperCase().slice(0, 3)}-2026-${String(traces.length + 1000).padStart(5, '0')}`,
      product, farmerId: req.user!.id, farmerName: farmerName || req.user!.name || 'Unknown',
      origin, harvestDate: harvestDate || new Date().toISOString().split('T')[0],
      qualityGrade: qualityGrade || 'B+', currentHolder: 'Farm',
      journey: [{
        stage: 'Farm Origin', location: origin,
        timestamp: new Date().toISOString(),
        verified: true, hash: sha256(`${Date.now()}-origin`), actor: 'Farmer',
      }],
      certifications: [],
      consumerViews: 0, trustScore: 92,
      createdAt: new Date().toISOString(),
    };
    traces.push(trace);
    res.json(ok(trace, 'Trace record created'));
  })
);

router.post(
  '/trace/:batchCode/verify',
  asyncHandler(async (req, res) => {
    const trace = await findTrace(req.params.batchCode);
    if (!trace) return res.status(404).json(fail('Trace record not found', 'NOT_FOUND'));

    const validHashes = trace.journey.every(j => j.hash.length === 64);
    trace.consumerViews += 1;

    res.json(ok({
      verified: validHashes,
      batchCode: trace.batchCode,
      product: trace.product,
      trustScore: trace.trustScore,
      stagesCount: trace.journey.length,
      allHashesValid: validHashes,
    }, 'Verification complete'));
  })
);

router.get(
  '/contracts',
  asyncHandler(async (_req, res) => {
    res.json(ok(contracts));
  })
);

router.get(
  '/contracts/:id',
  asyncHandler(async (req, res) => {
    const contract = contracts.find(c => c.id === req.params.id);
    if (!contract) return res.status(404).json(fail('Contract not found', 'NOT_FOUND'));
    res.json(ok(contract));
  })
);

router.post(
  '/contracts/:id/simulate',
  asyncHandler(async (req, res) => {
    const contract = contracts.find(c => c.id === req.params.id);
    if (!contract) return res.status(404).json(fail('Contract not found', 'NOT_FOUND'));

    for (let i = 0; i < contract.conditions.length; i++) {
      if (contract.conditions[i].status === 'pending') {
        contract.conditions[i].status = 'met';
        contract.conditions[i].progress = 100;
        break;
      }
    }

    contract.executions += 1;
    if (contract.conditions.every(c => c.status === 'met')) {
      contract.status = 'COMPLETED';
    }

    res.json(ok(contract, 'Simulation advanced'));
  })
);

router.get(
  '/dashboard',
  authenticate,
  asyncHandler(async (_req, res) => {
    // Merge the real batches with the demo records so the dashboard reflects
    // actual platform activity rather than only the fixtures.
    const dbTraces = await loadDbTraces();
    const all = [...dbTraces, ...traces];
    const safeAvg = all.length
      ? Math.round(all.reduce((s, t) => s + t.trustScore, 0) / all.length)
      : 0;

    res.json(ok({
      totalRecords: all.length,
      verifiedRecords: all.filter(t => t.journey.every(j => j.verified)).length,
      totalBlocks: all.reduce((s, t) => s + t.journey.length, 0),
      activeContracts: contracts.filter(c => c.status === 'ACTIVE').length,
      totalVolume: contracts.reduce((s, c) => s + c.totalValue, 0),
      avgTrustScore: safeAvg,
    }));
  })
);

export default router;
