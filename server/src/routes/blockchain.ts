import { Router } from 'express';
import crypto from 'crypto';
import { asyncHandler, ok, fail } from '../config/response.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import type { AuthRequest } from '../middleware/auth.js';
import { prisma } from '../lib/prisma.js';
import { blockchainService } from '../services/blockchain.service.js';

const router = Router();

function sha256(data: string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

// Track consumer/verifier lookups per batch code during server uptime so
// verification scans visibly increment consumerViews.
const batchViewCounts = new Map<string, number>();

interface RoleScope {
  userId: string;
  role: string;
  farmerIds: string[];
  buyerId: string | null;
}

async function resolveScope(userId: string, roleHint?: string): Promise<RoleScope> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, email: true },
  });
  const role = String(user?.role ?? roleHint ?? 'FARMER').toUpperCase();

  if (role === 'FARMER') {
    const farmer = await prisma.farmerProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    return { userId, role, farmerIds: farmer ? [farmer.id] : [], buyerId: null };
  }

  if (role === 'FPO') {
    const listings = await prisma.produceListing.findMany({
      where: { fpoId: userId },
      select: { farmerId: true },
      distinct: ['farmerId'],
    });
    return {
      userId,
      role,
      farmerIds: listings.map((l) => l.farmerId).filter(Boolean),
      buyerId: null,
    };
  }

  if (role === 'BUYER') {
    const buyer = user?.email
      ? await prisma.buyer.findFirst({
          where: { OR: [{ email: user.email }, { email: userId }] },
          select: { id: true },
        })
      : null;
    return { userId, role, farmerIds: [], buyerId: buyer?.id ?? null };
  }

  return { userId, role, farmerIds: [], buyerId: null };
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
  verified: boolean;
  journey: {
    stage: string;
    location: string;
    timestamp: string;
    verified: boolean;
    hash: string;
    actor: string;
  }[];
  certifications: { name: string; issuer: string; validUntil: string; certificateNumber?: string }[];
  nftCertId?: string;
  consumerViews: number;
  trustScore: number;
  createdAt: string;
}

/**
 * Project real TraceabilityBatch rows onto the shape the UI reads.
 * Filters out empty 0-quantity 0-event QA shells unless explicitly requested.
 */
async function loadDbTraces(opts?: {
  farmerIds?: string[];
  batchCodeOrId?: string;
  includeEmpty?: boolean;
}): Promise<TraceRecord[]> {
  const where: any = {};
  if (opts?.batchCodeOrId) {
    where.OR = [{ batchCode: opts.batchCodeOrId }, { id: opts.batchCodeOrId }];
  } else if (opts?.farmerIds) {
    where.farmerId = { in: opts.farmerIds.length ? opts.farmerIds : ['__none__'] };
  }

  const batches = await prisma.traceabilityBatch.findMany({
    where,
    include: { events: { orderBy: { timestamp: 'asc' } } },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  const filtered = opts?.includeEmpty || opts?.batchCodeOrId
    ? batches
    : batches.filter((b) => Number(b.quantity) > 0 || b.events.length > 0);

  if (!filtered.length) return [];

  const cropIds = [...new Set(filtered.map((b) => b.cropId))];
  const farmerIds = [...new Set(filtered.map((b) => b.farmerId))];
  const [crops, farmers, certificates] = await Promise.all([
    prisma.crop.findMany({ where: { id: { in: cropIds } } }),
    prisma.farmerProfile.findMany({
      where: { id: { in: farmerIds } },
      include: { user: { select: { name: true } } },
    }),
    prisma.qualityCertificate.findMany({
      where: { scan: { cropId: { in: cropIds } } },
      include: { scan: { select: { cropId: true, farmerId: true, grade: true, overallScore: true } } },
      orderBy: { issuedAt: 'desc' },
      take: 200,
    }),
  ]);

  const cropName = new Map(crops.map((c) => [c.id, c.name]));
  const farmerName = new Map(farmers.map((f) => [f.id, f.user?.name ?? f.farmerId ?? 'Farmer']));
  const certByCropFarmer = new Map<string, typeof certificates>();
  for (const cert of certificates) {
    const key = `${cert.scan.cropId}:${cert.scan.farmerId}`;
    const list = certByCropFarmer.get(key) ?? [];
    list.push(cert);
    certByCropFarmer.set(key, list);
  }

  return filtered.map((b) => {
    const certs = certByCropFarmer.get(`${b.cropId}:${b.farmerId}`) ?? [];
    const latestCert = certs[0];
    const journey = b.events.map((e) => ({
      stage: e.eventType,
      location: e.location ?? b.origin,
      timestamp: e.timestamp.toISOString(),
      verified: Boolean(e.blockchainHash),
      hash: e.blockchainHash ?? sha256(`${b.batchCode}-${e.eventType}-${e.timestamp.toISOString()}`),
      actor: e.actor ?? 'System',
    }));
    const verifiedStages = journey.filter((j) => j.verified).length;
    const stageRatio = journey.length ? verifiedStages / journey.length : 0;
    const computedTrust = Math.min(
      100,
      Math.round(
        (journey.length > 0 ? 55 + stageRatio * 30 : 40)
        + (b.verified ? 10 : 0)
        + (latestCert ? 5 : 0),
      ),
    );
    const isVerified = Boolean(b.verified || (journey.length > 0 && verifiedStages === journey.length));

    return {
      id: b.id,
      batchCode: b.batchCode,
      product: cropName.get(b.cropId) ?? 'Produce',
      farmerId: b.farmerId,
      farmerName: farmerName.get(b.farmerId) ?? 'Farmer',
      origin: b.origin,
      harvestDate: b.harvestDate,
      qualityGrade: b.qualityGrade ?? latestCert?.scan.grade ?? 'B',
      currentHolder: b.events.length ? b.events[b.events.length - 1].location ?? b.origin : b.origin,
      verified: isVerified,
      journey,
      certifications: latestCert
        ? [{
            name: `Quality Grade ${latestCert.scan.grade ?? b.qualityGrade ?? 'B'} (${Math.round(latestCert.scan.overallScore ?? 0)}/100)`,
            issuer: 'KisanNexus Quality Ledger',
            validUntil: 'Permanent',
            certificateNumber: latestCert.certificateNumber,
          }]
        : [],
      nftCertId: latestCert?.certificateNumber,
      consumerViews: batchViewCounts.get(b.batchCode) ?? 0,
      trustScore: computedTrust,
      createdAt: b.createdAt.toISOString(),
    };
  });
}

async function loadTracesForScope(scope: RoleScope): Promise<TraceRecord[]> {
  if (scope.role === 'ADMIN') {
    return loadDbTraces();
  }
  if (scope.role === 'FARMER' || scope.role === 'FPO') {
    return loadDbTraces({ farmerIds: scope.farmerIds });
  }
  if (scope.role === 'BUYER' && scope.buyerId) {
    const orders = await prisma.order.findMany({
      where: { buyerId: scope.buyerId },
      select: { farmerId: true },
      distinct: ['farmerId'],
    });
    const orderedFarmerIds = orders.map((o) => o.farmerId).filter(Boolean);
    if (orderedFarmerIds.length) {
      const scoped = await loadDbTraces({ farmerIds: orderedFarmerIds });
      if (scoped.length) return scoped;
    }
  }
  return loadDbTraces();
}

/** Find one trace by batch code, id, or linked certificate number. */
async function findTrace(query: string): Promise<TraceRecord | undefined> {
  const direct = await loadDbTraces({ batchCodeOrId: query, includeEmpty: true });
  if (direct[0]) return direct[0];

  const cert = await prisma.qualityCertificate.findFirst({
    where: {
      OR: [{ certificateNumber: query }, { verificationHash: query }],
    },
    include: { scan: { select: { cropId: true, farmerId: true } } },
  });
  if (cert) {
    const matches = await loadDbTraces({ farmerIds: [cert.scan.farmerId] });
    return matches.find((t) => t.nftCertId === cert.certificateNumber) ?? matches[0];
  }
  return undefined;
}

router.get(
  '/trace/:batchCode',
  asyncHandler(async (req, res) => {
    const code = decodeURIComponent(req.params.batchCode).trim();
    const trace = await findTrace(code);
    if (!trace) return res.status(404).json(fail('Trace record not found', 'NOT_FOUND'));
    batchViewCounts.set(trace.batchCode, (batchViewCounts.get(trace.batchCode) ?? 0) + 1);
    res.json(ok({ ...trace, consumerViews: batchViewCounts.get(trace.batchCode) ?? 1 }));
  })
);

router.get(
  '/trace',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const scope = await resolveScope(req.user!.id, req.user!.role);
    const traces = await loadTracesForScope(scope);
    res.json(ok(traces));
  })
);

router.post(
  '/trace',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { product, origin, harvestDate, qualityGrade, quantity, unit, farmerId: requestedFarmerId } = req.body;
    if (!product || !origin) return res.status(400).json(fail('Product and origin required', 'VALIDATION'));

    const scope = await resolveScope(req.user!.id, req.user!.role);
    let farmerId = scope.role === 'FARMER' ? scope.farmerIds[0] : undefined;
    if (!farmerId && (scope.role === 'FPO' || scope.role === 'ADMIN')) {
      if (requestedFarmerId && (scope.role === 'ADMIN' || scope.farmerIds.includes(requestedFarmerId))) {
        farmerId = requestedFarmerId;
      } else {
        farmerId = scope.farmerIds[0];
      }
    }
    if (!farmerId) {
      return res.status(403).json(fail('No farmer profile linked to create trace batches', 'FORBIDDEN'));
    }

    let crop = await prisma.crop.findFirst({ where: { name: { contains: String(product).trim() } } });
    if (!crop) {
      crop = await prisma.crop.create({
        data: { name: String(product).trim(), category: 'GENERAL', unit: String(unit || 'qtl') },
      });
    }

    const count = await prisma.traceabilityBatch.count();
    const year = new Date().getFullYear();
    const batchCode = `KNX-${String(product).toUpperCase().slice(0, 3)}-${year}-${String(count + 1000).padStart(5, '0')}`;

    const batch = await blockchainService.createBatch({
      batchCode,
      cropId: crop.id,
      farmerId,
      quantity: Math.max(1, Number(quantity ?? 10)),
      unit: unit ? String(unit) : 'qtl',
      origin: String(origin),
      harvestDate: harvestDate ? String(harvestDate) : new Date().toISOString().slice(0, 10),
      qualityGrade: qualityGrade ? String(qualityGrade) : 'A',
    });

    res.status(201).json(ok(batch, 'Trace record created'));
  })
);

router.post(
  '/trace/:batchCode/events',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const code = decodeURIComponent(req.params.batchCode).trim();
    const batch = await prisma.traceabilityBatch.findFirst({
      where: { OR: [{ batchCode: code }, { id: code }] },
    });
    if (!batch) return res.status(404).json(fail('Trace batch not found', 'NOT_FOUND'));

    const { eventType, location, description } = req.body || {};
    if (!eventType || !description) {
      return res.status(400).json(fail('eventType and description are required', 'VALIDATION'));
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { name: true, role: true },
    });
    const actorLabel = user ? `${user.name} (${user.role})` : req.user!.role;

    const event = await blockchainService.addEvent(
      batch.id,
      String(eventType).toUpperCase(),
      String(description),
      location ? String(location) : batch.origin,
      actorLabel,
      { recordedBy: req.user!.id, role: req.user!.role },
    );

    if (['QUALITY_CHECKED', 'DELIVERED'].includes(String(eventType).toUpperCase())) {
      await prisma.traceabilityBatch.update({
        where: { id: batch.id },
        data: { verified: true },
      });
    }

    res.status(201).json(ok(event, 'Trace event hashed onto blockchain'));
  })
);

router.post(
  '/trace/:batchCode/verify',
  asyncHandler(async (req, res) => {
    const code = decodeURIComponent(req.params.batchCode).trim();
    const trace = await findTrace(code);
    if (!trace) return res.status(404).json(fail('Trace record not found', 'NOT_FOUND'));

    batchViewCounts.set(trace.batchCode, (batchViewCounts.get(trace.batchCode) ?? 0) + 1);
    const chainIntegrity = await blockchainService.verifyChain();
    const validHashes = trace.journey.every((j) => j.hash.length === 64);

    res.json(ok({
      verified: chainIntegrity.valid && validHashes,
      batchCode: trace.batchCode,
      product: trace.product,
      trustScore: trace.trustScore,
      stagesCount: trace.journey.length,
      allHashesValid: validHashes,
      chainIntegrity,
      consumerViews: batchViewCounts.get(trace.batchCode) ?? 1,
    }, 'Verification complete'));
  })
);

// Unified lookup across Batch Code, Quality Certificate Number, Order Number, or Block Hash
router.get(
  '/lookup/:query',
  asyncHandler(async (req, res) => {
    const raw = decodeURIComponent(req.params.query).trim();
    if (!raw) return res.status(400).json(fail('Verification code is required', 'VALIDATION'));

    const chainIntegrity = await blockchainService.verifyChain();

    // 1. Try TraceabilityBatch (by batchCode or id)
    const batchMatches = await loadDbTraces({ batchCodeOrId: raw, includeEmpty: true });
    if (batchMatches[0]) {
      const trace = batchMatches[0];
      batchViewCounts.set(trace.batchCode, (batchViewCounts.get(trace.batchCode) ?? 0) + 1);
      const validHashes = trace.journey.every((j) => j.hash.length === 64);
      const batchBlock = await prisma.blockchainRecord.findFirst({
        where: { entityType: 'BATCH', entityId: trace.id },
        orderBy: { blockNumber: 'desc' },
      });
      return res.json(ok({
        found: true,
        lookupType: 'BATCH',
        query: raw,
        verified: chainIntegrity.valid && validHashes,
        allHashesValid: validHashes,
        chainIntegrity,
        trace: { ...trace, consumerViews: batchViewCounts.get(trace.batchCode) ?? 1 },
        record: batchBlock,
      }));
    }

    // 2. Try QualityCertificate (by certificateNumber or verificationHash)
    const cert = await prisma.qualityCertificate.findFirst({
      where: {
        OR: [{ certificateNumber: raw }, { verificationHash: raw }],
      },
      include: {
        scan: {
          include: {
            result: true,
            farmer: { include: { user: { select: { name: true } } } },
            listing: { select: { id: true, cropName: true } },
          },
        },
      },
    });
    if (cert) {
      const crop = await prisma.crop.findUnique({ where: { id: cert.scan.cropId }, select: { name: true } });
      const certBlock = await prisma.blockchainRecord.findFirst({
        where: { entityType: 'QUALITY_CERTIFICATE', entityId: cert.id },
        orderBy: { blockNumber: 'desc' },
      });
      const relatedTraces = await loadDbTraces({ farmerIds: [cert.scan.farmerId] });
      const trace = relatedTraces[0] ?? null;
      return res.json(ok({
        found: true,
        lookupType: 'CERTIFICATE',
        query: raw,
        verified: chainIntegrity.valid && cert.status === 'VALID',
        allHashesValid: Boolean(cert.verificationHash),
        chainIntegrity,
        certificate: {
          id: cert.id,
          certificateNumber: cert.certificateNumber,
          verificationHash: cert.verificationHash,
          status: cert.status,
          issuedAt: cert.issuedAt.toISOString(),
          scanId: cert.scanId,
          cropName: cert.scan.listing?.cropName ?? crop?.name ?? 'Produce',
          grade: cert.scan.grade,
          overallScore: cert.scan.overallScore,
          farmerName: cert.scan.farmer?.user?.name ?? 'Farmer',
          blockNumber: certBlock?.blockNumber ?? null,
          pdfUrl: `/quality/${encodeURIComponent(cert.scanId)}/certificate.pdf`,
        },
        trace,
        record: certBlock,
      }));
    }

    // 3. Try Order (by orderNumber or id)
    const order = await prisma.order.findFirst({
      where: { OR: [{ orderNumber: raw }, { id: raw }] },
      include: {
        buyer: { select: { companyName: true } },
        farmer: { include: { user: { select: { name: true } } } },
        items: { include: { crop: true } },
        escrow: true,
        payment: true,
      },
    });
    if (order) {
      const orderBlocks = await prisma.blockchainRecord.findMany({
        where: { entityId: order.id },
        orderBy: { blockNumber: 'asc' },
      });
      return res.json(ok({
        found: true,
        lookupType: 'ORDER',
        query: raw,
        verified: chainIntegrity.valid && orderBlocks.length > 0,
        allHashesValid: orderBlocks.every((b) => b.hash.length === 64),
        chainIntegrity,
        order: {
          id: order.id,
          orderNumber: order.orderNumber,
          status: order.status,
          totalAmount: order.totalAmount,
          buyerName: order.buyer?.companyName ?? 'Buyer',
          sellerName: order.farmer?.user?.name ?? 'Farmer',
          cropName: order.items?.[0]?.crop?.name ?? 'Produce',
          escrowStatus: order.escrow?.status ?? 'NONE',
          paymentStatus: order.payment?.status ?? order.paymentStatus,
          blocks: orderBlocks,
        },
        record: orderBlocks[orderBlocks.length - 1] ?? null,
      }));
    }

    // 4. Try BlockchainRecord (by hash)
    const block = await prisma.blockchainRecord.findFirst({
      where: { hash: raw },
    });
    if (block) {
      return res.json(ok({
        found: true,
        lookupType: 'BLOCK_HASH',
        query: raw,
        verified: chainIntegrity.valid,
        allHashesValid: block.hash.length === 64,
        chainIntegrity,
        record: block,
      }));
    }

    return res.status(404).json(fail(`No batch, certificate, order, or block hash matched "${raw}".`, 'NOT_FOUND'));
  })
);

// ---------------------------------------------------------------------------
// SMART CONTRACTS (Escrow + Quality Guarantee projections, role-scoped)
// ---------------------------------------------------------------------------

interface SmartContract {
  id: string;
  name: string;
  type: 'QUALITY_GUARANTEE' | 'PAYMENT_ESCROW' | 'DELIVERY_CONDITIONS' | 'PRICE_LOCK';
  status: 'ACTIVE' | 'COMPLETED' | 'DISPUTED';
  executions: number;
  totalValue: number;
  parties?: string[];
  reference?: string;
  blockNumber?: number;
  conditions: { name: string; status: 'pending' | 'met' | 'failed'; progress: number }[];
  createdAt: string;
}

async function loadContracts(scope?: RoleScope): Promise<SmartContract[]> {
  const escrowWhere: any = {};
  const certWhere: any = {};

  if (scope) {
    if (scope.role === 'FARMER' || scope.role === 'FPO') {
      const fIds = scope.farmerIds.length ? scope.farmerIds : ['__none__'];
      escrowWhere.order = {
        OR: [
          { farmerId: { in: fIds } },
          ...(scope.role === 'FPO' ? [{ items: { some: { listing: { fpoId: scope.userId } } } }] : []),
        ],
      };
      certWhere.scan = {
        OR: [
          { farmerId: { in: fIds } },
          ...(scope.role === 'FPO' ? [{ listing: { fpoId: scope.userId } }] : []),
        ],
      };
    } else if (scope.role === 'BUYER' && scope.buyerId) {
      escrowWhere.order = { buyerId: scope.buyerId };
      certWhere.scan = {
        OR: [
          { listing: { orderItems: { some: { order: { buyerId: scope.buyerId } } } } },
          { listing: { status: 'ACTIVE' } },
        ],
      };
    }
  }

  const [escrows, certificates] = await Promise.all([
    prisma.escrowTransaction.findMany({
      where: escrowWhere,
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            buyer: { select: { companyName: true } },
            farmer: { include: { user: { select: { name: true } } } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.qualityCertificate.findMany({
      where: certWhere,
      include: {
        scan: {
          select: {
            grade: true,
            overallScore: true,
            cropId: true,
            farmer: { include: { user: { select: { name: true } } } },
          },
        },
      },
      orderBy: { issuedAt: 'desc' },
      take: 50,
    }),
  ]);

  const escrowOrderIds = escrows.map((e) => e.orderId);
  const certIds = certificates.map((c) => c.id);
  const blocks = (escrowOrderIds.length || certIds.length)
    ? await prisma.blockchainRecord.findMany({
        where: {
          OR: [
            ...(escrowOrderIds.length ? [{ entityId: { in: escrowOrderIds } }] : []),
            ...(certIds.length ? [{ entityId: { in: certIds } }] : []),
          ],
        },
        orderBy: { blockNumber: 'desc' },
      })
    : [];
  const blockByEntity = new Map<string, number>();
  for (const b of blocks) {
    if (!blockByEntity.has(b.entityId)) blockByEntity.set(b.entityId, b.blockNumber);
  }

  const escrowContracts: SmartContract[] = escrows.map((e) => {
    const held = ['HELD', 'DELIVERY_VERIFIED', 'RELEASED'].includes(e.status);
    const verified = ['DELIVERY_VERIFIED', 'RELEASED'].includes(e.status);
    const released = e.status === 'RELEASED';
    const refunded = e.status === 'REFUNDED';
    return {
      id: `ESC-${e.id}`,
      name: `Escrow · ${e.order?.orderNumber ?? e.orderId}`,
      type: 'PAYMENT_ESCROW',
      status: refunded || e.status === 'DISPUTED' ? 'DISPUTED' : released ? 'COMPLETED' : 'ACTIVE',
      executions: released ? 1 : 0,
      totalValue: e.amount,
      parties: [
        e.order?.buyer?.companyName ?? 'Buyer',
        e.order?.farmer?.user?.name ?? 'Farmer',
      ],
      reference: e.order?.orderNumber ?? e.orderId,
      blockNumber: blockByEntity.get(e.orderId),
      conditions: [
        { name: 'Buyer payment held in escrow', status: held ? 'met' : 'pending', progress: held ? 100 : 0 },
        { name: 'Delivery verified', status: verified ? 'met' : 'pending', progress: verified ? 100 : 0 },
        { name: 'Funds released to seller', status: released ? 'met' : 'pending', progress: released ? 100 : 0 },
      ],
      createdAt: e.createdAt.toISOString(),
    };
  });

  const qualityContracts: SmartContract[] = certificates.map((c) => {
    const score = c.scan.overallScore ?? 0;
    return {
      id: `QC-${c.id}`,
      name: `Quality Guarantee · ${c.certificateNumber}`,
      type: 'QUALITY_GUARANTEE',
      status: 'COMPLETED',
      executions: 1,
      totalValue: 0,
      parties: [c.scan.farmer?.user?.name ?? 'Farmer', 'KisanNexus QC'],
      reference: c.certificateNumber,
      blockNumber: blockByEntity.get(c.id),
      conditions: [
        { name: `Quality Grade ${c.scan.grade} (Score ${Math.round(score)}/100)`, status: score >= 70 ? 'met' : 'failed', progress: Math.min(100, Math.round(score)) },
        { name: 'Certificate hash recorded', status: c.verificationHash ? 'met' : 'pending', progress: c.verificationHash ? 100 : 0 },
      ],
      createdAt: c.issuedAt.toISOString(),
    };
  });

  return [...escrowContracts, ...qualityContracts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

router.get(
  '/contracts',
  optionalAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const scope = req.user?.id ? await resolveScope(req.user.id, req.user.role) : undefined;
    res.json(ok(await loadContracts(scope)));
  })
);

router.get(
  '/contracts/:id',
  optionalAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const scope = req.user?.id ? await resolveScope(req.user.id, req.user.role) : undefined;
    const contracts = await loadContracts(scope);
    const contract = contracts.find((c) => c.id === req.params.id);
    if (!contract) return res.status(404).json(fail('Contract not found', 'NOT_FOUND'));
    res.json(ok(contract));
  })
);

router.post(
  '/contracts/:id/simulate',
  asyncHandler(async (req, res) => {
    const contracts = await loadContracts();
    const contract = contracts.find((c) => c.id === req.params.id);
    if (!contract) return res.status(404).json(fail('Contract not found', 'NOT_FOUND'));
    return res.status(400).json(
      fail('Contracts are projections of live escrow and quality records. Advance them from the order/escrow screen.', 'LIVE_CONTRACT'),
    );
  })
);

// ---------------------------------------------------------------------------
// PAYMENT PROOFS (Fixed for FPO + Farmer + Buyer + Admin)
// ---------------------------------------------------------------------------

router.get(
  '/payments',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const scope = await resolveScope(req.user!.id, req.user!.role);

    let where: any = { id: '__no_payments__' };
    if (scope.role === 'ADMIN') {
      where = {};
    } else if (scope.role === 'FARMER') {
      where = { farmerId: { in: scope.farmerIds.length ? scope.farmerIds : ['__none__'] } };
    } else if (scope.role === 'FPO') {
      where = {
        OR: [
          { farmerId: { in: scope.farmerIds.length ? scope.farmerIds : ['__none__'] } },
          { order: { items: { some: { listing: { fpoId: scope.userId } } } } },
        ],
      };
    } else if (scope.role === 'BUYER' && scope.buyerId) {
      where = { order: { buyerId: scope.buyerId } };
    }

    const payments = await prisma.payment.findMany({
      where,
      include: {
        order: {
          include: {
            buyer: { select: { companyName: true } },
            farmer: { include: { user: { select: { name: true } } } },
            items: { include: { crop: { select: { name: true } } }, take: 1 },
            escrow: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const orderIds = payments.map((p) => p.orderId);
    const records = orderIds.length
      ? await prisma.blockchainRecord.findMany({
          where: { entityId: { in: orderIds } },
          orderBy: { blockNumber: 'desc' },
        })
      : [];
    const recordByOrder = new Map<string, (typeof records)[number]>();
    for (const record of records) {
      if (!recordByOrder.has(record.entityId)) recordByOrder.set(record.entityId, record);
    }

    const rows = payments.map((p) => {
      const record = recordByOrder.get(p.orderId);
      const escrow = p.order.escrow;
      const escrowStatus =
        escrow?.status === 'RELEASED' ? 'RELEASED'
          : escrow?.status === 'REFUNDED' ? 'REFUNDED'
            : escrow?.status === 'HELD' || escrow?.status === 'DELIVERY_VERIFIED' ? 'HELD'
              : 'NONE';
      return {
        id: p.id,
        orderId: p.order.orderNumber,
        cropName: p.order.items?.[0]?.crop?.name ?? 'Produce',
        transactionHash: record?.hash ?? p.transactionId ?? sha256(`${p.id}-${p.orderId}`),
        amount: p.amount,
        escrowStatus,
        deliveryStatus: p.order.status,
        blockNumber: record?.blockNumber ?? 0,
        timestamp: p.createdAt.toISOString(),
        verified: Boolean(record?.hash),
        parties: [
          p.order.buyer?.companyName ?? 'Buyer',
          p.order.farmer?.user?.name ?? 'Farmer',
        ],
      };
    });

    res.json(ok(rows));
  })
);

// ---------------------------------------------------------------------------
// QUALITY CERTIFICATES ON LEDGER
// ---------------------------------------------------------------------------

router.get(
  '/certificates',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const scope = await resolveScope(req.user!.id, req.user!.role);

    const where: any = {};
    if (scope.role === 'FARMER') {
      where.scan = { farmerId: { in: scope.farmerIds.length ? scope.farmerIds : ['__none__'] } };
    } else if (scope.role === 'FPO') {
      where.scan = {
        OR: [
          { listing: { fpoId: scope.userId } },
          { farmerId: { in: scope.farmerIds.length ? scope.farmerIds : ['__none__'] } },
        ],
      };
    } else if (scope.role === 'BUYER' && scope.buyerId) {
      where.scan = {
        OR: [
          { listing: { orderItems: { some: { order: { buyerId: scope.buyerId } } } } },
          { listing: { status: 'ACTIVE' } },
          { listingId: null },
        ],
      };
    }

    const certs = await prisma.qualityCertificate.findMany({
      where,
      include: {
        scan: {
          include: {
            farmer: { include: { user: { select: { name: true } } } },
            listing: { select: { id: true, cropName: true } },
          },
        },
      },
      orderBy: { issuedAt: 'desc' },
      take: 100,
    });

    const cropIds = [...new Set(certs.map((c) => c.scan.cropId).filter(Boolean))];
    const crops = cropIds.length
      ? await prisma.crop.findMany({ where: { id: { in: cropIds } }, select: { id: true, name: true } })
      : [];
    const cropMap = new Map(crops.map((c) => [c.id, c.name]));

    const certIds = certs.map((c) => c.id);
    const certBlocks = certIds.length
      ? await prisma.blockchainRecord.findMany({
          where: { entityType: 'QUALITY_CERTIFICATE', entityId: { in: certIds } },
          orderBy: { blockNumber: 'desc' },
        })
      : [];
    const blockByCert = new Map<string, number>();
    for (const b of certBlocks) {
      if (!blockByCert.has(b.entityId)) blockByCert.set(b.entityId, b.blockNumber);
    }

    res.json(ok(certs.map((c) => {
      const legacyCrop = c.scan.cropId?.startsWith('crop-')
        ? c.scan.cropId.slice(5).replace(/^./, (ch) => ch.toUpperCase())
        : null;
      return {
        id: c.id,
        scanId: c.scanId,
        listingId: c.scan.listingId,
        certificateNumber: c.certificateNumber,
        verificationHash: c.verificationHash,
        status: c.status,
        issuedAt: c.issuedAt.toISOString(),
        cropName: c.scan.listing?.cropName ?? cropMap.get(c.scan.cropId) ?? legacyCrop ?? 'Produce',
        grade: c.scan.grade,
        overallScore: Math.round(c.scan.overallScore ?? 0),
        farmerName: c.scan.farmer?.user?.name ?? 'Member farmer',
        blockNumber: blockByCert.get(c.id) ?? null,
        pdfUrl: `/quality/${encodeURIComponent(c.scanId)}/certificate.pdf`,
      };
    })));
  })
);

router.get(
  '/dashboard',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const scope = await resolveScope(req.user!.id, req.user!.role);

    const [records, traces, contracts, chainIntegrity, certCount] = await Promise.all([
      prisma.blockchainRecord.findMany({ orderBy: { blockNumber: 'desc' }, take: 500 }),
      loadTracesForScope(scope),
      loadContracts(scope),
      blockchainService.verifyChain(),
      prisma.qualityCertificate.count(
        scope.role === 'FARMER' || scope.role === 'FPO'
          ? {
              where: {
                scan: {
                  OR: [
                    { farmerId: { in: scope.farmerIds.length ? scope.farmerIds : ['__none__'] } },
                    ...(scope.role === 'FPO' ? [{ listing: { fpoId: scope.userId } }] : []),
                  ],
                },
              },
            }
          : undefined,
      ),
    ]);

    const verifiedRecords = records.filter((r) => r.status === 'CONFIRMED').length;
    const totalEvents = traces.reduce((s, b) => s + b.journey.length, 0);
    const avgTrustScore = traces.length
      ? Math.round(traces.reduce((s, t) => s + t.trustScore, 0) / traces.length)
      : (chainIntegrity.valid ? 100 : 0);

    res.json(ok({
      totalRecords: chainIntegrity.totalBlocks,
      verifiedRecords,
      totalBlocks: chainIntegrity.totalBlocks,
      totalBatches: traces.length,
      totalEvents,
      activeContracts: contracts.filter((c) => c.status === 'ACTIVE').length,
      totalContracts: contracts.length,
      totalCertificates: certCount,
      totalVolume: contracts.reduce((s, c) => s + c.totalValue, 0),
      avgTrustScore,
      chainIntegrity,
    }));
  })
);

export default router;
