// AI-Powered Intelligence Service
// Mock data and API-ready structure for AI Intelligence feature

import { ApiResponse } from './api';

export interface DemandForecast {
  cropName: string;
  region: string;
  currentDemand: number; // kg/day
  predictedDemand: number; // kg/day
  change: number; // percentage
  trend: 'UP' | 'DOWN' | 'STABLE';
  confidence: number; // 0-100
  insights: string;
  historicalData: Array<{ day: string; demand: number }>;
  period: '7d' | '14d' | '30d';
}

export interface PricePrediction {
  cropName: string;
  market: string;
  currentPrice: number;
  predictedPrice: number;
  change: number; // percentage
  trend: 'UP' | 'DOWN' | 'STABLE';
  minPrice: number;
  maxPrice: number;
  confidence: number;
  recommendation: string;
  priceHistory: Array<{ date: string; price: number }>;
}

export interface AIRecommendation {
  id: string;
  type: 'SELLING' | 'LOGISTICS' | 'QUALITY' | 'MARKET';
  title: string;
  description: string;
  impact: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  actionLabel: string;
  actionRoute: string;
  createdAt: string;
}

export interface QualityIntelligence {
  produceId: string;
  cropName: string;
  qualityScore: number; // 0-100
  grade: 'A' | 'B' | 'C';
  metrics: {
    freshness: number;
    colorTexture: number;
    spoilage: number;
  };
  issues: string[];
  certificateUrl?: string;
}

export interface MarketInsight {
  cropName: string;
  market: string;
  currentPrice: number;
  priceChange: number;
  demand: 'HIGH' | 'MEDIUM' | 'LOW';
  trend: 'UP' | 'DOWN' | 'STABLE';
}

export interface AIInsightFeed {
  id: string;
  type: 'DEMAND' | 'PRICE' | 'LOGISTICS' | 'QUALITY';
  title: string;
  message: string;
  timestamp: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface AIIntelligenceStats {
  demandForecast: {
    crop: string;
    trend: 'UP' | 'DOWN' | 'STABLE';
    change: number;
    period: string;
  };
  pricePrediction: {
    crop: string;
    expectedPrice: number;
    change: number;
    period: string;
  };
  qualityGrade: {
    grade: 'A' | 'B' | 'C';
    score: number;
  };
  logisticsSavings: {
    amount: number;
    percentage: number;
  };
}

const net = (ms = 180) => new Promise((r) => setTimeout(r, ms));
const ok = <T,>(data: T, message?: string): ApiResponse<T> => ({ 
  success: true, 
  data, 
  message, 
  timestamp: new Date().toISOString() 
});

// Mock data
const mockMarketInsights: MarketInsight[] = [
  { cropName: 'Grapes', market: 'Pune', currentPrice: 78, priceChange: 6.2, demand: 'HIGH', trend: 'UP' },
  { cropName: 'Onion', market: 'Nashik', currentPrice: 32, priceChange: -2.1, demand: 'MEDIUM', trend: 'DOWN' },
  { cropName: 'Tomato', market: 'Mumbai', currentPrice: 41, priceChange: 8.5, demand: 'HIGH', trend: 'UP' },
  { cropName: 'Wheat', market: 'Pune', currentPrice: 2350, priceChange: 2.3, demand: 'MEDIUM', trend: 'STABLE' },
  { cropName: 'Potato', market: 'Nashik', currentPrice: 18, priceChange: -1.2, demand: 'LOW', trend: 'DOWN' },
];

const mockAIInsights: AIInsightFeed[] = [
  { id: '1', type: 'DEMAND', title: 'Demand Spike Detected', message: 'Demand for grapes is rising in Pune market. Consider listing premium produce.', timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), priority: 'HIGH' },
  { id: '2', type: 'PRICE', title: 'Price Alert', message: 'Expected grape price increase of 8–10% in next 5 days.', timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), priority: 'HIGH' },
  { id: '3', type: 'LOGISTICS', title: 'Route Optimization', message: 'Route optimization can save approximately ₹460 on current shipment.', timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), priority: 'MEDIUM' },
  { id: '4', type: 'QUALITY', title: 'Quality Verification', message: 'Your latest lot received Grade A quality certification.', timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), priority: 'LOW' },
];

// Service functions
export async function getAIIntelligenceStats(): Promise<ApiResponse<AIIntelligenceStats>> {
  await net();
  const stats: AIIntelligenceStats = {
    demandForecast: {
      crop: 'Grapes',
      trend: 'UP',
      change: 18,
      period: 'Next 7 days',
    },
    pricePrediction: {
      crop: 'Grapes',
      expectedPrice: 82,
      change: 7,
      period: 'Next 5 days',
    },
    qualityGrade: {
      grade: 'A',
      score: 91,
    },
    logisticsSavings: {
      amount: 1240,
      percentage: 16,
    },
  };
  return ok(stats);
}

export async function getDemandForecast(
  cropName: string, 
  region: string, 
  period: '7d' | '14d' | '30d' = '7d'
): Promise<ApiResponse<DemandForecast>> {
  await net(800); // Simulate AI processing
  
  const currentDemand = 1240;
  const predictedDemand = 1470;
  const change = Math.round(((predictedDemand - currentDemand) / currentDemand) * 100 * 10) / 10;
  
  const days = period === '7d' ? 7 : period === '14d' ? 14 : 30;
  const historicalData = Array.from({ length: days }, (_, i) => ({
    day: `Day ${i + 1}`,
    demand: Math.round(currentDemand + ((predictedDemand - currentDemand) * i) / (days - 1) + Math.random() * 100 - 50),
  }));
  
  const forecast: DemandForecast = {
    cropName,
    region,
    currentDemand,
    predictedDemand,
    change,
    trend: change > 5 ? 'UP' : change < -5 ? 'DOWN' : 'STABLE',
    confidence: 85,
    insights: `AI predicts ${change > 0 ? 'increasing' : 'decreasing'} ${cropName.toLowerCase()} demand over the next ${days} days based on historical orders, mandi prices and marketplace activity.`,
    historicalData,
    period,
  };
  
  return ok(forecast);
}

export async function getPricePrediction(
  cropName: string,
  market: string
): Promise<ApiResponse<PricePrediction>> {
  await net(750);
  
  const currentPrice = 75;
  const predictedPrice = 82;
  const change = Math.round(((predictedPrice - currentPrice) / currentPrice) * 100 * 10) / 10;
  
  const priceHistory = Array.from({ length: 14 }, (_, i) => ({
    date: new Date(Date.now() - (13 - i) * 86400000).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
    price: Math.round(currentPrice + ((predictedPrice - currentPrice) * i) / 13 + Math.random() * 4 - 2),
  }));
  
  const prediction: PricePrediction = {
    cropName,
    market,
    currentPrice,
    predictedPrice,
    change,
    trend: change > 3 ? 'UP' : change < -3 ? 'DOWN' : 'STABLE',
    minPrice: Math.round(predictedPrice * 0.95),
    maxPrice: Math.round(predictedPrice * 1.05),
    confidence: 78,
    recommendation: `Consider selling 40–50% of your ${cropName.toLowerCase()} inventory over the next 3–5 days when demand is expected to peak. Monitor market conditions daily.`,
    priceHistory,
  };
  
  return ok(prediction);
}

export async function getAIRecommendations(farmerId?: string): Promise<ApiResponse<AIRecommendation[]>> {
  await net(300);
  
  const recommendations: AIRecommendation[] = [
    {
      id: 'REC001',
      type: 'SELLING',
      title: 'Optimal Selling Opportunity',
      description: 'Demand for premium grapes is expected to increase over the next 5 days. List your Grade A grapes now and target bulk buyers in Pune.',
      impact: '₹12,500 additional estimated revenue',
      priority: 'HIGH',
      actionLabel: 'List Produce',
      actionRoute: '/farmer/produce',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'REC002',
      type: 'LOGISTICS',
      title: 'Route Optimization Available',
      description: 'Current delivery route to Pune can be optimized to save time and transportation cost.',
      impact: '₹460 potential savings, 35 min faster',
      priority: 'MEDIUM',
      actionLabel: 'Optimize Route',
      actionRoute: '/farmer/logistics',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'REC003',
      type: 'MARKET',
      title: 'Price Increase Expected',
      description: 'Mandi prices for grapes are expected to rise by 8-10% in the next week due to increased demand.',
      impact: 'Higher profit margins',
      priority: 'HIGH',
      actionLabel: 'View Market Trends',
      actionRoute: '/farmer/price',
      createdAt: new Date().toISOString(),
    },
  ];
  
  return ok(recommendations);
}

export async function analyzeQuality(imageUrl: string, cropName: string): Promise<ApiResponse<QualityIntelligence>> {
  await net(1200); // Simulate image processing
  
  const score = Math.round(70 + Math.random() * 28);
  const grade: 'A' | 'B' | 'C' = score >= 90 ? 'A' : score >= 75 ? 'B' : 'C';
  
  const quality: QualityIntelligence = {
    produceId: 'PROD-' + Date.now(),
    cropName,
    qualityScore: score,
    grade,
    metrics: {
      freshness: Math.round(90 + Math.random() * 10),
      colorTexture: Math.round(85 + Math.random() * 10),
      spoilage: Math.round(Math.random() * 10),
    },
    issues: score < 85 ? ['Minor surface blemishes detected', 'Slight color variation'] : [],
    certificateUrl: grade === 'A' ? `/certificates/quality-${Date.now()}.pdf` : undefined,
  };
  
  return ok(quality, 'Quality analysis completed');
}

export async function getMarketInsights(cropFilter?: string): Promise<ApiResponse<MarketInsight[]>> {
  await net(200);
  
  let insights = [...mockMarketInsights];
  if (cropFilter) {
    insights = insights.filter(i => i.cropName.toLowerCase().includes(cropFilter.toLowerCase()));
  }
  
  return ok(insights);
}

export async function getAIInsightsFeed(limit: number = 10): Promise<ApiResponse<AIInsightFeed[]>> {
  await net(150);
  return ok(mockAIInsights.slice(0, limit));
}

export async function askFarmLinkAI(message: string, context?: any): Promise<ApiResponse<{ response: string }>> {
  await net(1000); // Simulate AI processing
  
  const lower = message.toLowerCase();
  let response = '';
  
  if (lower.includes('sell') || lower.includes('price')) {
    response = 'Based on current market trends, I recommend selling your grapes within the next 3-5 days. Prices are expected to increase by 8-10% in Pune market. Focus on bulk buyers for better margins.';
  } else if (lower.includes('shipment') || lower.includes('delivery')) {
    response = 'You currently have 3 active shipments. One shipment to Pune is in transit and expected to arrive in 4.5 hours. Would you like me to optimize your delivery routes?';
  } else if (lower.includes('market') || lower.includes('demand')) {
    response = 'Demand for grapes is high in Pune market right now. Current price is ₹78/kg with an expected increase to ₹82/kg. Tomato demand is also rising in Mumbai.';
  } else if (lower.includes('quality')) {
    response = 'Your latest produce lot received a Grade A quality certification with a score of 91/100. Freshness: 94%, Color/Texture: 90%. Great work!';
  } else {
    response = 'I can help you with market prices, demand forecasts, shipment tracking, quality checks, and selling recommendations. What would you like to know more about?';
  }
  
  return ok({ response });
}

// Real API integration template (commented out for now)
/*
export async function getDemandForecast(cropName: string, region: string, period: string): Promise<ApiResponse<DemandForecast>> {
  const response = await fetch(`/api/ai/demand-forecast`, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${getToken()}`
    },
    body: JSON.stringify({ cropName, region, period })
  });
  return response.json();
}

export async function askFarmLinkAI(message: string, context?: any): Promise<ApiResponse<{ response: string }>> {
  const response = await fetch(`/api/ai/assistant`, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${getToken()}`
    },
    body: JSON.stringify({ message, context })
  });
  return response.json();
}
*/
