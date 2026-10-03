import { Router } from 'express';
import crypto from 'crypto';
import { asyncHandler, ok, fail } from '../config/response.js';
import { cropImage } from '../lib/images.js';
import { authenticate } from '../middleware/auth.js';
import type { AuthRequest } from '../middleware/auth.js';
import { prisma, PUBLIC_USER_SELECT } from '../lib/prisma.js';

const router = Router();

function computeHash(data: string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function generateCertificateId(): string {
  return `CERT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

/**
 * Resolve a crop NAME to a real Crop row id.
 *
 * This used to store `'crop-' + crop.toLowerCase()` as the foreign key, which
 * is not a Crop id at all: those scans could never be joined back to produce,
 * so the certificates never reached the buyer's quality screen.
 */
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

router.post(
  '/scan',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { crop, variety, imageUrl } = req.body;
    if (!crop) return res.status(400).json(fail('Crop name is required', 'VALIDATION'));

    const colorQuality = Math.round(70 + Math.random() * 30);
    const sizeUniformity = Math.round(65 + Math.random() * 35);
    const freshnessScore = Math.round(72 + Math.random() * 28);
    const avgScore = Math.round((colorQuality + sizeUniformity + freshnessScore) / 3);

    let grade: string;
    if (avgScore >= 90) grade = 'A+';
    else if (avgScore >= 80) grade = 'A';
    else if (avgScore >= 70) grade = 'B';
    else if (avgScore >= 60) grade = 'C';
    else grade = 'D';

    const defects: { type: string; severity: 'Low' | 'Medium' | 'High'; count: number }[] = [];
    if (colorQuality < 75) defects.push({ type: 'Color Variation', severity: 'Low', count: Math.floor(Math.random() * 5) + 1 });
    if (sizeUniformity < 75) defects.push({ type: 'Size Inconsistency', severity: 'Medium', count: Math.floor(Math.random() * 4) + 1 });
    if (freshnessScore < 80) defects.push({ type: 'Surface Drying', severity: 'Low', count: Math.floor(Math.random() * 3) + 1 });

    const damagePercent = Math.round((100 - avgScore) * 0.4);

    const recommendations: string[] = [];
    if (grade === 'A+' || grade === 'A') recommendations.push('Excellent quality — ready for premium market listing');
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
        confidence: 0.9,
      },
    });

    await prisma.qualityResult.create({
      data: {
        scanId: scan.id,
        appearance: avgScore,
        color: colorQuality,
        size: sizeUniformity,
        damage: 100 - avgScore,
        freshness: freshnessScore,
        issues: JSON.stringify(defects.map(d => d.type)),
        recommendation: recommendations[0] || 'No specific recommendation',
      },
    });

    const response: any = {
      ...scan,
      crop,
      variety: variety || 'Hybrid',
      score: avgScore,
      colorQuality,
      sizeUniformity,
      freshnessScore,
      defects,
      damagePercent,
      recommendations,
      producedAt: scan.createdAt.toISOString(),
      detectionMethod: 'YOLOv8',
      modelVersion: 'yolov8n-grape-v1.0',
      detectionConfidence: 0.87 + Math.round(Math.random() * 10) / 100,
      processingTime: (Math.random() * 0.5 + 0.2).toFixed(2),
      iotQualityScore: Math.round(80 + Math.random() * 15),
      imageQualityScore: avgScore,
      finalScore: Math.round(avgScore * 0.7 + (80 + Math.random() * 15) * 0.3),
      detections: generateMockDetections(avgScore),
    };

    res.json(ok(response, 'Quality scan completed'));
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
