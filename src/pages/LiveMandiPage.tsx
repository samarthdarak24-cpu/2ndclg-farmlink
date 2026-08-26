import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus, Search, RefreshCw, BarChart3, Bell } from 'lucide-react';
import { httpMandi } from '../system/http';
import { DashboardLayout } from '../components/dashboard/DashboardLayout';
import { Loading } from '../components/ui/Loading';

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

export const LiveMandiPage: React.FC = () => {
  const [prices, setPrices] = useState<MandiPrice[]>([]);
  const [commodities, setCommodities] = useState<string[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ commodity: '', state: '', market: '' });
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');

  const loadData = async () => {
    setLoading(true);
    try {
      const [pricesRes, commoditiesRes, statesRes] = await Promise.all([
        httpMandi.getPrices(filter),
        httpMandi.getCommodities(),
        httpMandi.getStates(),
      ]);
      if (pricesRes.success) {
        setPrices(pricesRes.data?.prices || []);
        setStats(pricesRes.data?.stats || null);
      }
      if (commoditiesRes.success) {
        // Normalize: backend may return string[] OR {name, varieties}[] — extract name
        const raw: any[] = commoditiesRes.data || [];
        const normalized = raw.map((c: any) =>
          typeof c === 'string' ? c : (c?.name ?? String(c))
        );
        setCommodities(normalized);
      } else {
        // Fallback commodity list when backend unavailable
        setCommodities(['Tomato', 'Onion', 'Wheat', 'Pomegranate', 'Potato', 'Soybean', 'Cotton']);
      }
      if (statesRes.success) {
        const raw = statesRes.data;
        const stateList: string[] = Array.isArray(raw)
          ? raw.map((s: any) => typeof s === 'string' ? s : s?.name ?? String(s))
          : raw?.states || ['Maharashtra', 'Karnataka', 'Gujarat', 'Madhya Pradesh'];
        setStates(stateList);
      } else {
        setStates(['Maharashtra', 'Karnataka', 'Gujarat', 'Madhya Pradesh']);
      }
    } catch {
      setCommodities(['Tomato', 'Onion', 'Wheat', 'Pomegranate', 'Potato', 'Soybean', 'Cotton']);
      setStates(['Maharashtra', 'Karnataka', 'Gujarat', 'Madhya Pradesh']);
    } finally {
      setLoading(false);
    }
  };

  // Use primitive filter values as deps to avoid infinite loop from object reference change
  useEffect(() => { loadData(); }, [filter.commodity, filter.state, filter.market]);

  const filtered = prices.filter(p => {
    if (activeFilter === 'trending' && (p.change || 0) <= 0) return false;
    if (activeFilter === 'high_demand' && p.demand !== 'high') return false;
    if (search && !`${p.commodity} ${p.market} ${p.state}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const demandColor = (d?: string) => d === 'high' ? 'bg-emerald-500' : d === 'medium' ? 'bg-amber-500' : 'bg-red-500';
  const demandTextColor = (d?: string) => d === 'high' ? 'text-emerald-600' : d === 'medium' ? 'text-amber-600' : 'text-red-600';
  const trendColor = (c?: number) => c && c > 0 ? 'text-emerald-600' : c && c < 0 ? 'text-red-600' : 'text-foreground-secondary';

  if (loading) return <Loading />;

  return (
    <DashboardLayout role="farmer">
      <div className="flex items-end justify-between mb-6">
        <div><h1 className="font-display font-bold text-2xl text-foreground">Live Mandi Prices</h1><p className="text-foreground-secondary text-sm">Real-time agricultural market prices across India</p></div>
      </div>
      <div className="mb-6 flex items-center justify-between flex-wrap gap-4">
        <div className="flex gap-2">
          {[
            { id: 'all', label: 'All' },
            { id: 'trending', label: 'Trending Up' },
            { id: 'high_demand', label: 'High Demand' },
          ].map(f => (
            <button key={f.id} onClick={() => setActiveFilter(f.id)}
              className={`px-4 py-2 rounded-xl font-semibold text-sm transition-all ${
                activeFilter === f.id ? 'bg-brand-deep text-white' : 'bg-white border border-border text-foreground-secondary hover:bg-brand-sage/10'
              }`}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground-secondary" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search crop, market, state..."
              className="h-10 pl-9 pr-4 rounded-xl bg-white border border-border text-foreground text-sm focus:outline-none focus:border-brand-fresh w-64" />
          </div>
          <select value={filter.commodity} onChange={e => setFilter(f => ({ ...f, commodity: e.target.value }))}
            className="h-10 px-3 rounded-xl bg-white border border-border text-foreground text-sm focus:outline-none focus:border-brand-fresh">
            <option value="">All Crops</option>
            {commodities.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={filter.state} onChange={e => setFilter(f => ({ ...f, state: e.target.value }))}
            className="h-10 px-3 rounded-xl bg-white border border-border text-foreground text-sm focus:outline-none focus:border-brand-fresh">
            <option value="">All States</option>
            {states.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <button onClick={loadData} className="flex items-center gap-2 h-10 px-4 rounded-xl bg-white border border-border text-foreground-secondary text-sm font-semibold hover:bg-brand-sage/10 transition-all">
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'Trending Up', value: stats.trendingUp, icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-50' },
            { label: 'Trending Down', value: stats.trendingDown, icon: TrendingDown, color: 'text-red-600', bg: 'bg-red-50' },
            { label: 'High Demand', value: stats.highDemand, icon: Bell, color: 'text-amber-600', bg: 'bg-amber-50' },
            { label: 'Avg Price', value: `₹${stats.avgPrice?.toLocaleString()}`, icon: BarChart3, color: 'text-brand-deep', bg: 'bg-brand-sage/10' },
          ].map((s, i) => (
            <div key={i} className={`${s.bg} rounded-2xl p-5 border border-transparent`}>
              <div className="flex items-center gap-3">
                <s.icon size={20} className={s.color} />
                <div>
                  <p className="text-2xl font-black text-foreground">{s.value}</p>
                  <p className="text-xs font-medium text-foreground-secondary">{s.label}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-border overflow-hidden">
        <div className="grid grid-cols-12 gap-4 px-6 py-3 bg-surface border-b border-border">
          <span className="col-span-2 text-xs font-bold text-foreground-secondary uppercase">Commodity</span>
          <span className="col-span-2 text-xs font-bold text-foreground-secondary uppercase">Market</span>
          <span className="col-span-2 text-xs font-bold text-foreground-secondary uppercase">State</span>
          <span className="col-span-2 text-xs font-bold text-foreground-secondary uppercase text-right">Min — Max</span>
          <span className="col-span-2 text-xs font-bold text-foreground-secondary uppercase text-right">Modal Price</span>
          <span className="col-span-1 text-xs font-bold text-foreground-secondary uppercase text-center">Change</span>
          <span className="col-span-1 text-xs font-bold text-foreground-secondary uppercase text-center">Demand</span>
        </div>
        {filtered.length === 0 ? (
          <div className="text-center py-16">
            <BarChart3 size={40} className="mx-auto mb-3 text-foreground-secondary opacity-30" />
            <p className="text-foreground-secondary font-medium">No prices match your filters</p>
          </div>
        ) : filtered.map((p, i) => (
          <motion.div key={`${p.commodity}-${p.market}-${i}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="grid grid-cols-12 gap-4 px-6 py-4 border-b border-border/50 hover:bg-surface/50 transition-colors items-center">
            <div className="col-span-2">
              <p className="font-bold text-foreground">{p.commodity}</p>
              <p className="text-xs text-foreground-secondary">{p.variety}</p>
            </div>
            <div className="col-span-2">
              <p className="font-semibold text-foreground text-sm">{p.market}</p>
              <p className="text-xs text-foreground-secondary">{p.district}</p>
            </div>
            <div className="col-span-2">
              <p className="text-sm text-foreground-secondary font-medium">{p.state}</p>
            </div>
            <div className="col-span-2 text-right">
              <span className="font-bold text-foreground">₹{p.minPrice.toLocaleString()} — ₹{p.maxPrice.toLocaleString()}</span>
              <p className="text-xs text-foreground-secondary">per Qtl</p>
            </div>
            <div className="col-span-2 text-right">
              <p className="text-lg font-black text-foreground">₹{p.modalPrice.toLocaleString()}</p>
            </div>
            <div className={`col-span-1 text-center flex items-center justify-center gap-1 ${trendColor(p.change)}`}>
              {(p.change ?? 0) > 0 ? <TrendingUp size={14} /> : (p.change ?? 0) < 0 ? <TrendingDown size={14} /> : <Minus size={14} />}
              <span className="text-sm font-bold">{p.change ? `${p.change > 0 ? '+' : ''}${p.change}%` : '—'}</span>
            </div>
            <div className="col-span-1 text-center">
              <span className={`text-xs font-bold px-2 py-1 rounded-lg text-white ${demandColor(p.demand)}`}>
                {p.demand?.toUpperCase() || '—'}
              </span>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="mt-4 text-center">
        <p className="text-xs text-foreground-secondary font-medium">{filtered.length} markets shown • Prices in ₹/Quintal • Data sourced from state APMC mandis</p>
      </div>
    </DashboardLayout>
  );
};
