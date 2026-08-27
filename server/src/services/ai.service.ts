// AI Service Abstraction
// Supports both mock and external AI providers

export interface QualityAnalysisResult {
  score: number;
  grade: string;
  confidence: number;
  appearance: number;
  color: number;
  size: number;
  damage: number;
  freshness: number;
  issues: string[];
  recommendation: string;
}

export interface DemandForecastResult {
  crop: string;
  currentDemand: string;
  expectedDemand: string;
  nextWeekDemand: string;
  confidence: number;
  trend: 'UP' | 'DOWN' | 'STABLE';
  recommendation: string;
}

export interface PricePredictionResult {
  crop: string;
  currentPrice: number;
  predictedPrice: number;
  minPrice: number;
  maxPrice: number;
  confidence: number;
  trend: 'UP' | 'DOWN' | 'STABLE';
  recommendation: string;
}

// Deterministic mock AI - generates realistic results based on inputs
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

export class MockAIService {
  async analyzeQuality(imageUrl: string, cropName: string): Promise<QualityAnalysisResult> {
    // Simulate processing delay
    await new Promise(r => setTimeout(r, 1500));
    
    const hash = hashString(imageUrl + cropName);
    const score = 75 + (hash % 20);
    const grade = score >= 90 ? 'A+' : score >= 80 ? 'A' : score >= 70 ? 'B+' : 'B';
    
    return {
      score,
      grade,
      confidence: 0.85 + (hash % 10) / 100,
      appearance: 70 + (hash % 25),
      color: 70 + ((hash >> 3) % 25),
      size: 70 + ((hash >> 6) % 25),
      damage: 70 + ((hash >> 9) % 25),
      freshness: 70 + ((hash >> 12) % 25),
      issues: score < 85 ? ['Minor surface marks'] : [],
      recommendation: score >= 85 
        ? 'Suitable for premium retail markets. Grade A quality confirmed.'
        : score >= 75
        ? 'Suitable for wholesale markets. Good quality produce.'
        : 'Consider local market sale. Some quality concerns detected.',
    };
  }

  async forecastDemand(crop: string): Promise<DemandForecastResult> {
    await new Promise(r => setTimeout(r, 800));
    
    const hash = hashString(crop + new Date().toISOString().split('T')[0]);
    const trends: ('UP' | 'DOWN' | 'STABLE')[] = ['UP', 'DOWN', 'STABLE'];
    const trend = trends[hash % 3];
    
    return {
      crop,
      currentDemand: trend === 'UP' ? 'High' : trend === 'DOWN' ? 'Medium' : 'Stable',
      expectedDemand: trend === 'UP' ? '+14%' : trend === 'DOWN' ? '-5%' : '+2%',
      nextWeekDemand: trend === 'UP' ? 'Very High' : 'High',
      confidence: 0.82 + (hash % 12) / 100,
      trend,
      recommendation: trend === 'UP' 
        ? `Consider listing 100-120 qtl of ${crop.toLowerCase()} before demand peaks.`
        : trend === 'DOWN'
        ? `Hold inventory. Demand expected to recover in 2-3 weeks.`
        : `Market is stable. List at current market rates.`,
    };
  }

  async predictPrice(crop: string, currentPrice: number): Promise<PricePredictionResult> {
    await new Promise(r => setTimeout(r, 600));
    
    const hash = hashString(crop + new Date().toISOString().split('T')[0]);
    const change = ((hash % 10) - 3) / 100;
    const predicted = Math.round(currentPrice * (1 + change));
    
    return {
      crop,
      currentPrice,
      predictedPrice: predicted,
      minPrice: Math.round(predicted * 0.95),
      maxPrice: Math.round(predicted * 1.05),
      confidence: 0.80 + (hash % 15) / 100,
      trend: change > 0.02 ? 'UP' : change < -0.02 ? 'DOWN' : 'STABLE',
      recommendation: change > 0.02
        ? `Prices trending up. Consider holding for better rates.`
        : `Good time to sell at current rates.`,
    };
  }
}

export const aiService = new MockAIService();
