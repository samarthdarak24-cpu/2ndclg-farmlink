import { Router } from 'express';
import { asyncHandler, ok, fail } from '../config/response.js';
import { authenticate } from '../middleware/auth.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();

interface MandiPrice {
  state: string;
  market: string;
  commodity: string;
  variety: string;
  minPrice: number;
  maxPrice: number;
  modalPrice: number;
  arrivalDate: string;
  district: string;
  change?: number;
  demand?: 'high' | 'medium' | 'low';
  forecast?: string;
}

const MANDI_DATA: MandiPrice[] = [
  { state: 'Maharashtra', market: 'Nashik', district: 'Nashik', commodity: 'Onion', variety: 'Red Onion', minPrice: 1200, maxPrice: 2400, modalPrice: 1800, arrivalDate: new Date().toISOString().split('T')[0], change: 5.2, demand: 'high', forecast: 'Rising' },
  { state: 'Maharashtra', market: 'Pune', district: 'Pune', commodity: 'Onion', variety: 'Red Onion', minPrice: 1400, maxPrice: 2600, modalPrice: 2000, arrivalDate: new Date().toISOString().split('T')[0], change: 3.1, demand: 'medium', forecast: 'Stable' },
  { state: 'Maharashtra', market: 'Mumbai', district: 'Mumbai', commodity: 'Onion', variety: 'Red Onion', minPrice: 1600, maxPrice: 2800, modalPrice: 2200, arrivalDate: new Date().toISOString().split('T')[0], change: -2.1, demand: 'high', forecast: 'Rising' },
  { state: 'Gujarat', market: 'Ahmedabad', district: 'Ahmedabad', commodity: 'Onion', variety: 'Red Onion', minPrice: 1000, maxPrice: 2000, modalPrice: 1500, arrivalDate: new Date().toISOString().split('T')[0], change: 4.5, demand: 'high', forecast: 'Rising' },
  { state: 'Madhya Pradesh', market: 'Indore', district: 'Indore', commodity: 'Onion', variety: 'Red Onion', minPrice: 1100, maxPrice: 2100, modalPrice: 1600, arrivalDate: new Date().toISOString().split('T')[0], change: 1.8, demand: 'medium', forecast: 'Stable' },
  { state: 'Rajasthan', market: 'Jaipur', district: 'Jaipur', commodity: 'Onion', variety: 'Red Onion', minPrice: 1300, maxPrice: 2300, modalPrice: 1800, arrivalDate: new Date().toISOString().split('T')[0], change: -0.5, demand: 'medium', forecast: 'Stable' },
  { state: 'Karnataka', market: 'Bengaluru', district: 'Bengaluru', commodity: 'Tomato', variety: 'Hybrid', minPrice: 2000, maxPrice: 4000, modalPrice: 3000, arrivalDate: new Date().toISOString().split('T')[0], change: 12.3, demand: 'high', forecast: 'Rising' },
  { state: 'Maharashtra', market: 'Nashik', district: 'Nashik', commodity: 'Tomato', variety: 'Hybrid', minPrice: 1500, maxPrice: 3500, modalPrice: 2500, arrivalDate: new Date().toISOString().split('T')[0], change: 8.7, demand: 'high', forecast: 'Rising' },
  { state: 'Gujarat', market: 'Surat', district: 'Surat', commodity: 'Tomato', variety: 'Hybrid', minPrice: 1800, maxPrice: 3800, modalPrice: 2800, arrivalDate: new Date().toISOString().split('T')[0], change: 6.2, demand: 'high', forecast: 'Rising' },
  { state: 'Tamil Nadu', market: 'Chennai', district: 'Chennai', commodity: 'Tomato', variety: 'Hybrid', minPrice: 2200, maxPrice: 4200, modalPrice: 3200, arrivalDate: new Date().toISOString().split('T')[0], change: 4.1, demand: 'medium', forecast: 'Stable' },
  { state: 'Uttar Pradesh', market: 'Lucknow', district: 'Lucknow', commodity: 'Wheat', variety: 'Sharbati', minPrice: 2200, maxPrice: 2800, modalPrice: 2500, arrivalDate: new Date().toISOString().split('T')[0], change: -1.2, demand: 'medium', forecast: 'Stable' },
  { state: 'Punjab', market: 'Ludhiana', district: 'Ludhiana', commodity: 'Wheat', variety: 'Premium', minPrice: 2400, maxPrice: 3000, modalPrice: 2700, arrivalDate: new Date().toISOString().split('T')[0], change: 2.3, demand: 'high', forecast: 'Rising' },
  { state: 'Madhya Pradesh', market: 'Bhopal', district: 'Bhopal', commodity: 'Wheat', variety: 'Golden', minPrice: 2100, maxPrice: 2700, modalPrice: 2400, arrivalDate: new Date().toISOString().split('T')[0], change: 1.5, demand: 'medium', forecast: 'Stable' },
  { state: 'Haryana', market: 'Ambala', district: 'Ambala', commodity: 'Wheat', variety: 'Sharbat', minPrice: 2300, maxPrice: 2900, modalPrice: 2600, arrivalDate: new Date().toISOString().split('T')[0], change: 0.8, demand: 'medium', forecast: 'Stable' },
  { state: 'Karnataka', market: 'Mysore', district: 'Mysore', commodity: 'Rice', variety: 'Sona Masoori', minPrice: 2800, maxPrice: 3800, modalPrice: 3300, arrivalDate: new Date().toISOString().split('T')[0], change: 3.4, demand: 'high', forecast: 'Rising' },
  { state: 'Tamil Nadu', market: 'Coimbatore', district: 'Coimbatore', commodity: 'Rice', variety: 'Ponni', minPrice: 3000, maxPrice: 4000, modalPrice: 3500, arrivalDate: new Date().toISOString().split('T')[0], change: 1.2, demand: 'medium', forecast: 'Stable' },
  { state: 'Andhra Pradesh', market: 'Hyderabad', district: 'Hyderabad', commodity: 'Rice', variety: 'Basmati', minPrice: 4000, maxPrice: 5500, modalPrice: 4750, arrivalDate: new Date().toISOString().split('T')[0], change: 5.6, demand: 'high', forecast: 'Rising' },
  { state: 'Maharashtra', market: 'Nagpur', district: 'Nagpur', commodity: 'Orange', variety: 'Nagpur', minPrice: 3000, maxPrice: 5000, modalPrice: 4000, arrivalDate: new Date().toISOString().split('T')[0], change: -3.2, demand: 'medium', forecast: 'Falling' },
  { state: 'Madhya Pradesh', market: 'Ratlam', district: 'Ratlam', commodity: 'Soybean', variety: 'Yellow', minPrice: 4000, maxPrice: 5200, modalPrice: 4600, arrivalDate: new Date().toISOString().split('T')[0], change: 7.8, demand: 'high', forecast: 'Rising' },
  { state: 'Maharashtra', market: 'Latur', district: 'Latur', commodity: 'Tur Dal', variety: 'Tur', minPrice: 5500, maxPrice: 7200, modalPrice: 6350, arrivalDate: new Date().toISOString().split('T')[0], change: 2.1, demand: 'medium', forecast: 'Stable' },
  { state: 'Karnataka', market: 'Gadag', district: 'Gadag', commodity: 'Chickpea', variety: 'Kabuli', minPrice: 5000, maxPrice: 6500, modalPrice: 5750, arrivalDate: new Date().toISOString().split('T')[0], change: 4.3, demand: 'high', forecast: 'Rising' },
  { state: 'Maharashtra', market: 'Solapur', district: 'Solapur', commodity: 'Grapes', variety: 'Thompson Seedless', minPrice: 4000, maxPrice: 7000, modalPrice: 5500, arrivalDate: new Date().toISOString().split('T')[0], change: 9.2, demand: 'high', forecast: 'Rising' },
  { state: 'Maharashtra', market: 'Sangli', district: 'Sangli', commodity: 'Grapes', variety: 'Sonaka', minPrice: 4500, maxPrice: 7500, modalPrice: 6000, arrivalDate: new Date().toISOString().split('T')[0], change: 11.5, demand: 'high', forecast: 'Rising' },
  { state: 'Andhra Pradesh', market: 'Visakhapatnam', district: 'Visakhapatnam', commodity: 'Mango', variety: 'Alphonso', minPrice: 6000, maxPrice: 10000, modalPrice: 8000, arrivalDate: new Date().toISOString().split('T')[0], change: -5.0, demand: 'medium', forecast: 'Falling' },
  { state: 'Uttar Pradesh', market: 'Varanasi', district: 'Varanasi', commodity: 'Potato', variety: 'Chipsona', minPrice: 800, maxPrice: 1500, modalPrice: 1150, arrivalDate: new Date().toISOString().split('T')[0], change: 2.5, demand: 'medium', forecast: 'Stable' },
  { state: 'West Bengal', market: 'Kolkata', district: 'Kolkata', commodity: 'Potato', variety: 'Jyoti', minPrice: 700, maxPrice: 1400, modalPrice: 1050, arrivalDate: new Date().toISOString().split('T')[0], change: 1.8, demand: 'high', forecast: 'Stable' },
  { state: 'Maharashtra', market: 'Jalgaon', district: 'Jalgaon', commodity: 'Banana', variety: 'Himalayan', minPrice: 2000, maxPrice: 3500, modalPrice: 2750, arrivalDate: new Date().toISOString().split('T')[0], change: 3.5, demand: 'high', forecast: 'Rising' },
  { state: 'Tamil Nadu', market: 'Nagercoil', district: 'Nagercoil', commodity: 'Banana', variety: 'Robusta', minPrice: 2200, maxPrice: 3800, modalPrice: 3000, arrivalDate: new Date().toISOString().split('T')[0], change: 2.8, demand: 'medium', forecast: 'Stable' },
  { state: 'Madhya Pradesh', market: 'Ujjain', district: 'Ujjain', commodity: 'Garlic', variety: 'Madhya Pradesh', minPrice: 3000, maxPrice: 6000, modalPrice: 4500, arrivalDate: new Date().toISOString().split('T')[0], change: 6.4, demand: 'high', forecast: 'Rising' },
  { state: 'Rajasthan', market: 'Jodhpur', district: 'Jodhpur', commodity: 'Garlic', variety: 'Rajasthani', minPrice: 3200, maxPrice: 6200, modalPrice: 4700, arrivalDate: new Date().toISOString().split('T')[0], change: 5.1, demand: 'medium', forecast: 'Stable' },
  { state: 'Maharashtra', market: 'Nashik', district: 'Nashik', commodity: 'Cotton', variety: 'BT Cotton', minPrice: 5500, maxPrice: 7200, modalPrice: 6350, arrivalDate: new Date().toISOString().split('T')[0], change: -1.5, demand: 'high', forecast: 'Stable' },
  { state: 'Gujarat', market: 'Rajkot', district: 'Rajkot', commodity: 'Cotton', variety: 'BT Cotton', minPrice: 5800, maxPrice: 7500, modalPrice: 6650, arrivalDate: new Date().toISOString().split('T')[0], change: 2.2, demand: 'high', forecast: 'Rising' },
  { state: 'Maharashtra', market: 'Kolhapur', district: 'Kolhapur', commodity: 'Tur', variety: 'Maharashtra', minPrice: 5200, maxPrice: 7000, modalPrice: 6100, arrivalDate: new Date().toISOString().split('T')[0], change: 3.8, demand: 'medium', forecast: 'Stable' },
  { state: 'Maharashtra', market: 'Nashik', district: 'Nashik', commodity: 'Potato', variety: 'Nashik Red', minPrice: 900, maxPrice: 1700, modalPrice: 1300, arrivalDate: new Date().toISOString().split('T')[0], change: 1.2, demand: 'medium', forecast: 'Stable' },
  { state: 'Maharashtra', market: 'Pune', district: 'Pune', commodity: 'Spinach', variety: 'Green', minPrice: 1500, maxPrice: 3000, modalPrice: 2250, arrivalDate: new Date().toISOString().split('T')[0], change: 8.5, demand: 'high', forecast: 'Rising' },
  { state: 'Delhi', market: 'Azadpur', district: 'Delhi', commodity: 'Cauliflower', variety: 'Hybrid', minPrice: 1000, maxPrice: 2500, modalPrice: 1750, arrivalDate: new Date().toISOString().split('T')[0], change: 4.2, demand: 'medium', forecast: 'Stable' },
  { state: 'Maharashtra', market: 'Aurangabad', district: 'Aurangabad', commodity: 'Jowar', variety: 'White', minPrice: 2000, maxPrice: 3200, modalPrice: 2600, arrivalDate: new Date().toISOString().split('T')[0], change: 1.5, demand: 'low', forecast: 'Stable' },
  { state: 'Karnataka', market: 'Gulbarga', district: 'Gulbarga', commodity: 'Bajra', variety: 'Hybrid', minPrice: 1800, maxPrice: 2800, modalPrice: 2300, arrivalDate: new Date().toISOString().split('T')[0], change: 2.7, demand: 'medium', forecast: 'Stable' },
  { state: 'Rajasthan', market: 'Bikaner', district: 'Bikaner', commodity: 'Mustard', variety: 'Yellow', minPrice: 4000, maxPrice: 5500, modalPrice: 4750, arrivalDate: new Date().toISOString().split('T')[0], change: 3.3, demand: 'high', forecast: 'Rising' },
  { state: 'Maharashtra', market: 'Solapur', district: 'Solapur', commodity: 'Grapes', variety: 'Globe', minPrice: 3500, maxPrice: 6500, modalPrice: 5000, arrivalDate: new Date().toISOString().split('T')[0], change: 7.8, demand: 'high', forecast: 'Rising' },
  { state: 'Maharashtra', market: 'Nashik', district: 'Nashik', commodity: 'Grapes', variety: 'Red Globe', minPrice: 5000, maxPrice: 8000, modalPrice: 6500, arrivalDate: new Date().toISOString().split('T')[0], change: 10.2, demand: 'high', forecast: 'Rising' },
];

router.get(
  '/prices',
  asyncHandler(async (req, res) => {
    const { commodity, state, market } = req.query;
    let results = [...MANDI_DATA];

    if (commodity) results = results.filter(r => r.commodity.toLowerCase().includes(String(commodity).toLowerCase()));
    if (state) results = results.filter(r => r.state.toLowerCase().includes(String(state).toLowerCase()));
    if (market) results = results.filter(r => r.market.toLowerCase().includes(String(market).toLowerCase()));

    const stats = {
      trendingUp: results.filter(r => (r.change || 0) > 0).length,
      trendingDown: results.filter(r => (r.change || 0) < 0).length,
      highDemand: results.filter(r => r.demand === 'high').length,
      avgPrice: Math.round(results.reduce((s, r) => s + r.modalPrice, 0) / (results.length || 1)),
    };

    const commodities = [...new Set(MANDI_DATA.map(r => r.commodity))].sort();
    const states = [...new Set(MANDI_DATA.map(r => r.state))].sort();

    res.json(ok({ prices: results, stats, commodities, states }));
  })
);

router.get(
  '/prices/:commodity',
  asyncHandler(async (req, res) => {
    const results = MANDI_DATA.filter(r => r.commodity.toLowerCase() === req.params.commodity.toLowerCase());
    if (!results.length) return res.status(404).json(fail(`No data for ${req.params.commodity}`, 'NOT_FOUND'));
    res.json(ok(results));
  })
);

router.get(
  '/commodities',
  asyncHandler(async (_req, res) => {
    const commodities = [...new Set(MANDI_DATA.map(r => ({
      name: r.commodity,
      varieties: [...new Set(MANDI_DATA.filter(m => m.commodity === r.commodity).map(m => m.variety))],
    })))].sort((a, b) => a.name.localeCompare(b.name));
    res.json(ok(commodities));
  })
);

router.get(
  '/states',
  asyncHandler(async (_req, res) => {
    const states = [...new Set(MANDI_DATA.map(r => ({
      name: r.state,
      markets: [...new Set(MANDI_DATA.filter(m => m.state === r.state).map(m => m.market))],
    })))].sort((a, b) => a.name.localeCompare(b.name));
    res.json(ok(states));
  })
);

router.get(
  '/summary',
  asyncHandler(async (_req, res) => {
    const summary = MANDI_DATA.reduce((acc, r) => {
      if (!acc[r.commodity]) acc[r.commodity] = [];
      acc[r.commodity].push(r.modalPrice);
      return acc;
    }, {} as Record<string, number[]>);

    const priceSummary = Object.entries(summary).map(([crop, prices]) => ({
      commodity: crop,
      minModal: Math.min(...prices),
      maxModal: Math.max(...prices),
      avgModal: Math.round(prices.reduce((s, p) => s + p, 0) / prices.length),
      marketsCount: MANDI_DATA.filter(m => m.commodity === crop).length,
    }));

    res.json(ok(priceSummary));
  })
);

export default router;
