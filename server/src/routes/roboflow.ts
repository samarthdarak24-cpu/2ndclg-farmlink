import { Router } from 'express';
import { asyncHandler, ok, fail } from '../config/response.js';
import { authenticate } from '../middleware/auth.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();

const ROBOFLOW_API_KEY = process.env.ROBOFLOW_API_KEY;
const ROBOFLOW_MODEL_ID = process.env.ROBOFLOW_MODEL_ID || 'onion-detection-final-tpnik/2';
const ROBOFLOW_CONFIDENCE = Number(process.env.ROBOFLOW_CONFIDENCE || 0.15);

if (!ROBOFLOW_API_KEY) {
  console.warn(
    '[roboflow] ROBOFLOW_API_KEY is not set. Set it in server/.env and point ROBOFLOW_MODEL_ID at your own trained model.',
  );
}

// ============ ONION 5-CLASS MODEL (from onion-spoilage) ============

const ONION_CLASSES = ['healthy', 'damaged', 'rotten', 'sprouted', 'undersized'];

const QUALITY_WEIGHT = {
  healthy: 1.0,
  undersized: 0.7,
  damaged: 0.6,
  sprouted: 0.3,
  rotten: 0.0,
};

// Map Roboflow class names to OnionSure 5-class model
function mapRoboflowToOnionClass(label: string): string {
  const cls = String(label || '').toLowerCase().trim();

  if (cls === 'onion' || cls === 'good' || cls === 'fresh' || cls === 'healthy') return 'healthy';
  if (cls in ['rotten', 'spoiled', 'unhealthy', 'black_smut', 'black smut', 'decay']) return 'rotten';
  if (cls === 'sprouted') return 'sprouted';
  if (cls in ['staining', 'double_split', 'double split', 'damaged', 'bruised', 'blemish', 'mold', 'neck']) return 'damaged';
  return 'damaged'; // default unknown to damaged
}

function classColor(cls: string): string {
  switch (cls) {
    case 'healthy': return '#22c55e';
    case 'damaged': return '#f97316';
    case 'rotten': return '#ef4444';
    case 'sprouted': return '#a855f7';
    case 'undersized': return '#eab308';
    default: return '#818cf8';
  }
}

function computeVisionScore(counts: Record<string, number>, total: number): number {
  if (total === 0) return 0;
  const weighted = Object.entries(QUALITY_WEIGHT).reduce(
    (sum, [cls, w]) => sum + (counts[cls] || 0) * w,
    0,
  );
  return Math.round(Math.max(0, Math.min(100, (weighted / total) * 100)));
}

function computeGrade(score: number, defectPct: number, rottenPct: number): string {
  if (score >= 85 && defectPct <= 8 && rottenPct < 2) return 'GRADE A';
  if (score >= 65 && defectPct <= 22 && rottenPct < 5) return 'URS';
  return 'REJECTED';
}

router.post(
  '/infer',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { imageUrl, imageBase64, modelId, confidence } = req.body;

    if (!imageUrl && !imageBase64) {
      return res.status(400).json(fail('imageUrl or imageBase64 is required', 'VALIDATION'));
    }

    if (!ROBOFLOW_API_KEY) {
      return res.status(500).json(fail(
        'Roboflow API key not configured — add ROBOFLOW_API_KEY to server/.env',
        'CONFIG',
      ));
    }

    try {
      const { InferenceHTTPClient, InferenceConfiguration } = await import(
        'inference-sdk'
      );

      const CLIENT = new InferenceHTTPClient({
        api_url: 'https://serverless.roboflow.com',
        api_key: ROBOFLOW_API_KEY,
      }).configure(
        new InferenceConfiguration({ api_key_transport: 'header' }),
      );

      const model = modelId || ROBOFLOW_MODEL_ID;
      const conf = confidence !== undefined ? Number(confidence) : ROBOFLOW_CONFIDENCE;

      const result = await CLIENT.infer(imageBase64 || imageUrl, {
        model_id: model,
      });

      const rawDetections = result.predictions || [];

      // Map to OnionSure 5-class model
      const counts: Record<string, number> = {};
      ONION_CLASSES.forEach((c) => { counts[c] = 0; });

      const detections = rawDetections
        .filter((p: any) => Number(p.confidence) >= conf)
        .map((p: any) => {
          const onionClass = mapRoboflowToOnionClass(p.class);
          counts[onionClass] = (counts[onionClass] || 0) + 1;

          const bbox = p.bounding_box || { x: p.x - p.width / 2, y: p.y - p.height / 2, width: p.width, height: p.height };
          const sizeCm = p.size_estimation?.diameter_cm ?? ((bbox.width + bbox.height) / 2 / 20);

          // Undersized override (< 4cm diameter)
          let finalClass = onionClass;
          if (sizeCm < 4.0) {
            finalClass = 'undersized';
            counts['undersized'] = (counts['undersized'] || 0) + 1;
            counts[onionClass] = Math.max(0, counts[onionClass] - 1);
          }

          return {
            id: `det_${Math.random().toString(36).slice(2)}`,
            class: finalClass,
            label: p.class,
            confidence: round2(p.confidence),
            bbox: {
              x: round2((bbox.x / 100) * 100), // Roboflow returns normalized 0-100
              y: round2((bbox.y / 100) * 100),
              width: round2((bbox.width / 100) * 100),
              height: round2((bbox.height / 100) * 100),
            },
            size: Math.round(sizeCm * 10), // mm
            diameterCm: round2(sizeCm),
            color: classColor(finalClass),
          };
        });

      const total = detections.length;
      const percentages: Record<string, number> = {};
      ONION_CLASSES.forEach((c) => {
        percentages[c] = total > 0 ? round2(((counts[c] || 0) / total) * 100) : 0;
      });

      const visionScore = computeVisionScore(counts, total);
      const defectCount = total - (counts.healthy || 0);
      const defectPct = total > 0 ? round2((defectCount / total) * 100) : 0;
      const rottenPct = percentages.rotten || 0;

      const grade = computeGrade(visionScore, defectPct, rottenPct);

      res.json(
        ok({
          modelId: model,
          confidenceThreshold: conf,
          mode: 'ROBOFLOW',
          total,
          counts,
          percentages,
          visionScore,
          defectRate: defectPct,
          grade,
          confidence: 0.95,
          detections,
          annotatedImage: null, // Roboflow serverless doesn't return annotated image directly
          statistics: {
            total_detected: total,
            defect_rate: defectPct,
            vision_score: visionScore,
            confidence: 0.95,
          },
        },
        'Onion quality inference completed'),
      );
    } catch (err: any) {
      res.status(502).json(fail(
        err.message || 'Roboflow inference failed',
        'INFERENCE_FAILED',
      ));
    }
  })
);

// ============ FUSION: Vision + IoT + Environment ============

function clamp(v: number, lo = 0, hi = 100): number {
  return Math.max(lo, Math.min(hi, v));
}

router.post(
  '/fuse',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { vision, gas, environment } = req.body;

    if (!vision || !gas || !environment) {
      return res.status(400).json(fail('vision, gas and environment objects required', 'VALIDATION'));
    }

    const vScore = clamp(vision.visionScore ?? 0, 0, 100);
    const gScore = clamp(gas.gasScore ?? 0, 0, 100);
    const eScore = clamp(environment.environmentScore ?? 0, 0, 100);

    const vC = clamp(vision.confidence ?? 0.95, 0.1, 1.0);
    const gC = clamp(gas.confidence ?? 0.92, 0.1, 1.0);
    const eC = clamp(environment.confidence ?? 0.95, 0.1, 1.0);

    // 65% gas volatiles, 35% ambient environment
    const sensorScore = Math.round(clamp(0.65 * gScore + 0.35 * eScore, 0, 100));
    const sensorConfidence = round2(0.65 * gC + 0.35 * eC);

    // Base weights
    let wVision = 0.45;
    let wSensor = 0.55;

    // Dynamic fallback: if sensor unreliable, rebalance to vision-dominant
    if (sensorConfidence < 0.60) {
      wVision = 0.90;
      wSensor = 0.10;
    } else if (vC < 0.60) {
      wVision = 0.20;
      wSensor = 0.80;
    }

    // Fusion formula: (wV*cV*vScore + wS*cS*sScore) / (wV*cV + wS*cS)
    const num = (wVision * vC * vScore) + (wSensor * sensorConfidence * sensorScore);
    const den = (wVision * vC) + (wSensor * sensorConfidence) || 1;
    const qualityScore = Math.round(clamp(num / den, 0, 100));

    const divergence = Math.abs(vScore - sensorScore);
    const divergencePenalty = divergence > 35 ? 0.08 : divergence > 20 ? 0.04 : 0;
    const compositeConfidence = round2(
      clamp(((wVision * vC + wSensor * sensorConfidence) / (wVision + wSensor)) - divergencePenalty, 0.50, 0.99),
    );

    const counts = vision.counts || { healthy: 92, damaged: 4, rotten: 1, sprouted: 2, undersized: 1 };
    const total = Object.values(counts).reduce((a, b) => a + b, 0) || 100;
    const gradeAPercentage = round2(((counts.healthy || 0) / total) * 100);
    const rottenPct = round2(((counts.rotten || 0) / total) * 100);
    const damagedPct = round2(((counts.damaged || 0) / total) * 100);
    const sproutedPct = round2(((counts.sprouted || 0) / total) * 100);
    const undersizedPct = round2(((counts.undersized || 0) / total) * 100);
    const totalDefectsPct = round2(100 - gradeAPercentage);

    const ursPct = round2((((counts.damaged || 0) + (counts.sprouted || 0)) / total) * 100);
    const rejectedPct = round2((((counts.rotten || 0) + (counts.undersized || 0)) / total) * 100);

    const gasStage = gas.stage || (sensorScore < 60 ? 'HIGH' : sensorScore < 80 ? 'MEDIUM' : 'LOW');
    const earlySpoilage = vScore >= 80 && (gasStage === 'HIGH' || gScore <= 55);

    let spoilageRisk = 'LOW';
    if (gasStage === 'HIGH' || earlySpoilage) spoilageRisk = 'HIGH';
    else if (gasStage === 'MEDIUM' || totalDefectsPct > 12) spoilageRisk = 'MEDIUM';

    let finalGrade: string;
    if (qualityScore >= 85 && totalDefectsPct <= 10 && rottenPct < 2 && gasStage !== 'HIGH') {
      finalGrade = 'GRADE A';
    } else if (qualityScore >= 65 && rottenPct < 5 && totalDefectsPct <= 22 && gasStage !== 'HIGH') {
      finalGrade = 'URS';
    } else {
      finalGrade = 'REJECTED';
    }

    if (earlySpoilage && finalGrade === 'GRADE A') {
      finalGrade = 'URS';
    }

    res.json(
      ok({
        grade: finalGrade,
        qualityScore,
        finalScore: qualityScore,
        visionScore: vScore,
        gasScore: gScore,
        environmentalScore: eScore,
        sensorScore,
        fusionScore: qualityScore,
        confidence: compositeConfidence,
        visionConfidence: vC,
        sensorConfidence,
        spoilageRisk,
        earlySpoilageAlert: earlySpoilage,
        rulesVersion: 'ONION_STANDARD_2026_V1',
        defectBreakdown: counts,
        gradeAPercentage,
        ursPercentage: ursPct,
        rejectedPercentage: rejectedPct,
        totalDefectsPercentage: totalDefectsPct,
        gasStage,
        calculationTrace: {
          formula: `Quality Score = round( (${wVision} × ${vC} × ${vScore} + ${wSensor} × ${sensorConfidence} × ${sensorScore}) / (${wVision} × ${vC} + ${wSensor} × ${sensorConfidence}) )`,
          effectiveVisionWeightPct: round2(((wVision * vC) / den) * 100),
          effectiveSensorWeightPct: round2(((wSensor * sensorConfidence) / den) * 100),
        },
      },
        'Fusion completed'),
    );
  })
);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export default router;
