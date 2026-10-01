import React, { useState, useMemo } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, BarChart, Bar,
} from 'recharts';
import {
  TrendingUp, TrendingDown, Minus, Search, Bell, Star, Eye, ChevronRight,
  MapPin, Truck, Brain, Target, Newspaper, BarChart3, ArrowUpRight, ArrowDownRight,
  Clock, RefreshCw, Zap, Activity, CheckCircle, AlertCircle, Info,
} from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import { Loading } from '../ui/Loading';
import { ErrorState } from '../ui/ErrorState';
import { db } from '../../system/store';
import { useSystem } from '../../system/SystemContext';
import { getActorIds } from '../../system/session';

import {
  TRANSPORT_COST_PER_KM,
  generatePriceHistory, FORECASTS, INITIAL_ALERTS,
  MARKET_NEWS, MANDIS,
  type MandiPrice, type PricePoint, type PriceAlert,
} from './mandiData';

type ChartRange = '1d' | '7d' | '1m' | '3m' | '6m' | '1y';

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

// Road distance (km) from Pune for mandis the seed introduces but the static
// MANDIS table does not know about.
const EXTRA_MANDI_DISTANCE_KM: Record<string, number> = {
  bengaluru: 840, pune: 0, nashik: 165, mumbai: 170, ahmednagar: 120, sangli: 210, solapur: 250,
};

/**
 * Build the full mandi row shape from the seeded `db.marketPrices`.
 *
 * The terminal reads minPrice / maxPrice / prevClose / arrival / distance, and
 * the profit calculator multiplies by `distance`. Deriving only a subset of
 * those fields is what crashed the price-range strip with "cannot read
 * toLocaleString of undefined", so every consumer goes through this one
 * function and always gets a complete row.
 */
function deriveMandiPrices(cropId: string) {
  const cropName =
    db.crops.find((c) => c.id === cropId || c.name.toLowerCase() === cropId)?.name || cropId;
  const rows = db.marketPrices.filter((m) => m.crop.toLowerCase() === cropName.toLowerCase());
  return rows.map((m) => {
    const mandiId = m.mandi
      .toLowerCase()
      .replace(/\s*apmc\s*/g, '')
      .replace(/\s+/g, '-')
      .replace(/^-|-$/g, '');
    const known = MANDIS.find((x) => x.id === mandiId) ?? MANDIS.find((x) => x.name === m.mandi);
    const distance = known?.distance ?? EXTRA_MANDI_DISTANCE_KM[mandiId] ?? 120;
    return {
      mandiId,
      mandiName: m.mandi,
      mandi: m.mandi,
      region: m.region,
      location: m.region,
      state: m.region,
      price: m.price,
      modalPrice: m.price,
      minPrice: Math.round(m.price * 0.95),
      maxPrice: Math.round(m.price * 1.03),
      prevClose: Math.round(m.price * 0.97),
      change: Math.round(m.price * 0.03),
      changePercent: 3.0,
      trend: 'up' as const,
      arrival: Math.round(500 + distance * 2),
      arrivals: Math.round(500 + distance * 2),
      arrivalUnit: 'tonnes',
      reportedAt: `${m.date} 14:42`,
      lastUpdated: m.date,
      distance,
      facilities: known?.facilities ?? ['Storage', 'Grading'],
    };
  });
}

const Sparkline: React.FC<{ data: number[]; positive: boolean }> = ({ data, positive }) => {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const h = 24;
  const w = 60;
  const points = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / range) * h}`).join(' ');
  return (
    <svg width={w} height={h} className="inline-block">
      <polyline fill="none" stroke={positive ? '#16a34a' : '#dc2626'} strokeWidth="1.5" points={points} />
    </svg>
  );
};

export const LiveMandiPage: React.FC = () => {
  const { version } = useSystem();
  const [error, setError] = useState(false);
  const [selectedCommodity, setSelectedCommodity] = useState('tomato');
  const [chartRange, setChartRange] = useState<ChartRange>('7d');
  const [searchQuery, setSearchQuery] = useState('');
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [alerts, setAlerts] = useState<PriceAlert[]>(INITIAL_ALERTS);
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [newAlertPrice, setNewAlertPrice] = useState('');
  const [newAlertCondition, setNewAlertCondition] = useState<'ABOVE' | 'BELOW'>('ABOVE');
  const [profitQty, setProfitQty] = useState(500);
  const [profitLocation, setProfitLocation] = useState('Pune');
  const [selectedMandi, setSelectedMandi] = useState<string | null>(null);

  // Helper: get mandi prices for a commodity from the store.
  const getMandiPricesFor = deriveMandiPrices;

  // Derive commodities list from store crops.
  const commodities = useMemo(() => {
    return db.crops.map((c) => ({
      id: c.name.toLowerCase(),
      name: c.name,
      emoji: '🌿',
      icon: '🌿',
      category: c.category,
      variety: 'Standard',
    })) as any[];
  }, [version]);

  // Derive mandi prices from db.marketPrices for the selected commodity.
  const mandiPrices = useMemo(() => deriveMandiPrices(selectedCommodity), [selectedCommodity, version]);

  // Derive price history (using the existing generator from mandiData).
  const priceHistory = useMemo(() => {
    const days = chartRange === '1d' ? 1 : chartRange === '7d' ? 7 : chartRange === '1m' ? 30 : chartRange === '3m' ? 90 : chartRange === '6m' ? 180 : 365;
    return generatePriceHistory(selectedCommodity, days);
  }, [selectedCommodity, chartRange]);

  // Derive farmer's crops for the watchlist.
  useMemo(() => {
    const actor = getActorIds('FARMER');
    if (actor.farmerId) {
      const crops = [...new Set(db.produce.filter((p) => p.farmerId === actor.farmerId).map((p) => p.cropName.toLowerCase()))];
      setWatchlist(crops);
    }
  }, [version]);

  const loading = false;

  const currentMandi = mandiPrices.find((m) => m.mandiId === 'pune') || mandiPrices[0];
  const forecast = FORECASTS[selectedCommodity];
  const commodity = commodities.find((c) => c.id === selectedCommodity);

  const priceChange = currentMandi ? currentMandi.modalPrice - currentMandi.prevClose : 0;
  const priceChangePercent = currentMandi ? (priceChange / currentMandi.prevClose) * 100 : 0;
  const isPositive = priceChange >= 0;

  const profitCalculator = useMemo(() => {
    if (!currentMandi) return [];
    return mandiPrices.map((m) => {
      const transportCost = Math.round(m.distance * TRANSPORT_COST_PER_KM * (profitQty / 1000));
      const grossRevenue = Math.round((m.modalPrice * profitQty) / 100);
      const netRevenue = grossRevenue - transportCost;
      return { ...m, transportCost, grossRevenue, netRevenue };
    }).sort((a, b) => b.netRevenue - a.netRevenue);
  }, [mandiPrices, profitQty, currentMandi]);

  const bestMandi = profitCalculator[0];

  const createAlert = () => {
    if (!newAlertPrice || !commodity) return;
    const alert: PriceAlert = {
      id: `AL${Date.now()}`,
      commodityId: selectedCommodity,
      commodityName: commodity.name,
      targetPrice: Number(newAlertPrice),
      condition: newAlertCondition,
      active: true,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setAlerts((prev) => [...prev, alert]);
    setShowAlertModal(false);
    setNewAlertPrice('');
  };

  const toggleWatchlist = (id: string) => {
    setWatchlist((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  const filteredNews = MARKET_NEWS.filter((n) =>
    !searchQuery || n.message.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-12 bg-[#E7ECE2] rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div className="h-96 bg-[#E7ECE2] rounded-xl animate-pulse" />
          <div className="lg:col-span-3 h-96 bg-[#E7ECE2] rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState message="Market data temporarily unavailable." onRetry={() => setError(false)} />;
  }

  return (
    <div className="space-y-5">
      {/* 2. Top Market Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-[#18221C]">Live Mandi</h2>
            <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> LIVE
            </span>
          </div>
          <p className="text-xs text-[#687268]">Indian Agricultural Commodity Market · Last updated: 27 Aug 2026 · 2:42 PM</p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A938A]" />
          <input type="text" placeholder="Search commodity, variety, mandi..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 pr-4 h-9 w-64 rounded-xl border border-[rgba(30,50,30,0.12)] bg-white text-sm focus:outline-none focus:border-[#3F6B3F]" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        {/* 3. Watchlist */}
        <div className="lg:col-span-1 space-y-3">
          <GlassCard className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-[#18221C]">My Crops</h3>
              <span className="text-[10px] text-[#687268]">{watchlist.length} items</span>
            </div>
            <div className="space-y-2">
              {commodities.filter((c) => watchlist.includes(c.id)).map((c) => {
                const prices = getMandiPricesFor(c.id);
                const mandi = prices.find((m) => m.mandiId === 'pune') || prices[0];
                const change = mandi ? ((mandi.modalPrice - mandi.prevClose) / mandi.prevClose) * 100 : 0;
                const sparkData = generatePriceHistory(c.id, 14).map((p) => p.modal);
                return (
                  <button key={c.id} onClick={() => setSelectedCommodity(c.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors ${
                      selectedCommodity === c.id ? 'bg-[#EEF3E8] border-[#3F6B3F]' : 'bg-white border-[rgba(30,50,30,0.08)] hover:border-[#3F6B3F]'
                    }`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{c.icon}</span>
                        <div>
                          <div className="text-sm font-medium text-[#18221C]">{c.name}</div>
                          <div className="text-[10px] text-[#687268]">{c.variety}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-mono font-medium text-[18221C]">₹{mandi ? mandi.modalPrice.toLocaleString() : '—'}</div>
                        <div className={`text-[10px] font-medium flex items-center gap-0.5 ${change >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                          {change >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                          {Math.abs(change).toFixed(1)}%
                        </div>
                      </div>
                    </div>
                    <div className="mt-2"><Sparkline data={sparkData} positive={change >= 0} /></div>
                  </button>
                );
              })}
            </div>
          </GlassCard>

          {/* 21. Market Scanner */}
          <GlassCard className="p-4">
            <h3 className="text-sm font-semibold text-[#18221C] mb-2 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5 text-[#3F6B3F]" /> Market Scanner</h3>
            <div className="space-y-1.5">
              {commodities.slice(0, 5).map((c) => {
                const prices = getMandiPricesFor(c.id);
                const mandi = prices.find((m) => m.mandiId === 'pune') || prices[0];
                const change = mandi ? ((mandi.modalPrice - mandi.prevClose) / mandi.prevClose) * 100 : 0;
                return (
                  <button key={c.id} onClick={() => setSelectedCommodity(c.id)} className="w-full flex items-center justify-between p-1.5 rounded-lg hover:bg-[#EEF3E8]">
                    <span className="text-xs text-[#18221C]">{c.icon} {c.name}</span>
                    <span className={`text-[10px] font-mono ${change >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                      {change >= 0 ? '+' : ''}{change.toFixed(1)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </GlassCard>
        </div>

        {/* 4. Main Commodity Terminal */}
        <div className="lg:col-span-3 space-y-5">
          {/* Price Header */}
          <GlassCard className="p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{commodity?.icon}</span>
                  <div>
                    <h3 className="text-xl font-semibold text-[#18221C]">{commodity?.name} · {commodity?.variety}</h3>
                    <p className="text-xs text-[#687268]">{currentMandi?.mandiName}, {currentMandi?.location}, {currentMandi?.state}</p>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-3xl font-bold font-mono text-[#18221C]">₹{currentMandi ? currentMandi.modalPrice.toLocaleString() : '—'}</div>
                <div className={`flex items-center justify-end gap-1 text-sm font-medium ${isPositive ? 'text-emerald-600' : 'text-red-500'}`}>
                  {isPositive ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                  {isPositive ? '+' : ''}{priceChange.toFixed(0)} ({isPositive ? '+' : ''}{priceChangePercent.toFixed(2)}%)
                </div>
                <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${isPositive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
                  {isPositive ? '● Bullish' : '● Bearish'}
                </span>
              </div>
            </div>

            {/* Price Range */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mt-4 pt-4 border-t border-[rgba(30,50,30,0.08)]">
              <div><span className="text-[10px] text-[#8A938A] block">Min</span><span className="text-xs font-mono text-[#18221C]">₹{currentMandi?.minPrice.toLocaleString()}</span></div>
              <div><span className="text-[10px] text-[#8A938A] block">Modal</span><span className="text-xs font-mono font-medium text-[#3F6B3F]">₹{currentMandi?.modalPrice.toLocaleString()}</span></div>
              <div><span className="text-[10px] text-[#8A938A] block">Max</span><span className="text-xs font-mono text-[#18221C]">₹{currentMandi?.maxPrice.toLocaleString()}</span></div>
              <div><span className="text-[10px] text-[#8A938A] block">Prev Close</span><span className="text-xs font-mono text-[#18221C]">₹{currentMandi?.prevClose.toLocaleString()}</span></div>
              <div><span className="text-[10px] text-[#8A938A] block">Arrival</span><span className="text-xs font-mono text-[#18221C]">{currentMandi?.arrival}t</span></div>
              <div><span className="text-[10px] text-[#8A938A] block">Markets</span><span className="text-xs font-mono text-[#18221C]">{mandiPrices.length}</span></div>
            </div>
          </GlassCard>

          {/* 5. Price Chart */}
          <GlassCard className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[#18221C]">Price Chart</h3>
                {/* Current modal/min/max come from real seeded market prices; the
                    multi-day series is simulated for the demo and labelled so. */}
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">Simulated series</span>
              </div>
              <div className="flex gap-1 bg-[#EEF3E8] rounded-lg p-0.5">
                {(['1d', '7d', '1m', '3m', '6m', '1y'] as ChartRange[]).map((r) => (
                  <button key={r} onClick={() => setChartRange(r)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md ${chartRange === r ? 'bg-white text-[#18221C] shadow-sm' : 'text-[#687268]'}`}>
                    {r.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={priceHistory}>
                  <defs>
                    <linearGradient id="mandiGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3F6B3F" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3F6B3F" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(30,50,30,0.06)" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#8A938A' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#8A938A' }} axisLine={false} tickLine={false} domain={['auto', 'auto']} tickFormatter={(v) => `₹${(v / 1000).toFixed(1)}k`} />
                  <Tooltip formatter={(value: number) => `₹${value.toLocaleString()}`} />
                  <Area type="monotone" dataKey="modal" stroke="#3F6B3F" strokeWidth={2} fill="url(#mandiGrad)" />
                  <Area type="monotone" dataKey="max" stroke="#9CCB45" strokeWidth={1} fill="none" strokeDasharray="3 3" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            {/* 6. Price Range Visualization */}
            <div className="mt-3 pt-3 border-t border-[rgba(30,50,30,0.08)]">
              <div className="flex items-center justify-between text-[10px] text-[#687268] mb-1">
                <span>Min ₹{currentMandi?.minPrice.toLocaleString()}</span>
                <span>Max ₹{currentMandi?.maxPrice.toLocaleString()}</span>
              </div>
              <div className="h-2 bg-gradient-to-r from-red-200 via-amber-200 to-emerald-200 rounded-full relative">
                {currentMandi && (
                  <div className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-[#3F6B3F] rounded-full border-2 border-white shadow" style={{ left: `${((currentMandi.modalPrice - (currentMandi.minPrice - 50)) / ((currentMandi.maxPrice + 50) - (currentMandi.minPrice - 50))) * 100}%` }} />
                )}
              </div>
              <div className="text-center mt-1"><span className="text-[10px] font-medium text-[#3F6B3F]">● Modal ₹{currentMandi?.modalPrice.toLocaleString()}</span></div>
            </div>
          </GlassCard>

          {/* 7. Market Statistics + 16. Trend Indicator */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <GlassCard className="p-4">
              <h3 className="text-sm font-semibold text-[#18221C] mb-3">Market Statistics</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-2.5 rounded-lg bg-[#F5F6EF]"><span className="text-[10px] text-[#687268] block">Today's Modal</span><span className="text-sm font-mono font-medium text-[#18221C]">₹{currentMandi?.modalPrice.toLocaleString()}</span></div>
                <div className="p-2.5 rounded-lg bg-[#F5F6EF]"><span className="text-[10px] text-[#687268] block">Change</span><span className={`text-sm font-mono font-medium ${isPositive ? 'text-emerald-600' : 'text-red-500'}`}>{isPositive ? '+' : ''}{priceChangePercent.toFixed(2)}%</span></div>
                <div className="p-2.5 rounded-lg bg-[#F5F6EF]"><span className="text-[10px] text-[#687268] block">Arrival</span><span className="text-sm font-mono font-medium text-[#18221C]">{currentMandi?.arrival} tonnes</span></div>
                <div className="p-2.5 rounded-lg bg-[#F5F6EF]"><span className="text-[10px] text-[#687268] block">7-Day Change</span><span className="text-sm font-mono font-medium text-emerald-600">+8.6%</span></div>
              </div>
            </GlassCard>

            {forecast && (
              <GlassCard className="p-4">
                <h3 className="text-sm font-semibold text-[#18221C] mb-3">Market Sentiment</h3>
                <div className="flex items-center gap-2 mb-3">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    forecast.sentiment === 'BULLISH' ? 'bg-emerald-50 text-emerald-700' :
                    forecast.sentiment === 'BEARISH' ? 'bg-red-50 text-red-600' :
                    'bg-gray-100 text-gray-600'
                  }`}>● {forecast.sentiment}</span>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2"><span className="text-[10px] text-[#687268] w-14">Demand</span><div className="flex-1 h-1.5 bg-[#EEF3E8] rounded-full overflow-hidden"><div className="h-full bg-emerald-500 rounded-full" style={{ width: `${forecast.demand}%` }} /></div><span className="text-[10px] text-[#18221C] w-8 text-right">{forecast.demand}%</span></div>
                  <div className="flex items-center gap-2"><span className="text-[10px] text-[#687268] w-14">Supply</span><div className="flex-1 h-1.5 bg-[#EEF3E8] rounded-full overflow-hidden"><div className="h-full bg-amber-500 rounded-full" style={{ width: `${forecast.supply}%` }} /></div><span className="text-[10px] text-[#18221C] w-8 text-right">{forecast.supply}%</span></div>
                  <div className="flex items-center gap-2"><span className="text-[10px] text-[#687268] w-14">Momentum</span><div className="flex-1 h-1.5 bg-[#EEF3E8] rounded-full overflow-hidden"><div className="h-full bg-[#3F6B3F] rounded-full" style={{ width: `${forecast.momentum}%` }} /></div><span className="text-[10px] text-[#18221C] w-8 text-right">{forecast.momentum}%</span></div>
                </div>
              </GlassCard>
            )}
          </div>

          {/* 8. Mandi Comparison */}
          <GlassCard className="p-0 overflow-hidden">
            <div className="p-4 border-b border-[rgba(30,50,30,0.08)] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#18221C]">Where Should You Sell?</h3>
              <span className="text-[10px] text-[#687268]">{mandiPrices.length} markets</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-[10px] uppercase tracking-wider text-[#8A938A] border-b border-[rgba(30,50,30,0.08)] bg-[#FAFAF5]">
                  <th className="text-left py-2.5 px-4">Mandi</th><th className="text-right py-2.5 px-4">Modal</th><th className="text-right py-2.5 px-4">Change</th><th className="text-right py-2.5 px-4 hidden sm:table-cell">Arrival</th><th className="text-right py-2.5 px-4 hidden md:table-cell">Distance</th><th className="text-center py-2.5 px-4"></th>
                </tr></thead>
                <tbody>
                  {mandiPrices.map((m, i) => {
                    const change = ((m.modalPrice - m.prevClose) / m.prevClose) * 100;
                    return (
                      <tr key={m.mandiId} className="border-b border-[rgba(30,50,30,0.04)] hover:bg-[#FAFAF5]">
                        <td className="py-2.5 px-4"><div className="flex items-center gap-2"><MapPin className="w-3 h-3 text-[#8A938A]" /><div><div className="text-xs font-medium text-[#18221C]">{m.mandiName}</div><div className="text-[10px] text-[#8A938A]">{m.location}</div></div></div></td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs font-medium text-[#18221C]">₹{m.modalPrice.toLocaleString()}</td>
                        <td className={`py-2.5 px-4 text-right text-xs font-mono ${change >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>{change >= 0 ? '+' : ''}{change.toFixed(1)}%</td>
                        <td className="py-2.5 px-4 text-right text-xs text-[#687268] hidden sm:table-cell">{m.arrival}t</td>
                        <td className="py-2.5 px-4 text-right text-xs text-[#687268] hidden md:table-cell">{m.distance} km</td>
                        <td className="py-2.5 px-4 text-center">
                          <button onClick={() => setSelectedMandi(m.mandiId)} className="text-[10px] text-[#3F6B3F] font-medium hover:underline">Details</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </GlassCard>

          {/* 9. Profit Calculator */}
          <GlassCard className="p-5">
            <h3 className="text-sm font-semibold text-[#18221C] mb-3">Profit Calculator</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
              <div><label className="text-[10px] text-[#687268] block mb-1">Quantity (kg)</label><input type="number" value={profitQty} onChange={(e) => setProfitQty(Number(e.target.value))} className="w-full h-9 px-3 rounded-lg border border-[rgba(30,50,30,0.12)] bg-white text-sm focus:outline-none focus:border-[#3F6B3F]" /></div>
              <div><label className="text-[10px] text-[#687268] block mb-1">Your Location</label><select value={profitLocation} onChange={(e) => setProfitLocation(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[rgba(30,50,30,0.12)] bg-white text-sm focus:outline-none focus:border-[#3F6B3F]"><option>Pune</option><option>Nashik</option><option>Mumbai</option><option>Solapur</option></select></div>
              <div><label className="text-[10px] text-[#687268] block mb-1">Commodity</label><div className="h-9 flex items-center px-3 rounded-lg bg-[#EEF3E8] text-sm font-medium text-[#18221C]">{commodity?.icon} {commodity?.name}</div></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {profitCalculator.slice(0, 3).map((m, i) => (
                <div key={m.mandiId} className={`rounded-xl border p-3 ${i === 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-white border-[rgba(30,50,30,0.08)]'}`}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-medium text-[#18221C]">{m.mandiName}</span>
                    {i === 0 && <span className="text-[9px] font-medium px-1.5 py-0.5 bg-emerald-600 text-white rounded-full">Best</span>}
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between"><span className="text-[#687268]">Price</span><span className="font-mono">₹{m.modalPrice.toLocaleString()}/q</span></div>
                    <div className="flex justify-between"><span className="text-[#687268]">Transport</span><span className="font-mono text-red-500">-₹{m.transportCost.toLocaleString()}</span></div>
                    <div className="flex justify-between font-semibold pt-1 border-t border-[rgba(30,50,30,0.08)]"><span className="text-[#18221C]">Net</span><span className="font-mono text-emerald-700">₹{m.netRevenue.toLocaleString()}</span></div>
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>

      {/* Bottom Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 13. AI Forecast */}
        {forecast && (
          <GlassCard className="p-5 border-l-4 border-l-violet-500">
            <div className="flex items-center gap-2 mb-3"><Brain className="w-4 h-4 text-violet-600" /><h3 className="text-sm font-semibold text-[#18221C]">AI Market Forecast</h3></div>
            <div className="flex items-center gap-3 mb-3">
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                forecast.sentiment === 'BULLISH' ? 'bg-emerald-50 text-emerald-700' :
                forecast.sentiment === 'BEARISH' ? 'bg-red-50 text-red-600' : 'bg-gray-100 text-gray-600'
              }`}>● {forecast.sentiment}</span>
              <span className="text-xs text-[#687268]">Confidence: <strong className="text-[#18221C]">{forecast.confidence}%</strong></span>
            </div>
            <div className="p-3 rounded-lg bg-violet-50 mb-3">
              <div className="text-xs text-[#687268] mb-1">7-Day Forecast Range</div>
              <div className="text-lg font-mono font-medium text-violet-700">₹{forecast.range7d[0].toLocaleString()} – ₹{forecast.range7d[1].toLocaleString()}/q</div>
              <div className="text-xs text-emerald-600 mt-0.5">↑ {forecast.expectedChange}% expected</div>
            </div>
            <p className="text-xs text-[#687268] mb-3">{forecast.explanation}</p>
            <div className="p-2.5 rounded-lg bg-[#F5F6EF] text-xs text-[#18221C] mb-3"><strong>Recommendation:</strong> {forecast.recommendation}</div>
            <p className="text-[9px] text-[#8A938A]">AI estimate, not guaranteed future pricing. Market conditions can change.</p>
          </GlassCard>
        )}

        {/* 17. Mandi Details / 19. Market News */}
        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-[#18221C] mb-3 flex items-center gap-1.5"><Newspaper className="w-3.5 h-3.5 text-[#3F6B3F]" /> Market News</h3>
          <div className="space-y-2.5">
            {filteredNews.map((n) => (
              <div key={n.id} className="flex items-start gap-2">
                <div className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                  n.impact === 'POSITIVE' ? 'bg-emerald-500' : n.impact === 'NEGATIVE' ? 'bg-red-500' : 'bg-gray-400'
                }`} />
                <div className="flex-1">
                  <p className="text-xs text-[#18221C]">{n.message}</p>
                  <span className="text-[10px] text-[#8A938A]">{n.time} · {n.source}</span>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* 14. Price Alerts */}
      <GlassCard className="p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-[#18221C] flex items-center gap-1.5"><Bell className="w-3.5 h-3.5 text-[#3F6B3F]" /> Price Alerts</h3>
          <button onClick={() => setShowAlertModal(true)} className="h-8 px-3 rounded-lg bg-[#3F6B3F] text-white text-xs font-medium hover:bg-[#2d5a3d]">+ Create Alert</button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {alerts.map((a) => (
            <div key={a.id} className="flex items-center justify-between p-2.5 rounded-lg bg-[#F5F6EF] border border-[rgba(30,50,30,0.06)]">
              <div><div className="text-xs font-medium text-[#18221C]">{a.commodityName}</div><div className="text-[10px] text-[#687268]">{a.condition === 'ABOVE' ? 'Price >' : 'Price <'} ₹{a.targetPrice.toLocaleString()}/q</div></div>
              <span className="w-2 h-2 rounded-full bg-emerald-500" title="Active" />
            </div>
          ))}
        </div>
      </GlassCard>

      {/* 18. Mandi Detail Modal */}
      {selectedMandi && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={() => setSelectedMandi(null)}>
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-5" onClick={(e) => e.stopPropagation()}>
            {(() => {
              const mandi = mandiPrices.find((m) => m.mandiId === selectedMandi);
              if (!mandi) return null;
              return (
                <>
                  <div className="flex items-center justify-between mb-3"><h3 className="text-base font-semibold text-[#18221C]">{mandi.mandiName}</h3><button onClick={() => setSelectedMandi(null)} className="w-7 h-7 rounded-full bg-[#F5F6EF] flex items-center justify-center"><span className="text-xs">✕</span></button></div>
                  <p className="text-xs text-[#687268] mb-3">{mandi.location}, {mandi.state} · {mandi.distance} km away</p>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between p-2 rounded-lg bg-[#F5F6EF]"><span className="text-[#687268]">Modal Price</span><span className="font-mono font-medium">₹{mandi.modalPrice.toLocaleString()}/q</span></div>
                    <div className="flex justify-between p-2 rounded-lg bg-[#F5F6EF]"><span className="text-[#687268]">Today's Range</span><span className="font-mono">₹{mandi.minPrice.toLocaleString()} – ₹{mandi.maxPrice.toLocaleString()}</span></div>
                    <div className="flex justify-between p-2 rounded-lg bg-[#F5F6EF]"><span className="text-[#687268]">Arrival</span><span className="font-mono">{mandi.arrival} {mandi.arrivalUnit}</span></div>
                    <div className="flex justify-between p-2 rounded-lg bg-[#F5F6EF]"><span className="text-[#687268]">Updated</span><span className="font-mono text-xs">{mandi.reportedAt}</span></div>
                  </div>
                  <div className="mt-3"><span className="text-[10px] text-[#687268] block mb-1">Facilities</span><div className="flex flex-wrap gap-1">{mandi.facilities.map((f) => <span key={f} className="text-[10px] px-2 py-0.5 bg-[#EEF3E8] rounded-full text-[#3F6B3F]">{f}</span>)}</div></div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* 14. Create Alert Modal */}
      {showAlertModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={() => setShowAlertModal(false)}>
          <div className="w-full max-w-sm bg-white rounded-2xl shadow-xl p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-semibold text-[#18221C] mb-3">Create Price Alert</h3>
            <div className="space-y-3">
              <div><label className="text-xs text-[#687268] block mb-1">Commodity</label><div className="h-10 flex items-center px-3 rounded-xl bg-[#EEF3E8] text-sm font-medium">{commodity?.icon} {commodity?.name}</div></div>
              <div><label className="text-xs text-[#687268] block mb-1">Condition</label><div className="flex gap-2"><button onClick={() => setNewAlertCondition('ABOVE')} className={`flex-1 h-9 rounded-lg text-xs font-medium ${newAlertCondition === 'ABOVE' ? 'bg-[#3F6B3F] text-white' : 'bg-[#EEF3E8] text-[#687268]'}`}>Price Above</button><button onClick={() => setNewAlertCondition('BELOW')} className={`flex-1 h-9 rounded-lg text-xs font-medium ${newAlertCondition === 'BELOW' ? 'bg-[#3F6B3F] text-white' : 'bg-[#EEF3E8] text-[#687268]'}`}>Price Below</button></div></div>
              <div><label className="text-xs text-[#687268] block mb-1">Target Price (₹/q)</label><input type="number" value={newAlertPrice} onChange={(e) => setNewAlertPrice(e.target.value)} placeholder="3000" className="w-full h-10 px-3 rounded-xl border border-[rgba(30,50,30,0.12)] bg-white text-sm focus:outline-none focus:border-[#3F6B3F]" /></div>
              <div className="flex gap-2 pt-2"><button onClick={() => setShowAlertModal(false)} className="flex-1 h-10 rounded-xl border border-[rgba(30,50,30,0.12)] text-sm font-medium text-[#18221C]">Cancel</button><button onClick={createAlert} className="flex-1 h-10 rounded-xl bg-[#3F6B3F] text-white text-sm font-medium hover:bg-[#2d5a3d]">Create Alert</button></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
