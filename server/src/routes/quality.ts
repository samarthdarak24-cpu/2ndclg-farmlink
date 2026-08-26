import { Router } from 'express';
import crypto from 'crypto';
import { asyncHandler, ok, fail } from '../config/response.js';
import { authenticate } from '../middleware/auth.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();

interface QualityScan {
  id: string;
  crop: string;
  variety: string;
  grade: string;
  score: number;
  colorQuality: number;
  sizeUniformity: number;
  freshnessScore: number;
  defects: { type: string; severity: 'Low' | 'Medium' | 'High'; count: number }[];
  damagePercent: number;
  recommendations: string[];
  imageUrl?: string;
  farmerId: string;
  producedAt: string;
  blockchainHash?: string;
  certificateId?: string;
}

const db: QualityScan[] = [];

function computeHash(data: string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function generateCertificateId(): string {
  return `CERT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

router.post(
  '/scan',
  authenticate,
  asyncHandler(async (req: AuthRequest, req2, res) => {
    const { crop, variety, imageUrl } = req.body;
    if (!crop) return res.status(400).json(fail('Crop name is required', 'VALIDATION'));

    const colorQuality = Math.round(70 + Math.random() * 30);
    const sizeUniformity = Math.round(65 + Math.random() * 35);
    const freshnessScore = Math.round(72 + Math.random() * 28);
    const avgScore = Math.round((colorQuality + sizeUniformity + freshnessScore) / 3);

    let grade: string;
    if (avgScore >= 85) grade = 'A+';
    else if (avgScore >= 70) grade = 'A';
    else if (avgScore >= 55) grade = 'B+';
    else grade = 'B';

    const defects = [];
    if (colorQuality < 75) defects.push({ type: 'Color Variation', severity: 'Low' as const, count: Math.floor(Math.random() * 5) + 1 });
    if (sizeUniformity < 75) defects.push({ type: 'Size Inconsistency', severity: 'Medium' as const, count: Math.floor(Math.random() * 4) + 1 });
    if (freshnessScore < 80) defects.push({ type: 'Surface Drying', severity: 'Low' as const, count: Math.floor(Math.random() * 3) + 1 });

    const damagePercent = Math.round((100 - avgScore) * 0.4);

    const recommendations: string[] = [];
    if (grade === 'A+' || grade === 'A') recommendations.push('Excellent quality — ready for premium market listing');
    if (colorQuality < 80) recommendations.push('Improve storage conditions to maintain color');
    if (freshnessScore < 75) recommendations.push('Sell within 3-5 days for best returns');
    if (damagePercent > 10) recommendations.push('Consider processing for secondary market');

    const scan: QualityScan = {
      id: `QS${Date.now().toString(36).toUpperCase()}`,
      crop, variety: variety || 'Hybrid',
      grade, score: avgScore,
      colorQuality, sizeUniformity, freshnessScore,
      defects, damagePercent,
      recommendations,
      imageUrl,
      farmerId: req.user!.id,
      producedAt: new Date().toISOString(),
    };

    db.push(scan);
    res.json(ok(scan, 'Quality scan completed'));
  })
);

router.post(
  '/:scanId/certificate',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { scanId } = req.params;
    const scan = db.find(s => s.id === scanId);
    if (!scan) return res.status(404).json(fail('Scan not found', 'NOT_FOUND'));
    if (scan.blockchainHash) return res.status(409).json(fail('Certificate already generated', 'ALREADY_EXISTS'));

    const certData = JSON.stringify({
      id: scan.id, crop: scan.crop, grade: scan.grade,
      score: scan.score, producedAt: scan.producedAt, farmerId: scan.farmerId,
    });
    const hash = computeHash(certData + Date.now());
    scan.blockchainHash = hash;
    scan.certificateId = generateCertificateId();

    res.json(ok({
      certificateId: scan.certificateId,
      blockchainHash: hash,
      qrCode: `KNXCERT-${scan.certificateId}`,
      scan,
    }, 'Blockchain certificate generated'));
  })
);

router.get(
  '/scans',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const myScans = db.filter(s => s.farmerId === req.user!.id);
    res.json(ok(myScans.reverse()));
  })
);

router.get(
  '/scans/:scanId',
  asyncHandler(async (req, res) => {
    const scan = db.find(s => s.id === req.params.scanId);
    if (!scan) return res.status(404).json(fail('Scan not found', 'NOT_FOUND'));
    res.json(ok(scan));
  })
);

export default router;
