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
    '[roboflow] ROBOFLOW_API_KEY is not set. Set it in server/.env and point ROBOFLOW_MODEL_ID at your own trained model (from your own Roboflow dataset) for accurate onion detection.',
  );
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

      // Roboflow Serverless infers from a public URL or a base64 data URL.
      // Blob URLs (blob:http://localhost/...) cannot be fetched by Roboflow's
      // servers — pass a base64 data URL instead (see frontend handleScan).
      const result = await CLIENT.infer(imageBase64 || imageUrl, {
        model_id: model,
      });

      const rawDetections = result.predictions || [];

      // Filter by confidence so weak/incorrect boxes don't pollute the UI.
      const detections = rawDetections
        .filter((p: any) => Number(p.confidence) >= conf)
        .map((p: any) => {
          const label = p.class;
          const lower = String(label).toLowerCase();
          // Onion-specific class color mapping (extend as your dataset classes change).
          let color = '#ef4444'; // default: spoiled/red
          if (lower.includes('fresh') || lower.includes('good') || lower.includes('healthy')) color = '#22c55e';
          else if (lower.includes('damage') || lower.includes('minor') || lower.includes('bruise')) color = '#f97316';
          else if (lower.includes('sprout') || lower.includes('rot') || lower.includes('mold')) color = '#ef4444';

          return {
            x: p.x,
            y: p.y,
            w: p.width,
            h: p.height,
            label,
            confidence: p.confidence,
            color,
          };
        });

      res.json(
        ok({
          modelId: model,
          confidenceThreshold: conf,
          detections,
          count: detections.length,
          imageUrl: imageUrl || imageBase64,
          inferenceTime: result.inference?.time,
          totalPredictions: rawDetections.length,
          filteredByConfidence: rawDetections.length - detections.length,
        },
        'Roboflow inference completed'),
      );
    } catch (err: any) {
      res.status(502).json(fail(
        err.message || 'Roboflow inference failed',
        'INFERENCE_FAILED',
      ));
    }
  })
);

export default router;
