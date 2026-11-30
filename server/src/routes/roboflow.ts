import { Router } from 'express';
import { asyncHandler, ok, fail } from '../config/response.js';
import { authenticate } from '../middleware/auth.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();

const ROBOFLOW_API_KEY = process.env.ROBOFLOW_API_KEY;
const ROBOFLOW_MODEL_ID = process.env.ROBOFLOW_MODEL_ID || 'onion-detection-final-tpnik/2';

if (!ROBOFLOW_API_KEY) {
  // Fail loud at import time so the operator notices immediately rather than
  // getting silent fallback predictions on onion scans.
  console.warn(
    '[roboflow] ROBOFLOW_API_KEY is not set — onion detection will fall back to mock data.',
  );
}

router.post(
  '/infer',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { imageUrl } = req.body;

    if (!imageUrl) {
      return res.status(400).json(fail('imageUrl is required', 'VALIDATION'));
    }

    if (!ROBOFLOW_API_KEY) {
      return res.status(500).json(fail('Roboflow API key not configured', 'CONFIG'));
    }

    try {
      // Dynamic import so the SDK is only loaded when this route is hit.
      const { InferenceHTTPClient, InferenceConfiguration } = await import(
        'inference-sdk'
      );

      const CLIENT = new InferenceHTTPClient({
        api_url: 'https://serverless.roboflow.com',
        api_key: ROBOFLOW_API_KEY,
      }).configure(
        new InferenceConfiguration({ api_key_transport: 'header' }),
      );

      const result = await CLIENT.infer(imageUrl, { model_id: ROBOFLOW_MODEL_ID });

      // Normalise Roboflow predictions into the project's Detection shape.
      const detections = (result.predictions || []).map((p: any) => ({
        x: p.x,
        y: p.y,
        w: p.width,
        h: p.height,
        label: p.class,
        confidence: p.confidence,
        color: p.class?.toLowerCase().includes('fresh') || p.class?.toLowerCase().includes('good')
          ? '#22c55e'
          : p.class?.toLowerCase().includes('damage') || p.class?.toLowerCase().includes('minor')
            ? '#f97316'
            : '#ef4444',
      }));

      res.json(
        ok({
          modelId: ROBOFLOW_MODEL_ID,
          detections,
          count: detections.length,
          imageUrl,
          inferenceTime: result.inference?.time,
        },
        'Roboflow inference completed'),
      );
    } catch (err: any) {
      res.status(502).json(fail(err.message || 'Roboflow inference failed', 'INFERENCE_FAILED'));
    }
  })
);

export default router;
