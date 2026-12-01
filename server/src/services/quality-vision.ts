import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prisma } from '../lib/prisma.js';

/**
 * Bridge to the real quality engine ported from the onion-spoilage codebase.
 *
 * The Python script runs Roboflow YOLO inference (detector + condition model)
 * and OpenCV feature analysis, then returns structured detections. Nothing in
 * this path fabricates scores or bounding boxes.
 */

const SCRIPT = fileURLToPath(new URL('../../quality_vision/grade.py', import.meta.url));
const PYTHON = process.env.QUALITY_PYTHON || process.env.PYTHON || 'python';
const TIMEOUT_MS = Number(process.env.QUALITY_TIMEOUT_MS || 60000);

export interface QualityVisionResult {
  mode: string;
  provider?: string;
  modelVersion?: string;
  total: number;
  counts: Record<string, number>;
  percentages: Record<string, number>;
  visionScore: number;
  defectRate: number;
  grade: string;
  detections: any[];
  annotatedImage?: string | null;
  processingTime?: number;
  providerError?: string;
  [key: string]: any;
}

function decodeImage(source: string): Buffer {
  if (source.startsWith('data:')) {
    const comma = source.indexOf(',');
    if (comma < 0) throw new Error('Malformed data URL');
    return Buffer.from(source.slice(comma + 1), 'base64');
  }
  return Buffer.from(source, 'base64');
}

export async function gradeQualityImage(input: {
  imageBase64?: string;
  imageUrl?: string;
  crop: string;
  confidence?: number;
  detectorModel?: string;
  conditionModel?: string;
}): Promise<QualityVisionResult> {
  const source = input.imageBase64 || input.imageUrl;
  if (!source) throw new Error('An image is required for quality verification');

  const directory = await mkdtemp(path.join(os.tmpdir(), 'kisannexus-quality-'));
  const imagePath = path.join(directory, `scan-${crypto.randomUUID()}.img`);

  try {
    if (input.imageBase64 || source.startsWith('data:')) {
      await writeFile(imagePath, decodeImage(source));
    } else {
      const response = await fetch(source);
      if (!response.ok) throw new Error(`Could not download image (HTTP ${response.status})`);
      await writeFile(imagePath, Buffer.from(await response.arrayBuffer()));
    }

    const args = [
      SCRIPT,
      '--image', imagePath,
      '--crop', String(input.crop || 'Onion'),
      '--confidence', String(input.confidence ?? 0.15),
    ];
    if (input.detectorModel) args.push('--detector-model', input.detectorModel);
    if (input.conditionModel) args.push('--condition-model', input.conditionModel);

    const stdout = await new Promise<string>((resolve, reject) => {
      execFile(
        PYTHON,
        args,
        { timeout: TIMEOUT_MS, maxBuffer: 24 * 1024 * 1024 },
        (error, out, stderr) => {
          if (error) {
            reject(new Error((stderr || error.message || 'Quality engine failed').trim().slice(0, 600)));
            return;
          }
          resolve(out);
        },
      );
    });

    const parsed = JSON.parse(stdout.trim());
    if (parsed.error) throw new Error(parsed.error);
    return parsed as QualityVisionResult;
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

/** Persist every real detection returned by the engine on a quality scan. */
export async function persistDetections(scanId: string, detections: any[]) {
  if (!Array.isArray(detections) || detections.length === 0) return 0;
  await Promise.all(
    detections.map((detection) => {
      const box = detection.bbox || {};
      return prisma.qualityDetection.create({
        data: {
          scanId,
          class: String(detection.class || detection.label || 'unknown'),
          label: detection.label ? String(detection.label) : null,
          confidence: Number(detection.confidence) || 0,
          bboxX: Number(box.x) || 0,
          bboxY: Number(box.y) || 0,
          bboxWidth: Number(box.width) || 0,
          bboxHeight: Number(box.height) || 0,
          diameterCm: detection.diameterCm != null ? Number(detection.diameterCm) : null,
          features: detection.features || null,
          color: detection.color ? String(detection.color) : null,
        },
      });
    }),
  );
  return detections.length;
}
