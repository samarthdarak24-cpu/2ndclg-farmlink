import type { DemandForecast, PricePrediction, QualityAssessment, MatchResult } from './types';
import { db } from './store';

// ============================================================================
// SIMULATED AI services. These stand in for the Python/FastAPI ML microservice
// described in the architecture. They are deterministic mocks — clearly labeled
// so they are never mistaken for trained production models.
// Replace each function with a real call to /api/ai/* when the backend exists.
// ============================================================================

const BASE_PRICE: Record<string, number> = {
  Tomato: 2650, Onion: 1850, Wheat: 2150, Pomegranate: 4200, Potato: 1650,
};

function hash(str: string) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

export async function predictDemand(crop: string, region: string): Promise<DemandForecast> {
  await delay(400);
  const seed = hash(crop + region) % 9;
  const current = 70 + seed;
  const change = 17 + (seed % 6);
  const predicted = Math.min(98, current + change);
  const history = Array.from({ length: 14 }, (_, i) => ({
    day: `D${i + 1}`,
    predicted: Math.round(current + (predicted - current) * (i / 13) + (i % 3)),
  }));
  return {
    crop, region, currentDemand: current, predictedDemand: predicted,
    percentageChange: change, forecastPeriod: 'Next 14 Days', confidence: 0.87, history,
  };
}

export async function predictPrice(crop: string, region: string): Promise<PricePrediction> {
  await delay(400);
  const base = BASE_PRICE[crop] ?? 2500;
  const fair = Math.round(base * 1.05);
  return {
    crop, region, currentPrice: base, predictedFairPrice: fair,
    minPrice: Math.round(base * 1.0), maxPrice: Math.round(base * 1.1), confidence: 0.87,
  };
}

export async function assessQuality(imageUrl: string): Promise<QualityAssessment> {
  await delay(900); // simulate CV inference time
  const h = hash(imageUrl || 'default');
  const score = 84 + (h % 14); // 84..97
  const grade = score >= 90 ? 'A+' : score >= 80 ? 'A' : score >= 70 ? 'B' : score >= 60 ? 'C' : 'D';
  return {
    id: 'QA-' + h.toString(36),
    produceId: '',
    imageUrl,
    qualityScore: score,
    grade,
    color: score > 90 ? 'Excellent' : 'Good',
    size: score > 88 ? 'Good' : 'Average',
    damage: score > 92 ? 'Low' : 'Low',
    confidence: 0.9 + (h % 8) / 100,
    modelVersion: 'cv-1.0-sim',
  };
}

const REGION_DISTANCE: Record<string, number> = { Nashik: 2, Pune: 180, Ahmednagar: 84, Mumbai: 180 };

export async function matchSuppliers(
  crop: string, requiredQuantity: number, requiredQuality: string, location: string, budget: [number, number]
): Promise<MatchResult[]> {
  await delay(500);
  const candidates = db.produce.filter(
    (p) => p.cropName === crop && p.status === 'ACTIVE' && p.availableQuantity > 0
  );
  const results = candidates.map((p) => {
    const qtyScore = Math.min(1, p.availableQuantity / requiredQuantity);
    const dist = REGION_DISTANCE[p.location.split(',')[0].trim()] ?? 250;
    const locScore = Math.max(0, 1 - dist / 250);
    const priceScore = Math.max(0, 1 - Math.abs(p.expectedPrice - (budget[0] + budget[1]) / 2) / 1000);
    const qualityScore = p.qualityGrade === 'A' ? 1 : p.qualityGrade === 'B' ? 0.7 : 0.4;
    const availScore = p.availableQuantity >= requiredQuantity ? 1 : 0.6;
    const reliability = 0.85 + (hash(p.id) % 10) / 100;
    const score =
      0.25 * qtyScore + 0.2 * locScore + 0.2 * priceScore + 0.15 * qualityScore + 0.1 * availScore + 0.1 * reliability;
    return {
      supplierName: p.sellerName,
      supplierType: p.sellerType,
      score: Math.round(score * 100),
      distanceKm: dist,
      available: p.availableQuantity,
      price: p.expectedPrice,
    } as MatchResult;
  });
  return results.sort((a, b) => b.score - a.score).slice(0, 5);
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
