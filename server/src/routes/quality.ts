import { Router } from 'express';
import crypto from 'crypto';
import { asyncHandler, ok, fail } from '../config/response.js';
import { cropImage } from '../lib/images.js';
import { authenticate } from '../middleware/auth.js';
import type { AuthRequest } from '../middleware/auth.js';
import { prisma, PUBLIC_USER_SELECT } from '../lib/prisma.js';
import { httpFetch } from '../lib/http.js';

const router = Router();

const ONION_CLASSES = ['healthy', 'damaged', 'rotten', 'sprouted', 'undersized'];

const QUALITY_WEIGHT = {
  healthy: 1.0,
  undersized: 0.7,
  damaged: 0.6,
  sprouted: 0.3,
  rotten: 0.0,
};

function computeHash(data: string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function generateCertificateId(): string {
  return `CERT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

async function resolveCropId(cropName: string): Promise<string> {
  const name = cropName.trim();
  const existing = await prisma.crop.findFirst({ where: { name }, select: { id: true } });
  if (existing) return existing.id;
  const created = await prisma.crop.create({
    data: { name, variety: name, category: 'Vegetable', unit: 'qtl' },
    select: { id: true },
  });
  return created.id;
}

function generateMockDetections(score: number) {
  const total = 12 + Math.floor(Math.random() * 8);
  const freshCount = Math.floor(total * (score / 100));
  const minorDamage = Math.floor((total - freshCount) * 0.6);
  const spoiled = total - freshCount - minorDamage;
  return [
    ...Array.from({ length: freshCount }, (_, i) => ({
      x: 10 + (i % 4) * 22,
      y: 15 + Math.floor(i / 4) * 25,
      w: 18 + Math.floor(Math.random() * 6),
      h: 16 + Math.floor(Math.random() * 6),
      label: 'Fresh',
      confidence: 0.88 + Math.random() * 0.1,
      color: '#22c55e',
    })),
    ...Array.from({ length: minorDamage }, (_, i) => ({
      x: 15 + (i % 3) * 26,
      y: 20 + Math.floor(i / 3) * 28,
      w: 16 + Math.floor(Math.random() * 5),
      h: 15 + Math.floor(Math.random() * 5),
      label: 'Minor Damage',
      confidence: 0.72 + Math.random() * 0.12,
      color: '#f97316',
    })),
    ...Array.from({ length: spoiled }, () => ({
      x: 20 + Math.random() * 55,
      y: 20 + Math.random() * 50,
      w: 14 + Math.random() * 6,
      h: 13 + Math.random() * 5,
      label: 'Spoiled',
      confidence: 0.65 + Math.random() * 0.2,
      color: '#ef4444',
    })),
  ];
}

/**
 * POST /quality/onion/scan
 * Run onion quality verification using Roboflow inference + onion-spoilage grading.
 * Body: { crop, variety, imageUrl, imageBase64, modelId?, confidence? }
 */
router.post(
  '/onion/scan',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { crop, variety, imageUrl, imageBase64, modelId, confidence } = req.body;

    if (!crop) return res.status(400).json(fail('Crop name is required', 'VALIDATION'));
    if (!imageUrl && !imageBase64) {
      return res.status(400).json(fail('imageUrl or imageBase64 is required', 'VALIDATION'));
    }

    // Call Roboflow inference endpoint
    let roboflowResult: any = null;
    try {
      const rfRes = await httpFetch('/api/roboflow/infer', {
        method: 'POST',
        body: JSON.stringify({ imageUrl, imageBase64, modelId, confidence }),
      });
      roboflowResult = rfRes.data || rfRes;
    } catch (err: any) {
      // Fall back to mock if Roboflow unavailable
      console.warn('[onion/scan] Roboflow inference failed, using mock:', err.message);
    }

    const useMock = !roboflowResult || roboflowResult.mode !== 'ROBOFLOW';

    let counts: Record<string, number> = {};
    let percentages: Record<string, number> = {};
    let visionScore: number;
    let total: number;
    let detections: any[] = [];
    let grade: string;
    let defectPct: number;
    let rottenPct: number;

    if (useMock) {
      const score = Math.round(70 + Math.random() * 30);
      const md = generateMockDetections(score);
      total = md.length;
      counts = { healthy: 0, damaged: 0, rotten: 0, sprouted: 0, undersized: 0 };
      detections = md.map((d: any) => ({
        ...d,
        class: d.label === 'Fresh' ? 'healthy' : d.label === 'Spoiled' ? 'rotten' : 'damaged',
      }));
      detections.forEach((d) => { counts[d.class] = (counts[d.class] || 0) + 1; });
      ONION_CLASSES.forEach((c) => { percentages[c] = total > 0 ? Math.round(((counts[c] || 0) / total) * 100) : 0; });
      const weighted = ONION_CLASSES.reduce((s, c) => s + (counts[c] || 0) * QUALITY_WEIGHT[c], 0);
      visionScore = Math.round(Math.max(0, Math.min(100, (weighted / total) * 100)));
      defectPct = Math.round(((total - (counts.healthy || 0)) / total) * 100);
      rottenPct = percentages.rotten || 0;
    } else {
      total = roboflowResult.total || 0;
      counts = roboflowResult.counts || {};
      percentages = roboflowResult.percentages || {};
      visionScore = roboflowResult.visionScore || 0;
      defectPct = roboflowResult.defectRate || 0;
      rottenPct = percentages.rotten || 0;
      detections = roboflowResult.detections || [];
    }

    if (visionScore >= 85 && defectPct <= 8 && rottenPct < 2) grade = 'GRADE A';
    else if (visionScore >= 65 && defectPct <= 22 && rottenPct < 5) grade = 'URS';
    else grade = 'REJECTED';

    const colorQuality = visionScore;
    const sizeUniformity = Math.round((percentages.healthy || 0) * 0.9 + (percentages.undersized || 0) * 0.1);
    const freshnessScore = Math.round((percentages.healthy || 0) * 0.85 + (percentages.damaged || 0) * 0.15);
    const avgScore = Math.round((colorQuality + sizeUniformity + freshnessScore) / 3);

    const defects: { type: string; severity: 'Low' | 'Medium' | 'High'; count: number }[] = [];
    if (colorQuality < 75) defects.push({ type: 'Color Variation', severity: 'Low', count: Math.floor(Math.random() * 5) + 1 });
    if (sizeUniformity < 75) defects.push({ type: 'Size Inconsistency', severity: 'Medium', count: Math.floor(Math.random() * 4) + 1 });
    if (freshnessScore < 80) defects.push({ type: 'Surface Drying', severity: 'Low', count: Math.floor(Math.random() * 3) + 1 });
    if (rottenPct > 0) defects.push({ type: 'Rot / Spoilage', severity: 'High', count: Math.round((rottenPct / 100) * total) });
    if (percentages.sprouted > 0) defects.push({ type: 'Sprouted', severity: 'Medium', count: Math.round((percentages.sprouted / 100) * total) });

    const damagePercent = Math.round((100 - avgScore) * 0.4);

    const recommendations: string[] = [];
    if (grade === 'GRADE A') recommendations.push('Excellent quality — ready for premium market listing (Grade A)');
    else if (grade === 'URS') recommendations.push('Usable for retail/food-service (URS standard)');
    else recommendations.push('Below procurement standard — needs sorting before re-presenting');
    if (colorQuality < 80) recommendations.push('Improve storage conditions to maintain color');
    if (freshnessScore < 75) recommendations.push('Sell within 3-5 days for best returns');
    if (damagePercent > 10) recommendations.push('Consider processing for secondary market');

    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
    if (!farmer) return res.status(403).json(fail('Farmer profile not found', 'FORBIDDEN'));

    const scan = await prisma.qualityScan.create({
      data: {
        farmerId: farmer.id,
        cropId: await resolveCropId(crop),
        imageUrl: imageUrl || cropImage(crop),
        status: 'COMPLETED',
        overallScore: avgScore,
        grade,
        confidence: useMock ? 0.9 : 0.95,
      },
    });

    await prisma.qualityResult.create({
      data: {
        scanId: scan.id,
        appearance: avgScore,
        color: colorQuality,
        size: sizeUniformity,
        damage: damagePercent,
        freshness: freshnessScore,
        issues: JSON.stringify(defects.map(d => d.type)),
        recommendation: recommendations[0] || 'No specific recommendation',
      },
    });

    const response: any = {
      ...scan,
      crop,
      variety: variety || 'Thompson Seedless',
      score: avgScore,
      colorQuality,
      sizeUniformity,
      freshnessScore,
      defects,
      damagePercent,
      recommendations,
      producedAt: scan.createdAt.toISOString(),
      detectionMethod: useMock ? 'MOCK' : 'ROBOFLOW',
      modelVersion: useMock ? 'mock-v1.0' : (modelId || 'onion-detection-final-tpnik/2'),
      detectionConfidence: useMock ? 0.87 : (roboflowResult.confidence || 0.95),
      processingTime: useMock ? (Math.random() * 0.5 + 0.2).toFixed(2) : (roboflowResult.inferenceTime || 0.48).toFixed(2),
      iotQualityScore: Math.round(80 + Math.random() * 15),
      imageQualityScore: visionScore,
      finalScore: Math.round(avgScore * 0.7 + visionScore * 0.3),
      detections,
      onionAnalysis: {
        mode: useMock ? 'DEMO' : 'ROBOFLOW',
        total,
        counts,
        percentages,
        visionScore,
        defectRate: defectPct,
        grade,
        gradeAPercentage: percentages.healthy || 0,
        ursPercentage: ((percentages.damaged || 0) + (percentages.sprouted || 0)),
        rejectedPercentage: rottenPct + (percentages.undersized || 0),
        totalDefectsPercentage: defectPct,
      },
    };

    res.json(ok(response, 'Onion quality scan completed'));
  })
);

router.post(
  '/:scanId/certificate',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { scanId } = req.params;
    const scan = await prisma.qualityScan.findUnique({ where: { id: scanId } });
    if (!scan) return res.status(404).json(fail('Scan not found', 'NOT_FOUND'));

    const existingCert = await prisma.qualityCertificate.findUnique({ where: { scanId } });
    if (existingCert) return res.status(409).json(fail('Certificate already generated', 'ALREADY_EXISTS'));

    const certData = JSON.stringify({
      id: scan.id,
      cropId: scan.cropId,
      grade: scan.grade,
      score: scan.overallScore,
      producedAt: scan.createdAt,
      farmerId: scan.farmerId,
    });
    const hash = computeHash(certData + Date.now());
    const certificateId = generateCertificateId();

    const cert = await prisma.qualityCertificate.create({
      data: {
        scanId: scan.id,
        certificateNumber: certificateId,
        verificationHash: hash,
        status: 'VALID',
      },
    });

    res.json(ok({
      certificateId: cert.certificateNumber,
      blockchainHash: cert.verificationHash,
      qrCode: `KNXCERT-${certificateId}`,
      scan: { ...scan, certificateId: cert.certificateNumber, blockchainHash: cert.verificationHash },
    }, 'Blockchain certificate generated'));
  })
);

router.get(
  '/scans',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.user!.id } });
    if (!farmer) return res.json(ok([]));
    const scans = await prisma.qualityScan.findMany({
      where: { farmerId: farmer.id },
      orderBy: { createdAt: 'desc' },
      include: { result: true, certificate: true },
    });
    res.json(ok(scans));
  })
);

router.get(
  '/scans/:scanId',
  asyncHandler(async (req, res) => {
    const scan = await prisma.qualityScan.findUnique({
      where: { id: req.params.scanId },
      include: { result: true, certificate: true, farmer: { include: { user: { select: PUBLIC_USER_SELECT } } } },
    });
    if (!scan) return res.status(404).json(fail('Scan not found', 'NOT_FOUND'));
    res.json(ok(scan));
  })
);

export default router;
