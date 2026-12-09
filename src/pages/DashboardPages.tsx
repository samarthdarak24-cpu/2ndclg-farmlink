import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sprout, ShoppingBag, TrendingUp, Users, Package, BarChart3, DollarSign,
  Plus, Trash2, Check, X, Truck, QrCode, Sparkles, Search, MapPin, ArrowUpRight,
  Bell, CreditCard, Filter, MessageSquare, BrainCircuit, Award, Activity, Send,
  Star, ArrowRight, Landmark, Settings, Eye, EyeOff, Edit3, Save, ThumbsUp,
  Layers, Boxes, ChevronRight, Loader2, AlertCircle, RefreshCw, BellOff, TrendingDown, Phone,
  Store, Warehouse, BadgeCheck, SlidersHorizontal, FileText, CheckCircle,
  Camera, Download, ShieldCheck, Pause, Play,
} from 'lucide-react';
import { DashboardLayout } from '../components/dashboard/DashboardLayout';
import { cropImage, imagesFor } from '../system/cropImages';
import { Panel, Recommendation } from '../components/dashboard/parts';
import { useSystem } from '../system/SystemContext';
import { db, emit, nextId } from '../system/store';
import { useDataService } from '../system/data-service';
import { decorateOrder, fpoOrderScope, resolveCropName, resolveSellerLocation, resolveSellerName } from '../system/relations';
import { getActorIds } from '../system/session';
import {
  httpFarmer, httpMarketplace, httpOrders, httpPayments,
  httpAI, httpTrace, httpSchemes, httpAdmin, httpBuyer, httpFpo, httpMandi, httpCrops, httpEscrow, httpLogistics, httpQuality,
} from '../system/http';
import { downloadDocument } from '../system/api-client';
import { syncNow } from '../system/backend-sync';
import { CropQualityPage } from './CropQualityPage';
import { SettingsPage } from './SettingsPage';
import { BlockchainVerifyPage } from './BlockchainVerifyPage';
import { PaymentsPage } from '../components/dashboard/PaymentsPage';
import { ProducePage } from '../components/dashboard/ProducePage';
import { LiveMandiPage } from '../components/dashboard/LiveMandiPage';
import FpoDashboard from '../components/dashboard/FpoDashboard';
import FpoMarketplace from '../components/dashboard/FpoMarketplace';
import FpoInventory from '../components/dashboard/FpoInventory';
import FpoPayments from '../components/dashboard/FpoPayments';
import FpoQuality from '../components/dashboard/FpoQuality';
import FpoFarmers from '../components/dashboard/FpoFarmers';
import { listingKgFactor } from '../components/dashboard/fpoLive';
import FpoAiInsights from '../components/dashboard/FpoAiInsights';
import BuyerDashboard from '../components/dashboard/BuyerDashboard';
import BuyerRequirements from '../components/dashboard/BuyerRequirements';
import BuyerOrders from '../components/dashboard/BuyerOrders';
import BuyerPayments from '../components/dashboard/BuyerPayments';
import BuyerQuality from '../components/dashboard/BuyerQuality';
import BuyerSuppliers from '../components/dashboard/BuyerSuppliers';
import BuyerTraceability from '../components/dashboard/BuyerTraceability';
import BuyerAiInsights from '../components/dashboard/BuyerAiInsights';
import FarmerLogisticsPage from './FarmerLogisticsPage';
import FarmerAIIntelligencePage from './FarmerAIIntelligencePage';
import { CheckAllBar, CheckAllCheckbox, CheckAllStatus, Checkbox } from '../components/selection/CheckboxUI';
import { useSelection } from '../components/selection/useSelection';
import { DataTable, type DataTableColumn } from '../components/dashboard/DataTable';

const crops = ['Tomato', 'Onion', 'Wheat', 'Pomegranate', 'Potato', 'Soybean', 'Cotton'];
const states = ['Maharashtra', 'Karnataka', 'Madhya Pradesh', 'Gujarat', 'Rajasthan', 'Punjab'];

// ====================== SHARED UI PIECES ======================
const Section: React.FC<{ title: string; subtitle?: string; right?: React.ReactNode; children: React.ReactNode }> = ({ title, subtitle, right, children }) => (
  <div className="mt-7">
    <div className="flex items-end justify-between mb-3">
      <div><h2 className="font-display font-bold text-lg text-foreground">{title}</h2>{subtitle && <p className="text-xs text-foreground-secondary">{subtitle}</p>}</div>
      {right}
    </div>
    {children}
  </div>
);

const Empty: React.FC<{ text: string }> = ({ text }) => (
  <div className="text-center text-sm text-foreground-secondary py-8 rounded-2xl border border-dashed border-border bg-background-secondary/40">{text}</div>
);

const Loading: React.FC<{ text?: string }> = ({ text }) => (
  <div className="flex items-center justify-center py-12 gap-3 text-foreground-secondary">
    <Loader2 className="w-5 h-5 animate-spin" />
    <span className="text-sm">{text || 'Loading...'}</span>
  </div>
);

const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="flex flex-col items-center justify-center py-12 gap-3 text-red-500">
    <AlertCircle className="w-6 h-6" />
    <span className="text-sm">{message}</span>
    {onRetry && (
      <button onClick={onRetry} className="flex items-center gap-1 text-sm text-brand-deep hover:underline">
        <RefreshCw className="w-4 h-4" /> Retry
      </button>
    )}
  </div>
);

const Field: React.FC<{ label: string; children: React.ReactNode; hint?: string }> = ({ label, children, hint }) => (
  <label className="block"><span className="text-xs font-semibold text-foreground-secondary">{label}</span><div className="mt-1.5">{children}</div>{hint && <span className="text-[11px] text-foreground-muted block mt-1">{hint}</span>}</label>
);

const Button: React.FC<{
  children: React.ReactNode; onClick?: () => void; disabled?: boolean;
  variant?: 'primary' | 'lime' | 'ghost' | 'danger' | 'soft';
  className?: string; type?: 'button' | 'submit'; loading?: boolean;
  'data-testid'?: string;
}> = ({ children, onClick, disabled, variant = 'primary', className = '', type = 'button', loading, ...rest }) => {
  const v = {
    primary: 'bg-brand-deep text-white hover:bg-[#1c2e24]',
    lime: 'bg-brand-fresh text-brand-dark hover:bg-[#8cba36]',
    ghost: 'bg-white border border-border text-foreground hover:bg-background-secondary',
    danger: 'bg-red-50 text-red-600 border border-red-200 hover:bg-red-100',
    soft: 'bg-brand-subtle text-brand-deep hover:bg-brand-fresh/20',
  }[variant];
  return (
    <button type={type} onClick={onClick} disabled={disabled || loading} data-testid={rest['data-testid']}
      className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all disabled:opacity-50 ${v} ${className}`}>
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
};

const Modal: React.FC<{ open: boolean; onClose: () => void; title: string; children: React.ReactNode; maxW?: string }> = ({ open, onClose, title, children, maxW = 'max-w-lg' }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className={`bg-white rounded-3xl p-6 w-full ${maxW} max-h-[88vh] overflow-y-auto`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4"><h3 className="font-display font-bold text-lg text-foreground">{title}</h3><button onClick={onClose} className="text-foreground-muted"><X className="w-5 h-5" /></button></div>
        {children}
      </div>
    </div>
  );
};

const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const colors: Record<string, string> = {
    PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
    ACCEPTED: 'bg-blue-50 text-blue-700 border-blue-200',
    CONFIRMED: 'bg-blue-50 text-blue-700 border-blue-200',
    PROCESSING: 'bg-purple-50 text-purple-700 border-purple-200',
    PACKED: 'bg-purple-50 text-purple-700 border-purple-200',
    READY_FOR_PICKUP: 'bg-purple-50 text-purple-700 border-blue-200',
    SHIPPED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    DELIVERED: 'bg-green-50 text-green-700 border-green-200',
    COMPLETED: 'bg-green-50 text-green-700 border-green-200',
    CANCELLED: 'bg-red-50 text-red-600 border-red-200',
    REJECTED: 'bg-red-50 text-red-600 border-red-200',
    ACTIVE: 'bg-green-50 text-green-700 border-green-200',
    DRAFT: 'bg-gray-50 text-gray-600 border-gray-200',
    SOLD_OUT: 'bg-red-50 text-red-600 border-red-200',
    RESERVED: 'bg-amber-50 text-amber-700 border-amber-200',
    PENDING_VERIFICATION: 'bg-amber-50 text-amber-700 border-amber-200',
    VERIFIED: 'bg-green-50 text-green-700 border-green-200',
    PAID: 'bg-green-50 text-green-700 border-green-200',
    FAILED: 'bg-red-50 text-red-600 border-red-200',
    REFUNDED: 'bg-blue-50 text-blue-700 border-blue-200',
    PENDING_PAYMENT: 'bg-amber-50 text-amber-700 border-amber-200',
  };
  const cls = colors[status] || 'bg-gray-50 text-gray-600 border-gray-200';
  return <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${cls}`}>{status}</span>;
};
// ====================== FARMER MARKETPLACE PAGE ======================
const FarmerMarketplacePage: React.FC = () => {
  const navigate = useNavigate();
  const { version } = useSystem();
  const [search, setSearch] = useState('');
  const [cropFilter, setCropFilter] = useState('All');
  const [qtyFilter, setQtyFilter] = useState('All');
  const [locFilter, setLocFilter] = useState('All');
  const [qualityFilter, setQualityFilter] = useState('All');
  const [priceMin, setPriceMin] = useState(20);
  const [priceMax, setPriceMax] = useState(80);
  const [selectedReq, setSelectedReq] = useState<any>(null);
  const [offerQty, setOfferQty] = useState(500);
  const [offerPrice, setOfferPrice] = useState(2750);
  const [offerMsg, setOfferMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');

  // My listings from the store, scoped to the current farmer.
  const myListings = useMemo(() => {
    const actor = getActorIds('FARMER');
    if (!actor.farmerId) return [];
    return db.produce.filter((p) => p.farmerId === actor.farmerId && p.status === 'ACTIVE');
  }, [version]);

  // Derive buyers from the store — real buyer users with their order history.
  const buyers = useMemo(() => {
    const buyerUsers = db.users.filter((u) => u.role === 'BUYER');
    return buyerUsers.map((u) => {
      const buyerOrders = db.orders.filter((o) => o.buyerId === u.id);
      const crops = [...new Set(
        buyerOrders.flatMap((o) =>
          o.items.map((it) => {
            const produce = db.produce.find((p) => p.id === it.produceId);
            return produce?.cropName ?? 'Produce';
          })
        )
      )];
      const totalSpent = buyerOrders.reduce((s, o) => s + o.totalAmount, 0);
      const location = db.fpos.find((f) => f.userId === u.id)?.location ||
        buyerOrders[0]?.deliveryLocation?.split(',').pop()?.trim() ||
        'Maharashtra';
      return {
        id: u.id,
        buyerName: u.name,
        location,
        type: 'store' as const,
        verified: u.status === 'ACTIVE',
        crops: crops.length > 0 ? crops : ['Tomato', 'Onion'],
        qtyLabel: `${(buyerOrders.length * 0.5 + 1).toFixed(1)} tonnes`,
        pricePerQtl: 2750,
        priceLabel: '₹2,750/quintal',
        // Match % is derived from this buyer's real order history with the
        // farmer (repeat buyers rank higher) rather than a random number.
        match: Math.min(99, 72 + buyerOrders.length * 4),
        totalSpent,
      };
    }).filter((b) => {
      const q = search.trim().toLowerCase();
      const matchesQ = !q || b.buyerName.toLowerCase().includes(q) || b.location.toLowerCase().includes(q) ||
        b.crops.some((c) => c.toLowerCase().includes(q));
      const matchesCrop = cropFilter === 'All' || b.crops.includes(cropFilter);
      const matchesLoc = locFilter === 'All' || b.location === locFilter;
      return matchesQ && matchesCrop && matchesLoc;
    });
  }, [search, cropFilter, locFilter, version]);

  // Opportunities are the live buyer requirements (RFQs) in the store, priced
  // against the latest mandi rate for the same crop so the demand signal is real.
  const opportunities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.requirements
      .filter((r) => r.status === 'Open')
      .map((r) => {
        const mandi = [...db.marketPrices]
          .filter((m) => m.crop.toLowerCase() === r.crop.toLowerCase())
          .sort((a, b) => b.date.localeCompare(a.date))[0];
        const ceiling = r.maxPrice;
        const floor = mandi ? Math.round(mandi.price * 0.95) : Math.round(ceiling * 0.9);
        const myCrop = myListings.find((p) => p.cropName.toLowerCase() === r.crop.toLowerCase());
        return {
          id: r.id,
          crop: r.crop,
          demand: mandi ? (mandi.price >= floor ? 'HIGH' : 'MEDIUM') : 'MEDIUM',
          demandColor: mandi && mandi.price >= floor ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700',
          price: `₹${floor.toLocaleString()} – ₹${ceiling.toLocaleString()}`,
          qty: `${r.quantity} ${r.unit}`,
          location: r.deliveryLocation,
          distance: r.buyerLocation,
          match: myCrop ? 96 : 82,
          grade: r.quality,
          buyerName: r.buyerName,
          deliveryDate: r.deliveryDate,
        };
      })
      .filter((o) => {
        const matchesQ = !q || o.crop.toLowerCase().includes(q) || o.location.toLowerCase().includes(q) || o.buyerName.toLowerCase().includes(q);
        const matchesCrop = cropFilter === 'All' || o.crop === cropFilter;
        const matchesLoc = locFilter === 'All' || o.location === locFilter;
        const matchesGrade = qualityFilter === 'All' || o.grade === qualityFilter;
        return matchesQ && matchesCrop && matchesLoc && matchesGrade;
      });
  }, [search, cropFilter, locFilter, qualityFilter, myListings, version]);

  // Headline crop for the insight card: prefer a crop this farmer is actually
  // growing, otherwise the most heavily traded crop in the price feed.
  const insight = useMemo(() => {
    const targetCrop = myListings[0]?.cropName
      ?? [...db.requirements].filter((r) => r.status === 'Open')[0]?.crop
      ?? 'Tomato';
    const rows = db.marketPrices
      .filter((m) => m.crop.toLowerCase() === targetCrop.toLowerCase())
      .sort((a, b) => a.date.localeCompare(b.date));
    if (rows.length === 0) return { crop: targetCrop, avg: 0, change: 0 };
    const latestDate = rows[rows.length - 1].date;
    const latest = rows.filter((m) => m.date === latestDate);
    const prevDate = [...new Set(rows.map((m) => m.date))].slice(-2)[0];
    const prev = rows.filter((m) => m.date === prevDate);
    const avgOf = (list: typeof rows) => Math.round(list.reduce((s, m) => s + m.price, 0) / Math.max(1, list.length));
    const avg = avgOf(latest);
    const prevAvg = prevDate === latestDate ? avg : avgOf(prev);
    return {
      crop: targetCrop,
      avg,
      change: prevAvg ? Math.round(((avg - prevAvg) / prevAvg) * 1000) / 10 : 0,
    };
  }, [myListings, version]);

  const stats = useMemo(() => {
    const actor = getActorIds('FARMER');
    const myOrders = actor.farmerId
      ? db.orders.filter((o) => o.sellerType === 'FARMER' && o.sellerId === actor.farmerId)
      : [];
    const sales = myOrders
      .filter((o) => !['CANCELLED', 'PENDING'].includes(o.status))
      .reduce((s, o) => s + o.totalAmount, 0);
    const interestedBuyers = new Set(
      db.requirements.filter((r) => r.status === 'Open').map((r) => r.buyerId)
    ).size;
    return [
      { label: 'Active Listings', value: String(myListings.length), icon: Package },
      { label: 'Open Buyer RFQs', value: String(interestedBuyers), icon: Users },
      { label: 'My Orders', value: String(myOrders.length), icon: TrendingUp },
      { label: 'Sales Value', value: `₹${(sales / 100000).toFixed(2)}L`, icon: DollarSign },
    ];
  }, [myListings, version]);

  const openOffer = (b: any, fallback: any) => {
    const req = b || fallback;
    setSelectedReq(req);
    setOfferQty(500);
    setOfferPrice(req.pricePerQtl);
    setOfferMsg('');
    setSuccess('');
  };

  const submitOffer = async () => {
    if (!selectedReq) return;
    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 700));
    setSubmitting(false);
    setSuccess(`Offer submitted to ${selectedReq.buyerName}! They'll be notified shortly.`);
    setTimeout(() => { setSelectedReq(null); setSuccess(''); }, 2400);
  };

  const togglePause = (id: string) => {
    const listing = db.produce.find((p) => p.id === id);
    if (listing) listing.status = listing.status === 'ACTIVE' ? 'EXPIRED' : 'ACTIVE';
  };
  const deleteListing = (id: string) => {
    const idx = db.produce.findIndex((p) => p.id === id);
    if (idx >= 0) db.produce.splice(idx, 1);
  };

  const buyerIcon = (type: string, cls: string) => {
    if (type === 'warehouse') return <Warehouse className={cls} />;
    if (type === 'store') return <Store className={cls} />;
    return <ShoppingBag className={cls} />;
  };

  return (
    <DashboardLayout role="farmer">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-foreground">Marketplace</h1>
          <p className="text-foreground-secondary text-sm mt-1">Connect with verified buyers and sell your produce at the best prices.</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="primary" onClick={() => navigate('/farmer/produce')}><Search className="w-4 h-4" /> Find Buyers</Button>
          <Button variant="ghost" onClick={() => navigate('/farmer/produce')}><Plus className="w-4 h-4" /> Post Produce</Button>
          <Button variant="ghost" onClick={() => navigate('/farmer/produce')}><Package className="w-4 h-4" /> My Listings</Button>
        </div>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="rounded-2xl border border-border bg-white p-4 shadow-card">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-foreground-secondary mb-1">{s.label}</div>
                  <div className="font-display font-bold text-xl text-foreground">{s.value}</div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-brand-subtle text-brand-deep grid place-items-center">
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5 mt-6">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground-muted" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search crops, buyers, location..." className="w-full h-10 pl-10 pr-4 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh" />
        </div>
        <select value={cropFilter} onChange={(e) => setCropFilter(e.target.value)} className="h-10 px-3 rounded-xl border border-border bg-white text-sm">
          {['All', ...crops].map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={qtyFilter} onChange={(e) => setQtyFilter(e.target.value)} className="h-10 px-3 rounded-xl border border-border bg-white text-sm">
          {['All', '1-2T', '2-3T', '3T+'].map((q) => <option key={q}>{q}</option>)}
        </select>
        <select value={locFilter} onChange={(e) => setLocFilter(e.target.value)} className="h-10 px-3 rounded-xl border border-border bg-white text-sm">
          {['All', 'Pune', 'Mumbai', 'Nashik', 'Solapur'].map((l) => <option key={l}>{l}</option>)}
        </select>
        <select value={qualityFilter} onChange={(e) => setQualityFilter(e.target.value)} className="h-10 px-3 rounded-xl border border-border bg-white text-sm">
          {['All', 'A', 'B', 'C'].map((q) => <option key={q}>{q === 'All' ? 'Any grade' : `Grade ${q}`}</option>)}
        </select>
        <div className="flex items-center gap-2 px-3 h-10 rounded-xl border border-border bg-white shrink-0">
          <SlidersHorizontal className="w-4 h-4 text-foreground-muted" />
          <span className="text-xs text-foreground-secondary whitespace-nowrap">₹{(priceMin * 45).toLocaleString()}–₹{(priceMax * 45).toLocaleString()}</span>
          <input type="range" min={10} max={100} value={priceMin} onChange={(e) => setPriceMin(+e.target.value)} className="w-20" />
          <input type="range" min={10} max={100} value={priceMax} onChange={(e) => setPriceMax(+e.target.value)} className="w-20" />
        </div>
      </div>

      {/* Recommended buyers */}
      <Section title="Recommended Buyers" subtitle="AI-matched procurement requirements near you">
        {buyers.length === 0 ? (
          <Empty text="No buyers match your filters. Try adjusting the search." />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {buyers.map((b) => (
              <div key={b.id} className="rounded-2xl border border-border bg-white p-4 shadow-card flex flex-col">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex gap-3">
                    <div className="w-10 h-10 rounded-xl bg-brand-subtle text-brand-deep flex items-center justify-center shrink-0">
                      {buyerIcon(b.type, 'w-5 h-5')}
                    </div>
                    <div>
                      <div className="font-semibold text-sm text-foreground flex items-center gap-1.5">
                        {b.buyerName}
                        {b.verified && <BadgeCheck className="w-4 h-4 text-brand-primary" />}
                      </div>
                      <div className="text-xs text-foreground-secondary flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {b.location}
                      </div>
                    </div>
                  </div>
                  <div className="bg-brand-subtle px-2.5 py-1 rounded-lg text-center border border-brand-fresh/30">
                    <div className="text-[10px] font-medium text-foreground-secondary">Match</div>
                    <div className="font-bold text-sm text-brand-deep">{b.match}%</div>
                  </div>
                </div>
                <div className="text-xs text-foreground-secondary space-y-1 mb-4 flex-1">
                  <div><span className="text-foreground font-medium">Required crops:</span> {b.crops.join(', ')}</div>
                  <div><span className="text-foreground font-medium">Total Requirement:</span> {b.qtyLabel}</div>
                  <div><span className="text-foreground font-medium">Expected Price:</span> {b.priceLabel}</div>
                </div>
                <Button onClick={() => openOffer(b, b)} variant="soft" className="w-full text-xs py-2">View Requirement</Button>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Bottom section */}
      <div className="grid lg:grid-cols-3 gap-4 mt-7">
        <div className="lg:col-span-2 min-w-0 rounded-2xl border border-border bg-white p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display font-bold text-lg text-foreground">Market Opportunities</h2>
              <p className="text-xs text-foreground-secondary">Verified requirements near you</p>
            </div>
            <span className="text-xs text-foreground-muted">{opportunities.length} opportunities</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left text-foreground">
              <thead className="text-[11px] uppercase text-foreground-secondary border-b border-border">
                <tr>
                  <th className="py-3 pr-2 font-semibold">Crop</th>
                  <th className="py-3 pr-2 font-semibold">Demand</th>
                  <th className="py-3 pr-2 font-semibold">Expected Price</th>
                  <th className="py-3 pr-2 font-semibold">Qty</th>
                  <th className="py-3 pr-2 font-semibold">Location</th>
                  <th className="py-3 pr-2 font-semibold">Distance</th>
                  <th className="py-3 pr-2 font-semibold">Match</th>
                  <th className="py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {opportunities.length === 0 ? (
                  <tr><td colSpan={8} className="py-6 text-center text-foreground-secondary">No open requirements match your filters right now.</td></tr>
                ) : opportunities.map((o) => (
                  <tr key={o.id} className="hover:bg-background-secondary/40 transition-colors">
                    <td className="py-3 pr-2 font-medium text-foreground">{o.crop}</td>
                    <td className="py-3 pr-2"><span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${o.demandColor}`}>{o.demand}</span></td>
                    <td className="py-3 pr-2 font-mono">{o.price}/q</td>
                    <td className="py-3 pr-2">{o.qty}</td>
                    <td className="py-3 pr-2">{o.location}</td>
                    <td className="py-3 pr-2">{o.distance}</td>
                    <td className="py-3 pr-2 font-semibold text-brand-deep">{o.match}%</td>
                    <td className="py-3 text-right">
                      <button onClick={() => openOffer(buyers.find((x) => x.buyerName === o.buyerName) ?? buyers.find((x) => x.crops.includes(o.crop)), buyers[0])} className="text-brand-deep font-semibold hover:underline">View Requirement</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="rounded-2xl border border-border bg-white p-4 shadow-card">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-bold text-sm text-foreground">My Active Listings</h2>
              <button onClick={() => navigate('/farmer/produce')} className="text-[11px] font-bold text-brand-deep hover:underline">View all</button>
            </div>
            {myListings.length === 0 ? (
              <Empty text="No active listings right now." />
            ) : (
              <div className="space-y-3">
                {myListings.map((l) => (
                  <div key={l.id} className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-border bg-brand-light">
                        {imagesFor(l)[0] && <img src={imagesFor(l)[0]} alt={l.cropName} className="w-full h-full object-cover" />}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-foreground">{l.cropName}</div>
                        <div className={`text-[10px] font-medium ${l.status === 'ACTIVE' ? 'text-green-600' : 'text-foreground-muted'}`}>{l.status}</div>
                      </div>
                    </div>
                    <div className="text-[11px] text-foreground-secondary flex gap-2">
                      <button onClick={() => togglePause(l.id)} className="hover:text-brand-deep transition-colors">Pause</button>/<button onClick={() => deleteListing(l.id)} className="hover:text-red-500 transition">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-white p-4 shadow-card relative overflow-hidden">
            <h2 className="font-display font-bold text-sm text-foreground mb-2">Market Insight</h2>
            <div className="text-xs text-foreground-secondary mb-1">{insight.crop} · Average Price</div>
            <div className="flex items-end gap-2">
              <span className="font-mono font-bold text-xl text-foreground">₹{insight.avg.toLocaleString()}/q</span>
              <span className={`text-xs font-medium flex items-center mb-0.5 ${insight.change >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                {insight.change >= 0 ? <TrendingUp className="w-3 h-3 mr-0.5" /> : <TrendingDown className="w-3 h-3 mr-0.5" />} {Math.abs(insight.change)}%
              </span>
            </div>
            <svg className="absolute bottom-3 right-4 w-24 h-10 text-brand-fresh opacity-70" preserveAspectRatio="none" viewBox="0 0 100 30">
              <path d="M0 25 L20 15 L40 20 L60 5 L80 10 L100 0" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
            </svg>
          </div>
        </div>
      </div>
      {/* Offer Modal */}
      <Modal open={!!selectedReq} onClose={() => setSelectedReq(null)} title="Submit Produce Offer" maxW="max-w-md">
        {selectedReq && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-brand-subtle border border-brand-fresh/30 flex items-center gap-2">
              <div className="w-9 h-9 rounded-lg bg-brand-deep text-white grid place-items-center shrink-0">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <div className="font-semibold text-foreground text-sm">{selectedReq.buyerName}</div>
                <div className="text-xs text-foreground-secondary">Needs: {selectedReq.crops.join(', ')} · {selectedReq.qtyLabel} · {selectedReq.priceLabel}</div>
              </div>
            </div>
            <Field label="Your Offer Quantity (KG)">
              <input type="number" value={offerQty} onChange={(e) => setOfferQty(+e.target.value)} min={100} step={50}
                className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
            </Field>
            <Field label="Your Price (₹/Qtl)">
              <input type="number" value={offerPrice} onChange={(e) => setOfferPrice(+e.target.value)} min={0}
                className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
            </Field>
            <Field label="Message to Buyer (optional)">
              <textarea value={offerMsg} onChange={(e) => setOfferMsg(e.target.value)} rows={3} placeholder="Describe your produce quality, farm location..."
                className="w-full p-3 rounded-xl border border-border bg-white text-sm" />
            </Field>
            <div className="flex justify-between font-semibold text-sm">
              <span>Total Value</span>
              <span className="font-mono text-brand-deep">₹{((offerQty / 100) * offerPrice).toLocaleString()}</span>
            </div>
            {success && <div className="text-green-600 text-sm font-semibold">{success}</div>}
            <Button onClick={submitOffer} loading={submitting} className="w-full" variant="lime">
              Submit Offer
            </Button>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
};

// ====================== FARMER MY FARM PAGE ======================
const FarmerFarmPage: React.FC = () => {
  const { version } = useSystem();
  const [edit, setEdit] = useState(false);
  const [addFarmOpen, setAddFarmOpen] = useState(false);
  const [form, setForm] = useState<any>({});
  const [saving, setSaving] = useState(false);

  // Pull the farmer profile and farms from the store — scoped to the current
  // farmer via getActorIds so it shows the right person whoever logs in.
  const { profile, farms, totalAcreage } = useMemo(() => {
    const actor = getActorIds('FARMER');
    if (!actor.farmerId) return { profile: null, farms: [] as any[], totalAcreage: 0 };
    const fp = db.farmers.find((f) => f.id === actor.farmerId) ?? null;
    const user = db.users.find((u) => u.id === actor.userId);
    const profileData = fp
      ? {
          code: fp.code,
          name: user?.name ?? actor.name,
          village: fp.village,
          district: fp.district,
          state: fp.state,
          verificationStatus: fp.verificationStatus,
          phone: user?.phone ?? '',
        }
      : null;
    const farmRecords = db.farms.filter((f) => f.farmerId === actor.farmerId);
    const farmView = farmRecords.map((f) => ({
      id: f.id,
      name: f.location || `${fp?.village ?? ''} Farm`,
      location: f.location,
      village: fp?.village ?? '',
      district: fp?.district ?? '',
      state: fp?.state ?? '',
      totalAcreage: f.landArea,
      soilType: f.soilType || 'Not specified',
      irrigationType: f.irrigationType || 'Not specified',
      farmCrops: (() => {
        const seen = new Set<string>();
        const out: any[] = [];
        for (const p of db.produce.filter((x) => x.farmerId === actor.farmerId && x.cropName)) {
          if (seen.has(p.cropName)) continue;
          seen.add(p.cropName);
          out.push({ id: p.cropId, cropName: p.cropName });
        }
        return out;
      })(),
    }));
    return {
      profile: profileData,
      farms: farmView as any[],
      totalAcreage: farmRecords.reduce((s, f) => s + (f.landArea || 0), 0),
    };
  }, [version]);

  const saveProfile = async () => {
    setSaving(true);
    await new Promise((r) => setTimeout(r, 300));
    setSaving(false);
    setEdit(false);
  };

  const saveNewFarm = async () => {
    setSaving(true);
    await new Promise((r) => setTimeout(r, 300));
    setSaving(false);
    setAddFarmOpen(false);
    setForm({});
  };

  return (
    <DashboardLayout role="farmer">
      <div className="flex items-end justify-between">
        <div><h1 className="font-display font-bold text-2xl text-foreground">My Farm</h1><p className="text-foreground-secondary text-sm">Manage your farm details and track your cultivated land.</p></div>
        <Button onClick={() => setAddFarmOpen(true)}><Plus className="w-4 h-4" /> Add Farm</Button>
      </div>

      <div className="grid sm:grid-cols-3 gap-4 mt-5">
        <div className="rounded-2xl bg-white border border-border p-5">
          <div className="text-2xl font-display font-extrabold text-brand-deep">{farms.length}</div>
          <div className="text-xs text-foreground-secondary mt-1">Registered Farms</div>
        </div>
        <div className="rounded-2xl bg-white border border-border p-5">
          <div className="text-2xl font-display font-extrabold text-brand-deep">{totalAcreage.toFixed(1)}</div>
          <div className="text-xs text-foreground-secondary mt-1">Total Acres</div>
        </div>
        <div className="rounded-2xl bg-white border border-border p-5">
          <div className="text-2xl font-display font-extrabold text-brand-deep">{farms.reduce((s: number, f: any) => s + (f.farmCrops?.length || 0), 0)}</div>
          <div className="text-xs text-foreground-secondary mt-1">Active Crops</div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5 mt-6">
        <Panel title="Profile" action={!edit ? (
          <Button variant="ghost" onClick={() => { setForm({}); setEdit(true); }}><Edit3 className="w-3.5 h-3.5" /> Edit</Button>
        ) : (
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setEdit(false)}>Cancel</Button>
            <Button variant="lime" onClick={saveProfile} loading={saving}><Save className="w-3.5 h-3.5" /> Save</Button>
          </div>
        )}>
          <div className="space-y-3">
            <Field label="Farmer Code"><input value={profile?.code ?? ''} disabled className="w-full h-11 px-3 rounded-xl border border-border bg-background-secondary/60" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Village"><input value={edit ? (form.village ?? profile?.village ?? '') : (profile?.village ?? '')} onChange={(e) => setForm({ ...form, village: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white" /></Field>
              <Field label="District"><input value={edit ? (form.district ?? profile?.district ?? '') : (profile?.district ?? '')} onChange={(e) => setForm({ ...form, district: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white" /></Field>
            </div>
            <Field label="State">
              <select value={edit ? (form.state ?? profile?.state ?? '') : (profile?.state ?? '')} onChange={(e) => setForm({ ...form, state: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
                {states.map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Verification Status">
              <div className="mt-2"><StatusBadge status={profile?.verificationStatus || 'PENDING'} /></div>
            </Field>
          </div>
        </Panel>

        <Panel title="Farms">
          {farms.length === 0 ? <Empty text="No farms registered. Add your first farm." /> : (
            <div className="space-y-3">
              {farms.map((f: any) => (
                <div key={f.id} className="rounded-xl border border-border p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-semibold text-foreground">{f.name}</div>
                      <div className="text-xs text-foreground-secondary mt-0.5">{f.village}, {f.district}, {f.state}</div>
                    </div>
                    <Button variant="ghost" onClick={() => { const idx = db.farms.findIndex((x) => x.id === f.id); if (idx >= 0) db.farms.splice(idx, 1); }} className="text-red-400 hover:text-red-600">
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                    <div><span className="text-foreground-secondary">Area:</span> <span className="font-mono font-semibold">{f.totalAcreage} ac</span></div>
                    <div><span className="text-foreground-secondary">Soil:</span> <span className="font-semibold">{f.soilType || 'N/A'}</span></div>
                    <div><span className="text-foreground-secondary">Irrigation:</span> <span className="font-semibold">{f.irrigationType || 'N/A'}</span></div>
                  </div>
                  {f.farmCrops?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {f.farmCrops.map((fc: any) => (
                        <span key={fc.id} className="px-2 py-0.5 rounded-full bg-brand-fresh/15 text-brand-primary text-[10px] font-bold">{fc.cropName}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <Modal open={addFarmOpen} onClose={() => setAddFarmOpen(false)} title="Add New Farm">
        <div className="space-y-3">
          <Field label="Farm Name"><input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white" placeholder="e.g. Main Field" /></Field>
          <Field label="Location"><input value={form.location || ''} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white" placeholder="Village, District" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Total Acreage"><input type="number" value={form.totalAcreage || ''} onChange={(e) => setForm({ ...form, totalAcreage: +e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white" /></Field>
            <Field label="Soil Type">
              <select value={form.soilType || ''} onChange={(e) => setForm({ ...form, soilType: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
                <option value="">Select</option>
                <option>Black / Regur</option><option>Red</option><option>Alluvial</option><option>Laterite</option><option>Sandy</option>
              </select>
            </Field>
          </div>
          <Field label="Irrigation Type">
            <select value={form.irrigationType || ''} onChange={(e) => setForm({ ...form, irrigationType: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
              <option value="">Select</option>
              <option>Drip</option><option>Sprinkler</option><option>Flood</option><option>Borewell</option><option>Canal</option>
            </select>
          </Field>
          <Button onClick={saveNewFarm} loading={saving} className="w-full" variant="lime"><Save className="w-4 h-4" /> Save Farm</Button>
        </div>
      </Modal>
    </DashboardLayout>
  );
};

// ====================== FARMER PRODUCE PAGE ======================
const FarmerProducePage: React.FC = () => {
  return (
    <DashboardLayout role="farmer">
      <ProducePage />
    </DashboardLayout>
  );
};

// ====================== FARMER ORDERS PAGE ======================
const ORDER_STATUSES = {
  PENDING: { label: 'New Order', color: 'bg-blue-500', text: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200', gradient: 'from-blue-500 to-blue-600', step: 0 },
  ACCEPTED: { label: 'Accepted', color: 'bg-amber-500', text: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', gradient: 'from-amber-500 to-amber-600', step: 1 },
  PROCESSING: { label: 'Preparing', color: 'bg-orange-500', text: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200', gradient: 'from-orange-500 to-orange-600', step: 2 },
  PREPARING: { label: 'Preparing', color: 'bg-orange-500', text: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200', gradient: 'from-orange-500 to-orange-600', step: 2 },
  READY_FOR_PICKUP: { label: 'Ready', color: 'bg-purple-500', text: 'text-purple-700', bg: 'bg-purple-50', border: 'border-purple-200', gradient: 'from-purple-500 to-purple-600', step: 3 },
  SHIPPED: { label: 'In Transit', color: 'bg-cyan-500', text: 'text-cyan-700', bg: 'bg-cyan-50', border: 'border-cyan-200', gradient: 'from-cyan-500 to-teal-500', step: 5 },
  IN_TRANSIT: { label: 'In Transit', color: 'bg-cyan-500', text: 'text-cyan-700', bg: 'bg-cyan-50', border: 'border-cyan-200', gradient: 'from-cyan-500 to-teal-500', step: 5 },
  PICKED_UP: { label: 'Picked Up', color: 'bg-indigo-500', text: 'text-indigo-700', bg: 'bg-indigo-50', border: 'border-indigo-200', gradient: 'from-indigo-500 to-indigo-600', step: 4 },
  DELIVERED: { label: 'Delivered', color: 'bg-green-500', text: 'text-green-700', bg: 'bg-green-50', border: 'border-green-200', gradient: 'from-green-500 to-emerald-500', step: 6 },
  CANCELLED: { label: 'Cancelled', color: 'bg-red-500', text: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200', gradient: 'from-red-500 to-red-600', step: -1 },
  // --- Canonical backend statuses -------------------------------------------------
  // The API models a richer lifecycle than the 8 UI states. These entries exist so a
  // raw backend status still renders a badge; previously StatusBadge returned null,
  // which made the status chip disappear entirely.
  PENDING_PAYMENT: { label: 'Awaiting Payment', color: 'bg-blue-500', text: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200', gradient: 'from-blue-500 to-blue-600', step: 0 },
  PAYMENT_PROCESSING: { label: 'Payment Processing', color: 'bg-blue-500', text: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200', gradient: 'from-blue-500 to-blue-600', step: 0 },
  ESCROW_FUNDED: { label: 'Escrow Funded', color: 'bg-amber-500', text: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', gradient: 'from-amber-500 to-amber-600', step: 1 },
  CONFIRMED: { label: 'Accepted', color: 'bg-amber-500', text: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', gradient: 'from-amber-500 to-amber-600', step: 1 },
  QUALITY_VERIFIED: { label: 'Quality Verified', color: 'bg-orange-500', text: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200', gradient: 'from-orange-500 to-orange-600', step: 2 },
  PICKUP_SCHEDULED: { label: 'Pickup Scheduled', color: 'bg-purple-500', text: 'text-purple-700', bg: 'bg-purple-50', border: 'border-purple-200', gradient: 'from-purple-500 to-purple-600', step: 3 },
  READY_FOR_DISPATCH: { label: 'Ready', color: 'bg-purple-500', text: 'text-purple-700', bg: 'bg-purple-50', border: 'border-purple-200', gradient: 'from-purple-500 to-purple-600', step: 3 },
  BUYER_CONFIRMATION: { label: 'Awaiting Confirmation', color: 'bg-green-500', text: 'text-green-700', bg: 'bg-green-50', border: 'border-green-200', gradient: 'from-green-500 to-emerald-500', step: 6 },
  PAYMENT_RELEASED: { label: 'Payment Released', color: 'bg-green-500', text: 'text-green-700', bg: 'bg-green-50', border: 'border-green-200', gradient: 'from-green-500 to-emerald-500', step: 6 },
  COMPLETED: { label: 'Completed', color: 'bg-green-500', text: 'text-green-700', bg: 'bg-green-50', border: 'border-green-200', gradient: 'from-green-500 to-emerald-500', step: 6 },
  DISPUTED: { label: 'Disputed', color: 'bg-red-500', text: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200', gradient: 'from-red-500 to-red-600', step: -1 },
  UNDER_REVIEW: { label: 'Under Review', color: 'bg-red-500', text: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200', gradient: 'from-red-500 to-red-600', step: -1 },
  RESOLVED: { label: 'Resolved', color: 'bg-green-500', text: 'text-green-700', bg: 'bg-green-50', border: 'border-green-200', gradient: 'from-green-500 to-emerald-500', step: 6 },
};

// Single source of truth lives in src/system/cropImages.ts. The old local map
// here had wrong photo IDs (cotton showed turmeric) and defaulted every unknown
// crop to a tomato, which is why some cards showed the wrong produce.
const cropThumb = (name?: string | null) => cropImage(name, 200);

const CROP_EMOJI: Record<string, string> = { Tomato: '🍅', Onion: '🧅', Wheat: '🌾', Pomegranate: '🍎', Potato: '🥔', Soybean: '🫘', Cotton: '☁️', Grapes: '🍇' };

// ====================== FARMER ORDERS PAGE ======================
const FarmerOrdersPage: React.FC = () => {
  const navigate = useNavigate();
  const { version } = useSystem();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sort, setSort] = useState<'newest' | 'oldest' | 'highest' | 'lowest'>('newest');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Build view-model orders from the store, scoped to the current farmer.
  // Each db order is decorated with buyer name, item crop labels, payment
  // status, and timeline pulled from orderHistory — the shape the page expects.
  const orders = useMemo(() => {
    const actor = getActorIds('FARMER');
    if (!actor.farmerId) return [];
    return db.orders
      .filter((o) => o.sellerId === actor.farmerId)
      .map((o) => {
        const dec = decorateOrder(o);
        const pay = db.payments.find((p) => p.orderId === o.id);
        const history = db.orderHistory.filter((h) => h.orderId === o.id);
        const timeline = history.map((h) => ({
          status: h.status,
          time: h.timestamp,
          label: h.note,
        }));
        const shipment = db.shipments.find((s) => s.orderId === o.id);
        return {
          id: o.id,
          orderNumber: o.orderNumber,
          buyer: {
            name: dec.buyer.name,
            company: dec.buyer.name,
            location: o.deliveryLocation || '',
            verified: true,
            totalOrders: db.orders.filter((x) => x.buyerId === o.buyerId).length,
            totalSpent: db.orders
              .filter((x) => x.buyerId === o.buyerId && x.status === 'DELIVERED')
              .reduce((s, x) => s + x.totalAmount, 0),
          },
          items: o.items.map((it) => ({
            crop: resolveCropName(it),
            qty: it.quantity,
            unitPrice: it.price,
            unit: 'Qtl',
          })),
          totalAmount: o.totalAmount,
          status: o.status,
          paymentStatus: pay
            ? pay.status === 'PAID'
              ? 'PAID'
              : pay.status === 'REFUNDED'
                ? 'REFUNDED'
                : 'ESCROW'
            : 'PENDING',
          pickupDate: shipment?.estimatedDelivery ?? '',
          deliveryDate: o.deliveredAt ?? shipment?.estimatedDelivery ?? '',
          orderDate: o.createdAt,
          deliveryAddress: o.deliveryLocation,
          instructions: '',
          timeline,
        };
      });
  }, [version]);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 300);
    return () => clearTimeout(t);
  }, []);

  const selectedOrder = useMemo(() => {
    if (!selectedOrderId) return null;
    return orders.find((o) => o.id === selectedOrderId) ?? null;
  }, [selectedOrderId, orders]);

  const handleAction = async (id: string, action: string) => {
    setActionLoading(id);
    // These must be BACKEND status values. 'ACCEPTED' and 'READY_FOR_PICKUP' are
    // internal UI states — sending them to PATCH /orders/:id/status failed the
    // server-side enum validation, so accepting an order silently did nothing.
    const statusMap: Record<string, string> = {
      accept: 'CONFIRMED',
      reject: 'CANCELLED',
      prepare: 'PROCESSING',
      ready: 'READY_FOR_DISPATCH',
      handover: 'SHIPPED',
      deliver: 'DELIVERED',
    };
    const newStatus = statusMap[action];
    if (!newStatus) { setActionLoading(null); return; }
    const resp = await httpOrders.updateStatus(id, newStatus);
    if (!resp.success) {
      setError(resp.message ?? 'Failed to update order');
    } else {
      await syncNow();
    }
    setActionLoading(null);
  };

  const filtered = orders.filter((o) => {
    if (statusFilter !== 'All' && o.status !== statusFilter) return false;
    if (search && !`${o.id} ${o.buyer.name} ${o.items.map((i) => i.crop).join(' ')}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }).sort((a, b) => {
    if (sort === 'newest') return new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime();
    if (sort === 'oldest') return new Date(a.orderDate).getTime() - new Date(b.orderDate).getTime();
    if (sort === 'highest') return b.totalAmount - a.totalAmount;
    return a.totalAmount - b.totalAmount;
  });

  const metrics = { total: orders.length, pending: orders.filter((o) => o.status === 'PENDING').length, active: orders.filter((o) => ['ACCEPTED', 'PROCESSING', 'READY_FOR_PICKUP'].includes(o.status)).length, transit: orders.filter((o) => o.status === 'SHIPPED').length, delivered: orders.filter((o) => o.status === 'DELIVERED').length, cancelled: orders.filter((o) => o.status === 'CANCELLED').length, value: orders.reduce((s, o) => s + o.totalAmount, 0) };

  const StatusBadge = ({ status }: { status: string }) => {
    // Fall back to a neutral chip rather than rendering nothing, so an unmapped
    // backend status is still visible instead of leaving an empty gap in the row.
    const cfg = ORDER_STATUSES[status as keyof typeof ORDER_STATUSES]
      ?? { label: String(status ?? 'Unknown').replace(/_/g, ' '), color: 'bg-gray-400', text: 'text-gray-700', bg: 'bg-gray-50', border: 'border-gray-200' };
    return <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${cfg.bg} ${cfg.text} border ${cfg.border}`}><span className={`w-1.5 h-1.5 rounded-full ${cfg.color}`} />{cfg.label}</span>;
  };

  if (loading) return <DashboardLayout role="farmer"><div className="space-y-4"><div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[1, 2, 3, 4].map((i) => <div key={i} className="h-28 rounded-2xl bg-white/60 animate-pulse border border-border" />)}</div><div className="h-80 rounded-2xl bg-white/60 animate-pulse border border-border" /><div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{[1, 2].map((i) => <div key={i} className="h-40 rounded-2xl bg-white/60 animate-pulse border border-border" />)}</div></div></DashboardLayout>;
  if (error) return <DashboardLayout role="farmer"><div className="flex items-center justify-center min-h-[60vh]"><div className="text-center"><div className="w-20 h-20 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4"><AlertCircle className="w-10 h-10 text-red-400" /></div><p className="text-lg font-semibold text-foreground">{error}</p><button onClick={() => { setError(''); setLoading(true); }} className="mt-4 px-6 py-2.5 rounded-xl bg-brand-deep text-white font-semibold hover:bg-background-darkForest transition-colors">Retry</button></div></div></DashboardLayout>;

  return (
    <DashboardLayout role="farmer">
      {/* Hero Banner */}
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-brand-dark via-brand-deep to-background-darkForest mb-6">
        <div className="absolute inset-0 opacity-20"><img src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80" alt="Farm landscape" className="w-full h-full object-cover" /></div>
        <div className="absolute inset-0 bg-gradient-to-r from-brand-dark/90 via-brand-deep/80 to-transparent" />
        <div className="relative z-10 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-white">
            <h1 className="font-display font-bold text-2xl sm:text-3xl">Orders</h1>
            <p className="text-white/70 text-sm mt-1">Manage your farm orders from placement to payment</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block"><div className="text-3xl font-display font-extrabold text-white">{metrics.total}</div><div className="text-white/60 text-xs">Total Orders</div></div>
            <div className="w-px h-10 bg-white/20 hidden sm:block" />
            <div className="text-right"><div className="text-2xl font-display font-extrabold text-brand-fresh">₹{(metrics.value / 1000).toFixed(0)}K</div><div className="text-white/60 text-xs">Total Value</div></div>
          </div>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <div className="group rounded-2xl bg-white border border-border p-4 hover:shadow-card hover:border-brand-fresh/30 transition-all"><div className="flex items-center justify-between mb-2"><div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center"><ShoppingBag className="w-4 h-4 text-blue-600" /></div><span className="text-[10px] text-blue-600 font-semibold bg-blue-50 px-2 py-0.5 rounded-full">↑ 18%</span></div><div className="text-2xl font-display font-extrabold text-foreground">{metrics.total}</div><div className="text-[11px] text-foreground-secondary">Total Orders</div></div>
        <div className="group rounded-2xl bg-white border border-border p-4 hover:shadow-card hover:border-brand-fresh/30 transition-all"><div className="flex items-center justify-between mb-2"><div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center"><Bell className="w-4 h-4 text-amber-600" /></div><span className="text-[10px] text-amber-600 font-semibold bg-amber-50 px-2 py-0.5 rounded-full">{metrics.pending} new</span></div><div className="text-2xl font-display font-extrabold text-amber-600">{metrics.pending + metrics.active}</div><div className="text-[11px] text-foreground-secondary">Need Action</div></div>
        <div className="group rounded-2xl bg-white border border-border p-4 hover:shadow-card hover:border-brand-fresh/30 transition-all"><div className="flex items-center justify-between mb-2"><div className="w-9 h-9 rounded-xl bg-cyan-50 flex items-center justify-center"><Truck className="w-4 h-4 text-cyan-600" /></div><span className="text-[10px] text-cyan-600 font-semibold bg-cyan-50 px-2 py-0.5 rounded-full">{metrics.transit} moving</span></div><div className="text-2xl font-display font-extrabold text-cyan-600">{metrics.transit}</div><div className="text-[11px] text-foreground-secondary">In Transit</div></div>
        <div className="group rounded-2xl bg-gradient-to-br from-brand-deep to-background-darkForest p-4 text-white hover:shadow-float transition-all"><div className="flex items-center justify-between mb-2"><div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center"><DollarSign className="w-4 h-4 text-brand-fresh" /></div><span className="text-[10px] text-brand-fresh font-semibold bg-white/10 px-2 py-0.5 rounded-full">💰 Earned</span></div><div className="text-2xl font-display font-extrabold text-white">₹{(orders.filter(o => o.status === 'DELIVERED').reduce((s, o) => s + o.totalAmount, 0) / 1000).toFixed(0)}K</div><div className="text-[11px] text-white/60">{metrics.delivered} delivered</div></div>
      </div>

      {/* Orders Requiring Action */}
      {filtered.filter((o) => o.status === 'PENDING').length > 0 && (
        <div className="mb-6">
          <h2 className="font-display font-bold text-lg text-foreground mb-3 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />Action Required</h2>
          <div className="space-y-3">
            {filtered.filter((o) => o.status === 'PENDING').map((o) => (
              <div key={o.id} className="rounded-2xl border-2 border-blue-200 bg-gradient-to-r from-blue-50/80 to-white overflow-hidden hover:shadow-card transition-all">
                <div className="flex flex-col md:flex-row">
                  <div className="hidden md:block w-32 h-full shrink-0"><img src={cropThumb(o.items[0]?.crop)} alt={o.items[0]?.crop} className="w-full h-full object-cover" /></div>
                  <div className="flex-1 p-5">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2"><StatusBadge status={o.status} /><span className="font-mono text-sm font-bold text-brand-deep">{o.orderNumber ?? o.id}</span></div>
                        <div className="font-semibold text-foreground flex items-center gap-2">{o.buyer.name} {o.buyer.verified && <BadgeCheck className="w-4 h-4 text-brand-primary" />}</div>
                        <div className="text-sm text-foreground-secondary mt-1">{o.items.map((i) => `${CROP_EMOJI[i.crop] || ''} ${i.crop} · ${i.qty} KG × ₹${i.unitPrice}/Qtl`).join(' · ')}</div>
                        <div className="flex items-center gap-3 mt-2 text-xs text-foreground-muted"><span className="flex items-center gap-1"><Truck className="w-3 h-3" /> {o.deliveryDate || 'TBD'}</span><span className="flex items-center gap-1"><CreditCard className="w-3 h-3" /> {o.paymentStatus === 'ESCROW' ? 'Escrow Secured' : o.paymentStatus}</span></div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <div className="text-2xl font-display font-extrabold text-brand-deep">₹{o.totalAmount.toLocaleString()}</div>
                        <div className="flex gap-2">
                          <button onClick={() => handleAction(o.id, 'accept')} disabled={actionLoading === o.id} className="px-5 py-2.5 rounded-xl bg-brand-deep text-white text-sm font-semibold hover:bg-background-darkForest transition-colors disabled:opacity-50 shadow-lg shadow-brand-deep/20">✓ Accept</button>
                          <button onClick={() => handleAction(o.id, 'reject')} disabled={actionLoading === o.id} className="px-5 py-2.5 rounded-xl bg-white text-red-600 text-sm font-semibold border border-red-200 hover:bg-red-50 transition-colors disabled:opacity-50">✕ Reject</button>
                        </div>
                        <button onClick={() => setSelectedOrderId(o.id)} className="text-xs text-brand-primary font-semibold hover:underline mt-1">View Details →</button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]"><Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground-muted" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by order ID, buyer, crop..." className="w-full h-11 pl-10 pr-4 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh focus:ring-2 focus:ring-brand-fresh/20 transition-all" /></div>
        <select value={sort} onChange={(e) => setSort(e.target.value as any)} className="h-11 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh">
          <option value="newest">Newest First</option><option value="oldest">Oldest First</option><option value="highest">Highest Value</option><option value="lowest">Lowest Value</option>
        </select>
      </div>

      {/* Status Tabs */}
      <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
        {['All', 'PENDING', 'ACCEPTED', 'PROCESSING', 'READY_FOR_PICKUP', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)} className={`px-4 py-2.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${statusFilter === s ? 'bg-brand-deep text-white shadow-lg shadow-brand-deep/20' : 'bg-white border border-border text-foreground-secondary hover:bg-background-secondary hover:border-brand-fresh/30'}`}>
            {s === 'All' ? 'All Orders' : s === 'READY_FOR_PICKUP' ? 'Ready' : s === 'IN_TRANSIT' ? 'Transit' : ORDER_STATUSES[s as keyof typeof ORDER_STATUSES]?.label || s}
          </button>
        ))}
      </div>

      {/* Orders List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-16 text-center bg-white/50">
            <div className="w-24 h-24 rounded-full bg-brand-subtle/50 flex items-center justify-center mx-auto mb-4"><Package className="w-12 h-12 text-brand-primary/40" /></div>
            <p className="text-foreground font-semibold text-lg">{statusFilter === 'All' ? 'No orders found' : `No ${ORDER_STATUSES[statusFilter as keyof typeof ORDER_STATUSES]?.label || statusFilter} orders`}</p>
            <p className="text-foreground-muted text-sm mt-1 max-w-sm mx-auto">{search ? 'Try adjusting your search or filters.' : 'Orders will appear here when buyers place them on your produce.'}</p>
            {!search && statusFilter === 'All' && <button onClick={() => navigate('/farmer/marketplace')} className="mt-5 px-6 py-2.5 rounded-xl bg-brand-deep text-white text-sm font-semibold hover:bg-background-darkForest transition-colors">Go to Marketplace</button>}
          </div>
        ) : (
          filtered.map((o) => (
            <motion.div key={o.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} onClick={() => setSelectedOrderId(o.id)} className="group rounded-2xl border border-border bg-white overflow-hidden hover:border-brand-fresh/40 hover:shadow-card transition-all cursor-pointer" role="button" tabIndex={0}>
              <div className="flex flex-col sm:flex-row">
                <div className="hidden sm:block w-28 h-full shrink-0 relative overflow-hidden"><img src={cropThumb(o.items[0]?.crop)} alt={o.items[0]?.crop} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" /><div className="absolute inset-0 bg-gradient-to-r from-transparent to-white/20" /></div>
                <div className="flex-1 p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap"><span className="font-mono text-sm font-bold text-brand-deep">{o.orderNumber || o.id}</span><StatusBadge status={o.status} /></div>
                      <div className="text-sm text-foreground font-medium mt-1 flex items-center gap-1.5">{o.buyer.name} {o.buyer.verified && <BadgeCheck className="w-3.5 h-3.5 text-brand-primary" />}</div>
                      <div className="text-xs text-foreground-secondary mt-0.5 truncate">{o.items.map((i) => `${CROP_EMOJI[i.crop] || ''} ${i.crop} ${i.qty}KG`).join(' · ')}</div>
                      <div className="flex items-center gap-3 mt-2 text-[11px] text-foreground-muted"><span className="flex items-center gap-1"><Truck className="w-3 h-3" /> {o.deliveryDate || 'TBD'}</span><span className="flex items-center gap-1"><CreditCard className="w-3 h-3" /> {o.paymentStatus === 'PAID' ? 'Paid' : o.paymentStatus === 'ESCROW' ? 'Escrow' : o.paymentStatus === 'REFUNDED' ? 'Refunded' : o.paymentStatus}</span></div>
                    </div>
                    <div className="text-right shrink-0 sm:ml-4">
                      <div className="text-xl font-display font-extrabold text-brand-deep">₹{o.totalAmount.toLocaleString()}</div>
                      <div className="text-[10px] text-foreground-muted mt-0.5">{o.orderDate}</div>
                      {(o.status === 'ACCEPTED' || o.status === 'PROCESSING') && <button onClick={(e) => { e.stopPropagation(); handleAction(o.id, o.status === 'ACCEPTED' ? 'prepare' : 'ready'); }} className="mt-2 px-3 py-1.5 rounded-lg bg-brand-fresh/20 text-brand-deep text-[11px] font-bold hover:bg-brand-fresh/30 transition-colors">{o.status === 'ACCEPTED' ? 'Start Preparing' : 'Mark Ready'}</button>}
                      {o.status === 'READY_FOR_PICKUP' && <div className="mt-2 text-[10px] text-purple-600 font-semibold">⏰ Pickup: {o.pickupDate}</div>}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>

      {/* Recently Completed */}
      {filtered.filter((o) => o.status === 'DELIVERED').length > 0 && statusFilter === 'All' && (
        <div className="mt-8">
          <h2 className="font-display font-bold text-lg text-foreground mb-3 flex items-center gap-2"><CheckCircle className="w-5 h-5 text-green-500" /> Recently Completed</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filtered.filter((o) => o.status === 'DELIVERED').slice(0, 3).map((o) => (
              <motion.div key={o.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} onClick={() => setSelectedOrderId(o.id)} className="group rounded-2xl border border-green-200 bg-gradient-to-br from-green-50/80 to-white overflow-hidden hover:shadow-card transition-all cursor-pointer">
                <div className="h-20 overflow-hidden relative"><img src={cropThumb(o.items[0]?.crop)} alt={o.items[0]?.crop} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" /><div className="absolute inset-0 bg-gradient-to-t from-green-50/90 to-transparent" /><div className="absolute bottom-2 left-3 flex items-center gap-2"><StatusBadge status={o.status} /></div></div>
                <div className="p-4"><div className="font-mono text-xs font-bold text-brand-deep">{o.orderNumber || o.id}</div><div className="text-sm font-medium text-foreground mt-0.5">{o.buyer.name}</div><div className="flex items-center justify-between mt-3"><span className="text-sm font-bold text-green-600">₹{o.totalAmount.toLocaleString()}</span><span className="text-[10px] text-foreground-muted">{o.deliveryDate}</span></div></div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Order Detail Drawer */}
      <AnimatePresence>
        {selectedOrder && (
          <div className="fixed inset-0 z-[60] flex">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSelectedOrderId(null)} />
            <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }} className="relative ml-auto w-full max-w-lg h-full bg-background overflow-y-auto shadow-float">
              <div className="relative h-36 overflow-hidden"><img src={cropThumb(selectedOrder.items[0]?.crop)} alt={selectedOrder.items[0]?.crop} className="w-full h-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-brand-dark/90 via-brand-dark/40 to-transparent" /><button onClick={() => setSelectedOrderId(null)} className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/30 transition-colors"><X className="w-4 h-4" /></button><div className="absolute bottom-4 left-5 text-white"><div className="flex items-center gap-2"><StatusBadge status={selectedOrder.status} /><span className="font-mono text-xs font-bold">{selectedOrder.orderNumber || selectedOrder.id}</span></div><div className="text-2xl font-display font-extrabold mt-1">₹{selectedOrder.totalAmount.toLocaleString()}</div></div></div>
              <div className="p-6 space-y-5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-white border border-border p-3"><div className="text-[10px] text-foreground-secondary">Order Date</div><div className="text-sm font-semibold text-foreground mt-0.5">{selectedOrder.orderDate}</div></div>
                  <div className="rounded-xl bg-white border border-border p-3"><div className="text-[10px] text-foreground-secondary">Expected Delivery</div><div className="text-sm font-semibold text-foreground mt-0.5">{selectedOrder.deliveryDate || 'TBD'}</div></div>
                </div>
                <div className="rounded-xl bg-white border border-border p-4">
                  <div className="text-[10px] text-foreground-secondary uppercase tracking-wider mb-2">Buyer</div>
                  <div className="flex items-center gap-3"><div className="w-10 h-10 rounded-full bg-brand-subtle flex items-center justify-center"><Users className="w-5 h-5 text-brand-deep" /></div><div className="flex-1"><div className="font-semibold text-foreground flex items-center gap-2">{selectedOrder.buyer.name} {selectedOrder.buyer.verified && <BadgeCheck className="w-4 h-4 text-brand-primary" />}</div><div className="text-xs text-foreground-secondary">{selectedOrder.buyer.company}</div></div></div>
                  <div className="flex gap-3 mt-3 text-[11px] text-foreground-muted"><span>{selectedOrder.buyer.totalOrders} orders</span><span>₹{(selectedOrder.buyer.totalSpent / 100000).toFixed(1)}L total</span></div>
                </div>
                <div className="rounded-xl bg-white border border-border p-4">
                  <div className="text-[10px] text-foreground-secondary uppercase tracking-wider mb-2">Items</div>
                  {selectedOrder.items.map((i: any, idx: number) => (
                    <div key={idx} className="flex items-center gap-3 py-2 border-b border-border/50 last:border-0"><div className="w-12 h-12 rounded-lg overflow-hidden shrink-0"><img src={cropThumb(i.crop)} alt={i.crop} className="w-full h-full object-cover" /></div><div className="flex-1"><div className="text-sm font-medium text-foreground">{i.crop}</div><div className="text-[11px] text-foreground-muted">{i.qty} KG × ₹{i.unitPrice}/{i.unit}</div></div><div className="text-sm font-bold text-brand-deep">₹{((i.qty / 100) * i.unitPrice).toLocaleString()}</div></div>
                  ))}
                </div>
                <div className="rounded-xl bg-white border border-border p-4">
                  <div className="text-[10px] text-foreground-secondary uppercase tracking-wider mb-2">Payment</div>
                  <div className={`flex items-center gap-2 px-3 py-2.5 rounded-lg ${selectedOrder.paymentStatus === 'PAID' ? 'bg-green-50 border border-green-200' : selectedOrder.paymentStatus === 'ESCROW' ? 'bg-amber-50 border border-amber-200' : 'bg-red-50 border border-red-200'}`}><CreditCard className={`w-4 h-4 ${selectedOrder.paymentStatus === 'PAID' ? 'text-green-600' : selectedOrder.paymentStatus === 'ESCROW' ? 'text-amber-600' : 'text-red-500'}`} /><span className={`text-sm font-semibold ${selectedOrder.paymentStatus === 'PAID' ? 'text-green-700' : selectedOrder.paymentStatus === 'ESCROW' ? 'text-amber-700' : 'text-red-600'}`}>{selectedOrder.paymentStatus === 'PAID' ? '✓ Payment Received' : selectedOrder.paymentStatus === 'ESCROW' ? '● Secured in Escrow' : selectedOrder.paymentStatus === 'REFUNDED' ? '↺ Refunded' : selectedOrder.paymentStatus}</span></div>
                </div>
                {selectedOrder.deliveryAddress && (
                  <div className="rounded-xl bg-white border border-border p-4">
                    <div className="text-[10px] text-foreground-secondary uppercase tracking-wider mb-1">Delivery Address</div>
                    <div className="text-sm text-foreground flex items-start gap-2"><MapPin className="w-4 h-4 text-brand-primary shrink-0 mt-0.5" />{selectedOrder.deliveryAddress}</div>
                  </div>
                )}
                {selectedOrder.instructions && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-4"><div className="text-[10px] text-amber-700 uppercase tracking-wider mb-1">Special Instructions</div><div className="text-sm text-amber-800">{selectedOrder.instructions}</div></div>
                )}
                {(selectedOrder.status === 'SHIPPED' || selectedOrder.status === 'DELIVERED') && (
                  <div className="rounded-xl bg-white border border-border p-4">
                    <div className="text-[10px] text-foreground-secondary uppercase tracking-wider mb-3">Delivery Route</div>
                    <div className="flex items-start gap-3"><div className="flex flex-col items-center pt-1"><div className="w-8 h-8 rounded-full bg-brand-subtle flex items-center justify-center"><MapPin className="w-4 h-4 text-brand-deep" /></div><div className="w-0.5 h-8 bg-gradient-to-b from-brand-fresh to-border" /><div className={`w-8 h-8 rounded-full flex items-center justify-center ${selectedOrder.status === 'SHIPPED' ? 'bg-cyan-100' : 'bg-brand-subtle'}`}><Truck className={`w-4 h-4 ${selectedOrder.status === 'SHIPPED' ? 'text-cyan-600 animate-pulse' : 'text-brand-deep'}`} /></div><div className="w-0.5 h-8 bg-gradient-to-b from-border to-green-300" /><div className={`w-8 h-8 rounded-full flex items-center justify-center ${selectedOrder.status === 'DELIVERED' ? 'bg-green-100' : 'bg-gray-100'}`}><Check className={`w-4 h-4 ${selectedOrder.status === 'DELIVERED' ? 'text-green-600' : 'text-gray-400'}`} /></div></div><div className="flex-1 space-y-5"><div className="text-xs"><span className="font-semibold text-foreground">Farm</span> <span className="text-foreground-muted">Nashik, MH</span></div><div className="text-xs"><span className="font-semibold text-foreground">{selectedOrder.status === 'SHIPPED' ? 'In Transit' : 'Delivered'}</span> <span className="text-foreground-muted">cold-chain logistics</span></div><div className="text-xs"><span className="font-semibold text-foreground">{selectedOrder.status === 'DELIVERED' ? 'Delivered' : 'Destination'}</span> <span className="text-foreground-muted">{selectedOrder.deliveryAddress?.split(',')[0]}</span></div></div></div>
                  </div>
                )}
                <div className="rounded-xl bg-white border border-border p-4">
                  <div className="text-[10px] text-foreground-secondary uppercase tracking-wider mb-3">Order Timeline</div>
                  <div className="space-y-0">
                    {(selectedOrder.timeline || []).map((t: any, idx: number) => {
                      const isLast = idx === (selectedOrder.timeline || []).length - 1;
                      return (<div key={idx} className="flex gap-3"><div className="flex flex-col items-center"><div className={`w-3 h-3 rounded-full border-2 ${isLast ? 'bg-brand-fresh border-brand-fresh scale-125' : 'bg-white border-brand-fresh/50'}`} />{!isLast && <div className="w-0.5 h-8 bg-brand-fresh/30" />}</div><div className="pb-3 -mt-0.5"><div className={`text-xs font-medium ${isLast ? 'text-foreground font-semibold' : 'text-foreground-secondary'}`}>{t.label}</div><div className="text-[10px] text-foreground-muted">{new Date(t.time).toLocaleDateString()} · {new Date(t.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div></div></div>);
                    })}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-2 pb-6">
                  {selectedOrder.status === 'PENDING' && (<><button onClick={() => { handleAction(selectedOrder.id, 'accept'); }} className="px-5 py-2.5 rounded-xl bg-brand-deep text-white text-sm font-semibold hover:bg-background-darkForest transition-colors shadow-lg shadow-brand-deep/20">✓ Accept Order</button><button onClick={() => { handleAction(selectedOrder.id, 'reject'); setSelectedOrderId(null); }} className="px-5 py-2.5 rounded-xl bg-white text-red-600 text-sm font-semibold border border-red-200 hover:bg-red-50 transition-colors">✕ Reject</button></>)}
                  {selectedOrder.status === 'ACCEPTED' && <button onClick={() => { handleAction(selectedOrder.id, 'prepare'); }} className="px-5 py-2.5 rounded-xl bg-brand-deep text-white text-sm font-semibold hover:bg-background-darkForest transition-colors shadow-lg shadow-brand-deep/20">Start Preparing</button>}
                  {selectedOrder.status === 'PROCESSING' && <button onClick={() => { handleAction(selectedOrder.id, 'ready'); }} className="px-5 py-2.5 rounded-xl bg-brand-deep text-white text-sm font-semibold hover:bg-background-darkForest transition-colors shadow-lg shadow-brand-deep/20">Mark Ready for Pickup</button>}
                  {selectedOrder.status === 'READY_FOR_PICKUP' && <button onClick={() => { handleAction(selectedOrder.id, 'handover'); }} className="px-5 py-2.5 rounded-xl bg-brand-deep text-white text-sm font-semibold hover:bg-background-darkForest transition-colors shadow-lg shadow-brand-deep/20">Confirm Handover</button>}
                  {selectedOrder.status === 'SHIPPED' && <button className="px-5 py-2.5 rounded-xl bg-cyan-600 text-white text-sm font-semibold hover:bg-cyan-700 transition-colors shadow-lg shadow-cyan-600/20">Track Shipment</button>}
                  {selectedOrder.status === 'DELIVERED' && <button onClick={() => navigate('/farmer/payments')} className="px-5 py-2.5 rounded-xl bg-green-600 text-white text-sm font-semibold hover:bg-green-700 transition-colors shadow-lg shadow-green-600/20">View Payment</button>}
                  {selectedOrder.status === 'CANCELLED' && <span className="text-sm text-foreground-muted font-medium py-2.5">This order has been cancelled.</span>}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
};

// ====================== FARMER PAYMENTS PAGE ======================
const FarmerPaymentsPage: React.FC = () => {
  return (
    <DashboardLayout role="farmer">
      <PaymentsPage />
    </DashboardLayout>
  );
};

// ====================== FARMER LIVE MANDI PAGE ======================
const FarmerLiveMandiPage: React.FC = () => {
  return (
    <DashboardLayout role="farmer">
      <LiveMandiPage />
    </DashboardLayout>
  );
};

const BuyerLiveMandiPage: React.FC = () => {
  return (
    <DashboardLayout role="buyer">
      <LiveMandiPage />
    </DashboardLayout>
  );
};

const AdminLiveMandiPage: React.FC = () => {
  return (
    <DashboardLayout role="admin">
      <LiveMandiPage />
    </DashboardLayout>
  );
};

// ====================== FARMER TRACEABILITY PAGE ======================
const FarmerTraceabilityPage: React.FC = () => {
  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lookupCode, setLookupCode] = useState('');
  const [lookupData, setLookupData] = useState<any>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');

  const loadBatches = useCallback(async () => {
    setLoading(true);
    setError('');
    const resp = await httpTrace.getMyBatches();
    setLoading(false);
    if (!resp.success) { setError(resp.message); return; }
    setBatches(resp.data || []);
  }, []);

  useEffect(() => { loadBatches(); }, [loadBatches]);

  const doLookup = async () => {
    if (!lookupCode.trim()) return;
    setLookupLoading(true);
    setLookupError('');
    setLookupData(null);
    const resp = await httpTrace.getBatch(lookupCode.trim());
    setLookupLoading(false);
    if (!resp.success) { setLookupError(resp.message || 'Batch not found'); return; }
    // Handle both { batch, events } and direct batch shapes
    const data = resp.data as any;
    setLookupData(data?.batch ? { ...data.batch, events: data.events || [] } : data);
  };

  return (
    <DashboardLayout role="farmer">
      <h1 className="font-display font-bold text-2xl text-foreground">Traceability</h1>
      <p className="text-foreground-secondary text-sm">Track produce from your farm to the final delivery using batch codes.</p>

      <Panel title="Lookup Batch by Code" className="mt-5">
        <div className="flex gap-2">
          <input value={lookupCode} onChange={(e) => setLookupCode(e.target.value)} placeholder="e.g. KNX-TMT-2026-01000"
            className="flex-1 h-11 px-4 rounded-full border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh"
            onKeyDown={(e) => e.key === 'Enter' && doLookup()} />
          <Button onClick={doLookup} loading={lookupLoading}><Search className="w-4 h-4" /> Lookup</Button>
        </div>
        {lookupError && <div className="text-red-500 text-sm mt-2">{lookupError}</div>}
        {lookupData && (
          <div className="mt-5 grid sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-brand-subtle border border-brand-fresh/30 p-4">
              <div className="text-[11px] font-mono uppercase text-brand-primary font-bold">Batch Code</div>
              <div className="font-mono text-lg text-foreground">{lookupData.batchCode}</div>
              <div className="mt-2 text-sm text-foreground-secondary">Crop: {lookupData.cropName}</div>
              <div className="text-sm text-foreground-secondary">Origin: {lookupData.origin}</div>
              <div className="text-sm text-foreground-secondary">Harvest: {lookupData.harvestDate ? new Date(lookupData.harvestDate).toLocaleDateString() : 'N/A'}</div>
              <div className="text-sm text-foreground-secondary">Quality: <span className="font-bold">Grade {lookupData.qualityGrade || 'N/A'}</span></div>
              <div className="mt-2"><StatusBadge status={lookupData.verified ? 'VERIFIED' : 'PENDING_VERIFICATION'} /></div>
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground mb-2">Journey Timeline</div>
              <div className="space-y-3">
                {lookupData.events?.length > 0 ? lookupData.events.map((e: any, i: number) => (
                  <div key={i} className="flex gap-3">
                    <span className="w-2.5 h-2.5 mt-1.5 rounded-full bg-brand-fresh shrink-0" />
                    <div>
                      <div className="text-sm font-semibold text-foreground">{e.eventType}</div>
                      <div className="text-xs text-foreground-secondary">{e.description} · {e.location}</div>
                      <div className="text-[10px] text-foreground-muted">{new Date(e.timestamp).toLocaleString()}</div>
                    </div>
                  </div>
                )) : <Empty text="No events recorded for this batch." />}
              </div>
            </div>
          </div>
        )}
      </Panel>

      <Section title="My Batches" right={<Button variant="ghost" onClick={loadBatches}><RefreshCw className="w-3.5 h-3.5" /> Refresh</Button>}>
        {loading && <Loading />}
        {error && <ErrorState message={error} onRetry={loadBatches} />}
        {!loading && !error && (
          batches.length === 0 ? <Empty text="No traceability batches yet. Batches are created when you publish produce." />
            : (
              <div className="space-y-2">
                {batches.map((b: any) => (
                  <div key={b.id} className="flex items-center justify-between rounded-2xl border border-border bg-white p-3">
                    <div>
                      <div className="font-mono text-sm text-brand-deep font-semibold">{b.batchCode}</div>
                      <div className="text-xs text-foreground-secondary">{b.origin} → {b.destination || 'In transit'}</div>
                    </div>
                    <Button variant="ghost" onClick={() => { setLookupCode(b.batchCode); doLookup(); }}>View</Button>
                  </div>
                ))}
              </div>
            )
        )}
      </Section>
    </DashboardLayout>
  );
};

// ====================== FARMER AI INSIGHTS PAGE ======================
const FarmerAIInsightsPage: React.FC = () => {
  const [crop, setCrop] = useState('Tomato');
  const [demand, setDemand] = useState<any>(null);
  const [price, setPrice] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runAnalysis = async () => {
    setLoading(true);
    setError('');
    const [dResp, pResp] = await Promise.all([
      httpAI.demandForecast({ cropName: crop, region: 'Nashik' }),
      httpAI.pricePrediction({ cropName: crop, region: 'Nashik' }),
    ]);
    setLoading(false);
    if (!dResp.success && !pResp.success) { setError('AI service unavailable. Please try again.'); return; }
    if (dResp.success) setDemand(dResp.data);
    if (pResp.success) setPrice(pResp.data);
  };

  useEffect(() => { runAnalysis(); }, [crop]);

  return (
    <DashboardLayout role="farmer">
      <h1 className="font-display font-bold text-2xl text-foreground">AI Insights</h1>
      <p className="text-foreground-secondary text-sm">Real-time demand forecasting and price predictions powered by marketplace data.</p>

      <div className="flex gap-2 mt-4 flex-wrap">
        {crops.map((c) => <button key={c} onClick={() => setCrop(c)} className={`px-4 py-2 rounded-full text-sm ${crop === c ? 'bg-brand-deep text-white' : 'bg-white border border-border'}`}>{c}</button>)}
      </div>

      {loading && <Loading text="Running AI analysis on marketplace data..." />}
      {error && <ErrorState message={error} onRetry={runAnalysis} />}

      {!loading && !error && (
        <>
          <div className="grid sm:grid-cols-3 gap-4 mt-5">
            <div className="rounded-2xl bg-white border border-border p-5">
              <div className="text-[11px] text-foreground-secondary">Current Demand</div>
              <div className="text-2xl font-display font-extrabold text-brand-deep">{demand?.currentDemand ?? '--'}<span className="text-sm font-medium text-foreground-secondary"> qtl/day</span></div>
            </div>
            <div className="rounded-2xl bg-white border border-border p-5">
              <div className="text-[11px] text-foreground-secondary">Predicted Demand</div>
              <div className="text-2xl font-display font-extrabold text-brand-deep">{demand?.predictedDemand ?? '--'}<span className="text-sm font-medium text-foreground-secondary"> qtl/day</span></div>
            </div>
            <div className="rounded-2xl bg-white border border-border p-5">
              <div className="text-[11px] text-foreground-secondary">Expected Change</div>
              <div className={`text-2xl font-display font-extrabold ${((demand?.percentageChange ?? 0) >= 0 ? 'text-green-600' : 'text-red-500')}`}>
                {demand?.percentageChange != null ? `${demand.percentageChange >= 0 ? '+' : ''}${demand.percentageChange}%` : '--'}
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-5 mt-5">
            <Panel title={`Demand Forecast — ${crop}`}>
              {demand?.history?.length ? (
                <div className="h-56 flex items-end gap-1.5 overflow-hidden">
                  {(() => {
                    const points = demand.history as Array<{ predicted?: number; actual?: number }>;
                    const peak = Math.max(...points.map((d) => Number(d.predicted) || 0), 1);
                    return points.map((d, i) => (
                      <div
                        key={i}
                        className="flex-1 min-w-0 bg-brand-fresh/70 rounded-t"
                        style={{ height: `${Math.max(4, ((Number(d.predicted) || 0) / peak) * 100)}%` }}
                        title={`Day ${i + 1}: ${Number(d.predicted || 0).toLocaleString('en-IN')} qtl/day`}
                      />
                    ));
                  })()}
                </div>
              ) : (
                <Empty text="Run analysis to see forecast." />
              )}
              <div className="mt-2 text-xs text-foreground-muted">14-day forecast based on marketplace orders and historical data.</div>
            </Panel>

            <Panel title="Fair Price Prediction">
              <div className="text-sm text-foreground-secondary space-y-2">
                <div className="flex justify-between"><span>Current Market</span><span className="font-mono">₹{price?.currentPrice ?? '--'}/Qtl</span></div>
                <div className="flex justify-between"><span>Predicted Fair Price</span><span className="font-mono text-brand-deep font-bold">₹{price?.predictedFairPrice ?? price?.predictedPrice ?? '--'}/Qtl</span></div>
                <div className="flex justify-between"><span>Range</span><span className="font-mono">₹{price?.minPrice ?? '--'} – ₹{price?.maxPrice ?? '--'}</span></div>
                <div className="flex justify-between"><span>Confidence</span><span className="font-mono">{price?.confidence != null ? `${Math.round(price.confidence * 100)}%` : '--'}</span></div>
                <div className="flex justify-between"><span>Price Trend</span><span className={`font-bold ${price?.priceTrend === 'UP' ? 'text-green-600' : price?.priceTrend === 'DOWN' ? 'text-red-500' : 'text-foreground'}`}>{price?.priceTrend || '--'}</span></div>
              </div>
            </Panel>
          </div>
        </>
      )}
    </DashboardLayout>
  );
};

// ====================== FARMER QUALITY CHECK PAGE ======================
const FarmerQualityPage: React.FC = () => {
  const [url, setUrl] = useState('https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80');
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [produceList, setProduceList] = useState<any[]>([]);
  const [selectedProduce, setSelectedProduce] = useState('');

  useEffect(() => {
    httpFarmer.getProduce({ status: 'ACTIVE' }).then((r) => { if (r.success) setProduceList(r.data.produce || []); });
  }, []);

  const runCheck = async () => {
    if (!url.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);
    const resp = await httpAI.qualityCheck({ imageUrl: url, produceId: selectedProduce || undefined });
    setLoading(false);
    if (!resp.success) { setError(resp.message); return; }
    setResult(resp.data);
  };

  return (
    <DashboardLayout role="farmer">
      <h1 className="font-display font-bold text-2xl text-foreground">Quality Check</h1>
      <p className="text-foreground-secondary text-sm">Upload a crop image for AI-powered quality analysis.</p>

      <Panel title="Computer Vision Analysis" className="mt-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-3">
            <Field label="Link Produce (optional)">
              <select value={selectedProduce} onChange={(e) => setSelectedProduce(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
                <option value="">-- No linked produce --</option>
                {produceList.map((p: any) => <option key={p.id} value={p.id}>{p.cropName} ({p.availableQuantity} KG)</option>)}
              </select>
            </Field>
            <Field label="Image URL" hint="Enter a URL to an image of your produce.">
              <input value={url} onChange={(e) => setUrl(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-border bg-white text-xs" placeholder="https://..." />
            </Field>
            <Button onClick={runCheck} loading={loading} className="w-full" variant="lime">
              <Sparkles className="w-4 h-4" /> Analyze Quality
            </Button>
            {error && <div className="text-red-500 text-sm">{error}</div>}
          </div>
          <div className="rounded-2xl overflow-hidden bg-brand-light aspect-video">
            {url && <img src={url} alt="crop preview" className="w-full h-full object-cover" onError={(e) => (e.target as any).style.display = 'none'} />}
          </div>
        </div>

        {result && (
          <div className="mt-5 grid sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-brand-subtle border border-brand-fresh/30">
              <div className="text-[11px] text-foreground-secondary">Quality Score</div>
              <div className="text-2xl font-display font-extrabold text-brand-deep">{result.qualityScore ?? result.score ?? '--'}/100</div>
            </div>
            <div className="p-3 rounded-xl bg-white border border-border">
              <div className="text-[11px] text-foreground-secondary">Grade</div>
              <div className="text-2xl font-display font-extrabold text-brand-primary">{result.grade || 'N/A'}</div>
            </div>
            <div className="p-3 rounded-xl bg-white border border-border">
              <div className="text-[11px] text-foreground-secondary">Color</div>
              <div className="font-semibold">{result.color || result.colorQuality ? (result.color || `${result.colorQuality}/100`) : 'N/A'}</div>
            </div>
            <div className="p-3 rounded-xl bg-white border border-border">
              <div className="text-[11px] text-foreground-secondary">Confidence</div>
              <div className="font-mono">{result.confidence != null ? `${Math.round(result.confidence * 100)}%` : 'N/A'}</div>
            </div>
            {result.defects && <div className="col-span-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm"><span className="font-semibold">Detected:</span> {Array.isArray(result.defects) ? result.defects.map((d: any) => d.type || d).join(', ') : result.defects}</div>}
          </div>
        )}
      </Panel>
    </DashboardLayout>
  );
};

// ====================== FARMER PRICE PREDICTION PAGE ======================
const FarmerPricePredictionPage: React.FC = () => {
  const [crop, setCrop] = useState('Tomato');
  const [region, setRegion] = useState('Nashik');
  const [quantity, setQuantity] = useState(1000);
  const [price, setPrice] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const regions = ['Nashik', 'Pune', 'Mumbai', 'Solapur', 'Sangli', 'Kolhapur'];

  const runPrediction = async () => {
    setLoading(true);
    setError('');
    const resp = await httpAI.pricePrediction({ cropName: crop, region });
    setLoading(false);
    if (!resp.success) { setError('AI service unavailable. Please try again.'); return; }
    setPrice(resp.data);
  };

  useEffect(() => { runPrediction(); }, [crop, region]);

  const fairPrice = price?.predictedFairPrice ?? price?.predictedPrice;
  const estimatedRevenue = fairPrice ? ((fairPrice * quantity) / 100).toFixed(0) : '--';
  const minRevenue = price?.minPrice ? ((price.minPrice * quantity) / 100).toFixed(0) : '--';
  const maxRevenue = price?.maxPrice ? ((price.maxPrice * quantity) / 100).toFixed(0) : '--';

  return (
    <DashboardLayout role="farmer">
      <h1 className="font-display font-bold text-2xl text-foreground">Price Prediction</h1>
      <p className="text-foreground-secondary text-sm">AI-powered fair price forecasting based on real-time market data and historical trends.</p>

      <div className="mt-5 grid sm:grid-cols-3 gap-3">
        <Field label="Select Crop">
          <select value={crop} onChange={(e) => setCrop(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
            {crops.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Select Region">
          <select value={region} onChange={(e) => setRegion(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
            {regions.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Your Quantity (KG)">
          <input type="number" value={quantity} onChange={(e) => setQuantity(+e.target.value)} className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
        </Field>
      </div>

      {loading && <Loading text="Analyzing market trends..." />}
      {error && <ErrorState message={error} onRetry={runPrediction} />}

      {!loading && !error && price && (
        <>
          <div className="grid sm:grid-cols-3 gap-4 mt-5">
            <div className="rounded-2xl bg-gradient-to-br from-brand-deep to-brand-primary border border-brand-fresh/30 p-5 text-white">
              <div className="text-[11px] text-white/70">Predicted Fair Price</div>
              <div className="text-3xl font-display font-extrabold mt-1">₹{price.predictedFairPrice ?? price.predictedPrice ?? '--'}</div>
              <div className="text-xs text-white/70 mt-1">per quintal</div>
            </div>
            <div className="rounded-2xl bg-white border border-border p-5">
              <div className="text-[11px] text-foreground-secondary">Price Range</div>
              <div className="text-xl font-display font-extrabold text-foreground mt-1">
                ₹{price.minPrice || '--'} – ₹{price.maxPrice || '--'}
              </div>
              <div className="text-xs text-foreground-secondary mt-1">min – max /qtl</div>
            </div>
            <div className="rounded-2xl bg-white border border-border p-5">
              <div className="text-[11px] text-foreground-secondary">Confidence Score</div>
              <div className="text-3xl font-display font-extrabold text-brand-primary mt-1">
                {price.confidence != null ? `${Math.round(price.confidence * 100)}%` : '--'}
              </div>
              <div className="text-xs text-foreground-secondary mt-1">model accuracy</div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-5 mt-5">
            <Panel title="Revenue Estimator">
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-brand-subtle border border-brand-fresh/30">
                  <div className="text-xs text-foreground-secondary">Estimated Revenue (at predicted price)</div>
                  <div className="text-2xl font-display font-extrabold text-brand-deep mt-1">₹{estimatedRevenue}</div>
                  <div className="text-xs text-foreground-muted mt-1">for {quantity.toLocaleString()} KG</div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-white border border-border">
                    <div className="text-[10px] text-foreground-secondary">Minimum Case</div>
                    <div className="font-mono text-lg font-bold text-foreground">₹{minRevenue}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-border">
                    <div className="text-[10px] text-foreground-secondary">Maximum Case</div>
                    <div className="font-mono text-lg font-bold text-foreground">₹{maxRevenue}</div>
                  </div>
                </div>
              </div>
            </Panel>

            <Panel title="Market Intelligence">
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-xl bg-background-secondary/60">
                  <span className="text-sm text-foreground-secondary">Current Market Price</span>
                  <span className="font-mono font-bold text-brand-deep">₹{price.currentPrice || '--'}/Qtl</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-background-secondary/60">
                  <span className="text-sm text-foreground-secondary">Price Trend</span>
                  <span className={`font-bold px-3 py-1 rounded-full text-xs ${price.priceTrend === 'UP' ? 'bg-green-100 text-green-700' :
                    price.priceTrend === 'DOWN' ? 'bg-red-100 text-red-600' :
                      'bg-gray-100 text-gray-600'
                    }`}>
                    {price.priceTrend === 'UP' ? '↗ Trending Up' : price.priceTrend === 'DOWN' ? '↘ Trending Down' : '→ Stable'}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-background-secondary/60">
                  <span className="text-sm text-foreground-secondary">Best Time to Sell</span>
                  <span className="font-semibold text-brand-primary">
                    {price.priceTrend === 'UP' ? 'Wait 3-5 days' : price.priceTrend === 'DOWN' ? 'Sell now' : 'Monitor daily'}
                  </span>
                </div>
                {price.factors && (
                  <div className="p-3 rounded-xl bg-brand-subtle border border-brand-fresh/30">
                    <div className="text-xs font-semibold text-brand-deep mb-2">Key Factors</div>
                    <div className="text-xs text-foreground-secondary leading-relaxed">{price.factors}</div>
                  </div>
                )}
              </div>
            </Panel>
          </div>

          <Panel title="Recommendation" className="mt-5">
            <div className="flex items-start gap-3">
              <div className="shrink-0 w-10 h-10 rounded-xl bg-brand-fresh/20 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-brand-deep" />
              </div>
              <div>
                <p className="text-sm text-foreground leading-relaxed">
                  Based on current market conditions and historical trends, the fair price for <span className="font-semibold">{crop}</span> in <span className="font-semibold">{region}</span> is estimated at <span className="font-bold text-brand-deep">₹{price.predictedFairPrice ?? price.predictedPrice}/Qtl</span>.
                  {price.priceTrend === 'UP' && ' Market trend is upward — consider holding for better rates.'}
                  {price.priceTrend === 'DOWN' && ' Market trend is downward — consider selling sooner.'}
                  {price.priceTrend === 'STABLE' && ' Market is stable — good time to list at fair price.'}
                </p>
              </div>
            </div>
          </Panel>
        </>
      )}
    </DashboardLayout>
  );
};

// ====================== SCHEMES PAGE (shared) ======================
const schemes_filter = ['All', 'FARMER', 'FPO', 'BUYER', 'STATE', 'CROP'] as const;

const SchemesPage: React.FC<{ role: 'FARMER' | 'FPO' | 'BUYER' | 'ADMIN' }> = ({ role }) => {
  const [schemes, setSchemes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<typeof schemes_filter[number]>('All');
  const [selected, setSelected] = useState<any>(null);

  const loadSchemes = useCallback(async () => {
    setLoading(true);
    setError('');
    const resp = await httpSchemes.getSchemes();
    setLoading(false);
    if (!resp.success) { setError(resp.message); return; }
    // Handle both { schemes: [...] } and direct array responses
    const data = resp.data as any;
    setSchemes(Array.isArray(data) ? data : (data?.schemes || []));
  }, []);

  useEffect(() => { loadSchemes(); }, [loadSchemes]);

  const filtered = schemes.filter((s: any) => filter === 'All' || s.targetRole === filter || s.targetRole === 'ALL');

  return (
    <DashboardLayout role={role.toLowerCase() as any}>
      <h1 className="font-display font-bold text-2xl text-foreground">Government Schemes</h1>
      <p className="text-foreground-secondary text-sm">Agricultural schemes you may be eligible for based on your profile.</p>

      <div className="flex gap-2 mt-4 flex-wrap">
        {schemes_filter.map((s) => <button key={s} onClick={() => setFilter(s)} className={`px-4 py-2 rounded-full text-sm ${filter === s ? 'bg-brand-deep text-white' : 'bg-white border border-border'}`}>{s}</button>)}
      </div>

      {loading && <Loading />}
      {error && <ErrorState message={error} onRetry={loadSchemes} />}

      {!loading && !error && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-5">
          {filtered.length === 0 ? <div className="col-span-full"><Empty text="No schemes for this category." /></div>
            : filtered.map((s: any) => (
              <div key={s.id} className="rounded-2xl border border-border bg-white p-5 flex flex-col">
                <div className="flex items-center justify-between mb-2">
                  <Landmark className="w-4 h-4 text-foreground-secondary" />
                  <span className="text-[11px] font-mono uppercase text-brand-primary bg-brand-fresh/15 px-2 py-0.5 rounded-full">{s.targetRole}</span>
                </div>
                <h3 className="font-display font-bold text-foreground">{s.name}</h3>
                <p className="text-xs text-foreground-secondary mt-1 flex-1">{s.description}</p>
                <div className="mt-3 space-y-1.5 text-xs">
                  <div className="flex justify-between"><span className="text-foreground-secondary">Eligibility</span><span className="font-medium text-foreground">{s.eligibility}</span></div>
                  <div className="text-foreground-secondary">{s.benefits}</div>
                  <div className="flex justify-between"><span className="text-foreground-secondary">Deadline</span><span className="font-mono text-brand-deep">{s.deadline || 'Open'}</span></div>
                </div>
                <Button variant="soft" onClick={() => setSelected(s)} className="mt-4 self-start">View Details <ArrowRight className="w-3.5 h-3.5" /></Button>
              </div>
            ))}
        </div>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected?.name || 'Scheme Details'} maxW="max-w-2xl">
        {selected && (
          <div className="space-y-4">
            <p className="text-sm text-foreground-secondary">{selected.description}</p>
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <div><span className="text-foreground-secondary block text-xs">Eligibility</span><span>{selected.eligibility}</span></div>
              <div><span className="text-foreground-secondary block text-xs">Benefits</span><span>{selected.benefits}</span></div>
              <div><span className="text-foreground-secondary block text-xs">Deadline</span><span className="font-mono">{selected.deadline || 'Open'}</span></div>
              <div><span className="text-foreground-secondary block text-xs">Required Documents</span><span>{selected.requiredDocuments || 'N/A'}</span></div>
            </div>
            {selected.officialSource && <div className="text-xs text-foreground-muted">Source: {selected.officialSource}</div>}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
};

// ====================== AI ASSISTANT PAGE (shared) ======================
const AssistantPage: React.FC<{ role: 'FARMER' | 'FPO' | 'BUYER' }> = ({ role }) => {
  const starters: Record<string, string[]> = {
    FARMER: ['What is today\'s mandi price for my tomato?', 'When should I sell my pomegranate?', 'Which scheme can I apply for?'],
    FPO: ['Which buyer requirements match my pooled stock?', 'Show my member supply this month', 'How do I price a bulk quote?'],
    BUYER: ['Which suppliers can fulfil 500 kg of wheat?', 'Compare quality grades for my last order', 'What is the best price for pomegranate?'],
  };
  const [msgs, setMsgs] = useState<{ role: 'user' | 'ai'; text: string }[]>([{
    role: 'ai',
    text: `Namaste. I can help with ${role === 'FARMER' ? 'your crops, mandi prices and schemes' : role === 'FPO' ? 'member supply, buyer requirements and settlements' : 'supplier matching, orders and procurement spend'}. Ask a question or pick a starter below.`,
  }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!text.trim()) return;
    const userText = text;
    setMsgs((m) => [...m, { role: 'user', text: userText }]);
    setText('');
    setBusy(true);
    const r = await httpAI.assistant(userText, 'en');
    setBusy(false);
    if (r.success) {
      const data = r.data as any;
      setMsgs((m) => [...m, { role: 'ai', text: data.reply || data.response || data.text || 'No response' }]);
    } else {
      setMsgs((m) => [...m, { role: 'ai', text: `Error: ${r.message}. Please check your connection and sign in again.` }]);
    }
  };

  return (
    <DashboardLayout role={role.toLowerCase() as any}>
      <h1 className="font-display font-bold text-2xl text-foreground">AI Assistant</h1>
      <p className="text-foreground-secondary text-sm">Ask about crops, prices, orders, schemes, or any farming question.</p>

      <div className="mt-5 rounded-3xl border border-border bg-white p-5 max-w-3xl">
        <div className="space-y-3 min-h-[200px]">
          {msgs.length === 0 && (
            <div className="text-center text-foreground-secondary text-sm py-6">
              Ask anything about your produce, orders, market prices, government schemes, or general agricultural guidance.
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'gap-2'}`}>
              {m.role === 'ai' && <span className="w-7 h-7 rounded-full bg-brand-fresh/20 grid place-items-center text-brand-deep text-xs shrink-0 mt-0.5">AI</span>}
              <div className={`max-w-md text-sm rounded-2xl px-4 py-2.5 ${m.role === 'user' ? 'bg-brand-deep text-white' : 'bg-background-secondary border border-border text-foreground'}`}>{m.text}</div>
            </div>
          ))}
          {busy && <div className="text-xs text-foreground-muted flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Thinking...</div>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {(starters[role] ?? []).map((q) => (
            <button
              key={q}
              onClick={() => { setText(q); }}
              className="px-3 py-1.5 rounded-full border border-border bg-background-secondary text-xs text-foreground-secondary hover:border-brand-fresh hover:text-brand-deep transition-colors"
            >
              {q}
            </button>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="Ask about your crops, orders, market prices, schemes..."
            className="flex-1 h-12 px-4 rounded-full border border-border bg-white focus:outline-none focus:border-brand-fresh" />
          <Button onClick={send} disabled={busy}><Send className="w-4 h-4" /></Button>
        </div>
      </div>
    </DashboardLayout>
  );
};

// ====================== FARMER ANALYTICS PAGE ======================
const FarmerAnalyticsPage: React.FC = () => {
  // Recompute when the store changes. Reading db.* once on mount raced the
  // backend sync and reported all-zero analytics.
  const { version } = useSystem();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    // Farmer analytics: real data for the signed-in farmer. This used to be
    // pinned to 'F102', which hid every other grower's numbers.
    const { farmerId } = getActorIds('FARMER');
    const produce = db.produce.filter((p) => p.sellerType !== 'FPO' && p.farmerId === farmerId);
    const orders = db.orders.filter((o) => o.sellerType === 'FARMER' && o.sellerId === farmerId);
    setData({
      activeProduce: produce.filter((p) => p.status === 'ACTIVE').length,
      activeOrders: orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status)).length,
      revenue: orders.filter((o) => o.status === 'DELIVERED').reduce((s, o) => s + o.totalAmount, 0),
      deliveredOrders: orders.filter((o) => o.status === 'DELIVERED').length,
    });
    setLoading(false);
  }, [version]);

  if (loading) return <DashboardLayout role="farmer"><Loading text="Loading analytics..." /></DashboardLayout>;
  if (error) return <DashboardLayout role="farmer"><ErrorState message={error} /></DashboardLayout>;
  if (!data) return <DashboardLayout role="farmer"><Empty text="No analytics data available." /></DashboardLayout>;

  return (
    <DashboardLayout role="farmer">
      <h1 className="font-display font-bold text-2xl text-foreground">Analytics</h1>
      <p className="text-foreground-secondary text-sm">Aggregated insights from your farming activity.</p>
      <div className="grid sm:grid-cols-4 gap-4 mt-5">
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.activeProduce ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Active Listings</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.activeOrders ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Active Orders</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">₹{((data.revenue ?? 0) / 100000).toFixed(2)}L</div><div className="text-xs text-foreground-secondary mt-1">Total Revenue</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.deliveredOrders ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Completed Orders</div></div>
      </div>
    </DashboardLayout>
  );
};

// ====================== BUYER MARKETPLACE PAGE ======================
export const BuyerMarketplacePage: React.FC = () => {
  const navigate = useNavigate();
  const ds = useDataService();
  const [listings, setListings] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [cropFilter, setCropFilter] = useState('All');
  const [locFilter, setLocFilter] = useState('All');
  const [qualityFilter, setQualityFilter] = useState('All');
  const [priceMin, setPriceMin] = useState(20);
  const [priceMax, setPriceMax] = useState(80);
  const [tab, setTab] = useState<'browse' | 'saved' | 'alerts'>('browse');
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [qty, setQty] = useState(500);
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [ordering, setOrdering] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState('');
  const [savedItems, setSavedItems] = useState<any[]>([]);
  const [priceAlerts, setPriceAlerts] = useState<any[]>([]);
  const [alertCrop, setAlertCrop] = useState('Tomato');
  const [alertPrice, setAlertPrice] = useState(3000);
  const [alertState, setAlertState] = useState('All');

  // Listings are read from the shared store so what the buyer sees is exactly
  // what farmers/FPOs listed — and what gets reserved when an order is placed.
  // `ds` is intentionally not a dependency: its members are module-level stable.
  const fetchListings = useCallback(async () => {
    setLoading(true);
    setError('');
    const res: any = await ds.getListings({ limit: 100 });
    // The listings endpoint answers with a paginated envelope
    // ({listings, produce, total, page, limit, totalPages}) rather than a bare
    // array, so unwrap it before mapping — calling .map on the envelope throws.
    const payload = res?.data ?? res ?? [];
    const raw: any[] = Array.isArray(payload)
      ? payload
      : (payload.listings ?? payload.produce ?? payload.items ?? []);
    const rows = raw.map((l: any) => ({ ...l, farmerName: l.farmerName ?? l.sellerName ?? l.farmer?.user?.name ?? 'Supplier' }));
    const data = cropFilter !== 'All' ? rows.filter((l) => l.cropName === cropFilter) : rows;
    setListings(data);
    setTotal(data.length);
    setLoading(false);
  }, [cropFilter]);

  useEffect(() => { fetchListings(); }, [fetchListings]);

  const filtered = listings.filter((l: any) => {
    const q = search.trim().toLowerCase();
    const textMatch = !q ||
      l.cropName?.toLowerCase().includes(q) ||
      (l.farmerName || '').toLowerCase().includes(q) ||
      (l.location || '').toLowerCase().includes(q);
    const cropMatch = cropFilter === 'All' || l.cropName === cropFilter;
    const locMatch = locFilter === 'All' || (l.location || '').toString().toLowerCase().includes(locFilter.toLowerCase());
    const gradeMatch = qualityFilter === 'All' || (l.qualityGrade || '') === qualityFilter;
    // The price slider is quoted per quintal, but listings can be priced per kg
    // (e.g. ₹32/kg tomato). Comparing those raw numbers against the quintal
    // range hid every per-kg listing from the grid, so normalise first.
    const pricePerQuintal = String(l.unit ?? '').toLowerCase() === 'kg'
      ? l.expectedPrice * 45
      : l.expectedPrice;
    const priceMatch = pricePerQuintal >= priceMin * 45 && pricePerQuintal <= priceMax * 45;
    return textMatch && locMatch && gradeMatch && cropMatch && priceMatch;
  });

  const toggleSaved = (item: any) => {
    setSavedItems((prev) => {
      const exists = prev.find((s) => s.id === item.id);
      if (exists) return prev.filter((s) => s.id !== item.id);
      return [...prev, item];
    });
  };

  // Check-all selection over the browsed listings. `filtered` is the array the
  // grid renders, so passing it as `ids` makes "select all" cover exactly what
  // the buyer can see; `allIds` (the unfiltered page) keeps picks alive when a
  // filter narrows the grid, which the readout then reports as "outside the
  // current filter".
  const listingIds = useMemo(() => filtered.map((l: any) => l.id), [filtered]);
  const allListingIds = useMemo(() => listings.map((l: any) => l.id), [listings]);
  const selection = useSelection({ ids: listingIds, allIds: allListingIds });
  const [bulkNotice, setBulkNotice] = useState('');

  const selectedListings = useMemo(
    () => listings.filter((l: any) => selection.selectedSet.has(l.id)),
    [listings, selection.selectedSet],
  );

  const clearListingSelection = () => selection.clear();

  const bulkSaveListings = () => {
    setSavedItems((prev) => {
      const next = [...prev];
      for (const l of selectedListings) {
        if (!next.find((s) => s.id === l.id)) next.push(l);
      }
      return next;
    });
    setBulkNotice(`Saved ${selectedListings.length} listing${selectedListings.length === 1 ? '' : 's'} to your shortlist.`);
    clearListingSelection();
  };

  const bulkRequestQuotes = () => {
    setBulkNotice(`Quote requests sent to ${selectedListings.length} seller${selectedListings.length === 1 ? '' : 's'}.`);
    clearListingSelection();
  };

  // Real transaction: reserves stock on the listing, creates the order + escrow
  // payment in the shared store and notifies the seller, so the new order shows
  // up on the farmer/FPO order screens right away.
  const placeOrder = async () => {
    if (!selectedItem || qty <= 0) return;
    if (!deliveryLocation.trim()) { setError('Please enter a delivery location.'); return; }
    setOrdering(true);
    setError('');
    const res: any = await ds.placeOrder({
      // No buyerId: the server derives the Buyer row from the authenticated
      // session. `getActorIds('BUYER').buyerId` is a *user* id, but Order.buyerId
      // is a foreign key to Buyer.id — sending it made order creation fail with
      // a foreign-key violation.
      produceId: selectedItem.id,
      quantity: qty,
      deliveryLocation,
    });
    setOrdering(false);
    if (!res || res.error) { setError(res?.error ?? 'Could not place the order.'); return; }
    const placed = res.data ?? res;
    setOrderSuccess(`Order placed! Order ID: ${placed?.orderNumber ?? placed?.id ?? ''}`);
    await syncNow();
    await fetchListings();
    setTimeout(() => { setSelectedItem(null); setOrderSuccess(''); }, 3000);
  };

  return (
    <DashboardLayout role="buyer">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-foreground">Marketplace</h1>
          <p className="text-foreground-secondary text-sm mt-1">Discover and procure fresh produce directly from verified farmers.</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="primary" onClick={() => navigate('/buyer/suppliers')}><Users className="w-4 h-4" /> Find Suppliers</Button>
          <Button variant="ghost" onClick={() => setTab('browse')}><Package className="w-4 h-4" /> Browse Produce</Button>
          <Button variant="ghost" onClick={() => setTab('alerts')}><Bell className="w-4 h-4" /> Price Alerts</Button>
        </div>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        {[
          { label: 'Available Listings', value: String(total), icon: Package },
          { label: 'Active RFQs', value: '8', icon: FileText },
          { label: 'Avg. Market Price', value: '₹3,215/q', icon: TrendingUp },
          { label: 'Potential Savings', value: '₹0.4L', icon: DollarSign },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="rounded-2xl border border-border bg-white p-4 shadow-card">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-foreground-secondary mb-1">{s.label}</div>
                  <div className="font-display font-bold text-xl text-foreground">{s.value}</div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-brand-subtle text-brand-deep grid place-items-center">
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex gap-2 mt-6 flex-wrap">
        {([['browse', 'Browse'], ['saved', `Saved (${savedItems.length})`], ['alerts', `Price Alerts (${priceAlerts.length})`]] as const).map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)} className={`px-5 py-2.5 rounded-full text-sm font-semibold transition-colors ${tab === t ? 'bg-brand-deep text-white' : 'bg-white border border-border text-foreground hover:bg-background-secondary'}`}>{label}</button>
        ))}
      </div>

      {tab === 'browse' && (
        <>
          <div className="flex flex-wrap items-center gap-2.5 mt-4">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground-muted" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search crops, farmers, locations..."
                className="w-full h-10 pl-10 pr-4 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh" />
            </div>
            <select value={cropFilter} onChange={(e) => setCropFilter(e.target.value)} className="h-10 px-3 rounded-xl border border-border bg-white text-sm">
              {['All', ...crops].map((c) => <option key={c}>{c}</option>)}
            </select>
            <select value={locFilter} onChange={(e) => setLocFilter(e.target.value)} className="h-10 px-3 rounded-xl border border-border bg-white text-sm">
              {['All', 'Solapur', 'Sangli', 'Nashik', 'Nagpur'].map((l) => <option key={l}>{l === 'All' ? 'All locations' : l}</option>)}
            </select>
            <select value={qualityFilter} onChange={(e) => setQualityFilter(e.target.value)} className="h-10 px-3 rounded-xl border border-border bg-white text-sm">
              {['All', 'A+', 'A', 'B+', 'B', 'C'].map((q) => <option key={q} value={q}>{q === 'All' ? 'Any grade' : `Grade ${q}`}</option>)}
            </select>
            <div className="flex items-center gap-2 px-3 h-10 rounded-xl border border-border bg-white shrink-0">
              <SlidersHorizontal className="w-4 h-4 text-foreground-muted" />
              <span className="text-xs text-foreground-secondary whitespace-nowrap">₹{(priceMin * 45).toLocaleString()}–₹{(priceMax * 45).toLocaleString()}</span>
              <input type="range" min={10} max={100} value={priceMin} onChange={(e) => setPriceMin(+e.target.value)} className="w-20" />
              <input type="range" min={10} max={100} value={priceMax} onChange={(e) => setPriceMax(+e.target.value)} className="w-20" />
            </div>
          </div>

          {loading && <Loading text="Loading marketplace..." />}
          {error && <ErrorState message={error} onRetry={fetchListings} />}

          {!loading && !error && (
            <>
              {/* Check-all toolbar */}
              <div className="flex flex-wrap items-center gap-3 mt-4">
                <CheckAllCheckbox
                  summary={selection.summary}
                  onToggleAll={selection.toggleAll}
                  noun="listings"
                  testId="marketplace-check-all"
                />
                <span className="text-xs text-foreground-muted font-mono" data-testid="marketplace-rowcount">
                  {filtered.length} of {listings.length} listings shown
                </span>
              </div>

              <CheckAllStatus
                summary={selection.summary}
                selectedIds={selection.selected}
                idPrefix="marketplace-check-all"
              />

              <CheckAllBar
                summary={selection.summary}
                noun="listing"
                onClear={clearListingSelection}
                onInvert={selection.invert}
                idPrefix="marketplace-check-all"
                actions={
                  <>
                    <button
                      onClick={bulkRequestQuotes}
                      className="h-8 px-3 rounded-lg border border-border bg-white text-xs font-medium text-foreground hover:border-brand-fresh"
                      data-testid="marketplace-bulk-quote"
                    >
                      Request quotes
                    </button>
                    <button
                      onClick={bulkSaveListings}
                      className="h-8 px-3 rounded-lg bg-brand-deep text-white text-xs font-medium hover:bg-background-darkForest"
                      data-testid="marketplace-bulk-save"
                    >
                      Save to shortlist
                    </button>
                  </>
                }
              />

              {bulkNotice && (
                <div
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 mt-3"
                  data-testid="marketplace-bulk-notice"
                >
                  {bulkNotice}
                </div>
              )}

              <div className="text-xs text-foreground-muted mt-2">{total} listing{total !== 1 ? 's' : ''} available</div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
                {filtered.length === 0 ? <div className="col-span-full"><Empty text="No produce available matching your criteria." /></div>
                  : filtered.map((l: any) => (
                    <div
                      key={l.id}
                      data-testid="marketplace-card"
                      data-row-id={l.id}
                      data-checked={selection.selectedSet.has(l.id) ? 'true' : 'false'}
                      className={`rounded-2xl border bg-white overflow-hidden ${
                        selection.selectedSet.has(l.id) ? 'border-brand-deep ring-1 ring-brand-deep/30' : 'border-border'
                      }`}
                    >
                      <div className="aspect-[16/10] bg-brand-light relative">
                        {imagesFor(l)[0] && <img src={imagesFor(l)[0]} alt={l.cropName} className="w-full h-full object-cover" />}
                        <div className="absolute top-2 right-2 flex items-center gap-1.5">
                          <div className="w-7 h-7 rounded-full bg-white/95 flex items-center justify-center shadow">
                            <Checkbox
                              checked={selection.selectedSet.has(l.id)}
                              onChange={() => selection.toggle(l.id)}
                              label={`Select ${l.cropName} from ${l.farmerName ?? 'seller'}`}
                              testId={`marketplace-check-${l.id}`}
                            />
                          </div>
                          <button onClick={(e) => { e.stopPropagation(); toggleSaved(l); }} className="w-7 h-7 rounded-full bg-white/90 flex items-center justify-center hover:bg-white transition-colors shadow">
                            <Star className={`w-3.5 h-3.5 ${savedItems.find((s) => s.id === l.id) ? 'fill-amber-400 text-amber-400' : 'text-foreground-muted'}`} />
                          </button>
                        </div>
                      </div>
                      <div className="p-4">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="font-semibold text-foreground">{l.cropName}{l.variety ? ` (${l.variety})` : ''}</div>
                            <div className="text-xs text-foreground-secondary">
                              {l.fpoName ? `${l.fpoName} · ` : ''}{l.farmerName} · {l.farmLocation || l.location}
                            </div>
                            <div className="flex items-center gap-1.5 mt-1">
                              <div className="flex items-center gap-0.5">
                                {[1, 2, 3, 4, 5].map((s) => (
                                  <div key={s} className={`w-3 h-3 rounded-full ${s <= (l.rating || 4) ? 'bg-brand-fresh' : 'bg-border'}`} />
                                ))}
                              </div>
                              <span className="text-[10px] text-foreground-muted">({l.reviewCount || 0})</span>
                              {l.latestCertificate && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold border border-emerald-200">
                                  Certified
                                </span>
                              )}
                            </div>
                          </div>
                          {l.qualityGrade && <span className="px-2 py-0.5 rounded-full bg-brand-fresh/15 text-brand-primary text-[11px] font-bold">Grade {l.qualityGrade}</span>}
                        </div>
                        <div className="mt-3 space-y-1 text-xs text-foreground-secondary">
                          <div className="flex justify-between">
                            <span>Available:</span>
                            <span className="font-mono font-semibold">
                              {Number(l.availableQuantity || 0).toLocaleString('en-IN')} {l.unit || 'qtl'}
                              {String(l.unit || 'qtl').toLowerCase() !== 'kg' ? ` (${Math.round(Number(l.availableQuantity || 0) * listingKgFactor(l.unit)).toLocaleString('en-IN')} kg)` : ''}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Price:</span>
                            <span className="font-mono text-brand-deep font-semibold">
                              ₹{Number(l.expectedPrice || 0).toLocaleString('en-IN')}/{l.unit || 'qtl'}
                            </span>
                          </div>
                          <div className="flex justify-between"><span>Harvest:</span><span>{l.harvestDate ? new Date(l.harvestDate).toLocaleDateString() : 'N/A'}</span></div>
                        </div>
                        <Button onClick={() => { setSelectedItem(l); setQty(Math.min(String(l.unit || 'qtl').toLowerCase() === 'kg' ? 500 : 10, l.availableQuantity)); }} className="mt-3 w-full" variant="lime">
                          <ShoppingBag className="w-3.5 h-3.5" /> Buy Now
                        </Button>
                      </div>
                    </div>
                  ))}
              </div>
            </>
          )}
        </>
      )}

      {tab === 'saved' && (
        <div className="mt-4">
          {savedItems.length === 0 ? (
            <Empty text="No saved items. Browse the marketplace and tap the star to save items." />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedItems.map((l: any) => (
                <div key={l.id} className="rounded-2xl border border-border bg-white overflow-hidden">
                  <div className="aspect-[16/10] bg-brand-light relative">
                    {imagesFor(l)[0] && <img src={imagesFor(l)[0]} alt={l.cropName} className="w-full h-full object-cover" />}
                    <button onClick={() => toggleSaved(l)} className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/90 flex items-center justify-center">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    </button>
                    {l.priceDrop && <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold">Price Drop!</div>}
                  </div>
                  <div className="p-4">
                    <div className="font-semibold text-foreground">{l.cropName}</div>
                    <div className="text-xs text-foreground-secondary">{l.farmerName} · Grade {l.qualityGrade || 'N/A'}</div>
                    <div className="flex items-center justify-between mt-2">
                      <div>
                        <span className="font-mono text-brand-deep font-bold">₹{l.expectedPrice}/Qtl</span>
                        {l.originalPrice && <span className="ml-2 text-[11px] text-foreground-muted line-through">₹{l.originalPrice}</span>}
                      </div>
                    </div>
                    <Button onClick={() => { setSelectedItem(l); setQty(Math.min(500, l.availableQuantity)); }} className="mt-3 w-full" variant="lime">
                      <ShoppingBag className="w-3.5 h-3.5" /> Buy Now
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'alerts' && (
        <div className="mt-4 space-y-5">
          <Panel title="Set Price Alert">
            <div className="grid sm:grid-cols-4 gap-3">
              <Field label="Crop">
                <select value={alertCrop} onChange={(e) => setAlertCrop(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
                  {crops.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Alert Price (₹/Qtl)">
                <input type="number" value={alertPrice} onChange={(e) => setAlertPrice(+e.target.value)} className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
              </Field>
              <Field label="State">
                <select value={alertState} onChange={(e) => setAlertState(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
                  <option value="All">All States</option>
                  {states.map((s) => <option key={s}>{s}</option>)}
                </select>
              </Field>
              <div className="flex items-end">
                <Button className="w-full" variant="lime" onClick={() => { setPriceAlerts((prev) => [...prev, { id: Date.now(), crop: alertCrop, price: alertPrice, state: alertState }]); }}>
                  <Bell className="w-4 h-4" /> Set Alert
                </Button>
              </div>
            </div>
          </Panel>
          <Panel title="Active Alerts">
            {priceAlerts.length === 0 ? <Empty text="No price alerts set. Create one above." />
              : (
                <div className="space-y-2">
                  {priceAlerts.map((a: any) => (
                    <div key={a.id} className="flex items-center justify-between p-3 rounded-xl border border-border bg-white">
                      <div>
                        <span className="font-semibold text-foreground">{a.crop}</span>
                        <span className="mx-2 text-foreground-muted">·</span>
                        <span className="font-mono text-brand-deep font-semibold">₹{a.price}/Qtl</span>
                        <span className="mx-2 text-foreground-muted">·</span>
                        <span className="text-xs text-foreground-muted">{a.state}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold">Watching</span>
                        <button onClick={() => setPriceAlerts((prev) => prev.filter((p) => p.id !== a.id))} className="text-red-400 hover:text-red-600">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
          </Panel>
        </div>
      )}

      <Modal open={!!selectedItem} onClose={() => setSelectedItem(null)} title="Place Order" maxW="max-w-md">
        {selectedItem && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-brand-subtle border border-brand-fresh/30">
              <div className="font-semibold">{selectedItem.cropName}</div>
              <div className="text-xs text-foreground-secondary mt-1">
                {selectedItem.fpoName ? `${selectedItem.fpoName} · ` : ''}{selectedItem.farmerName} · {selectedItem.farmLocation || selectedItem.location}<br />
                Available: {Number(selectedItem.availableQuantity || 0).toLocaleString('en-IN')} {selectedItem.unit || 'qtl'} · ₹{Number(selectedItem.expectedPrice || 0).toLocaleString('en-IN')}/{selectedItem.unit || 'qtl'}
              </div>
            </div>
            <Field label={`Order Quantity (${selectedItem.unit || 'qtl'})`}>
              <input type="number" value={qty} onChange={(e) => setQty(Math.min(selectedItem.availableQuantity, Math.max(1, +e.target.value)))} min={1} max={selectedItem.availableQuantity} step={1}
                className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
            </Field>
            <Field label="Delivery Location">
              <input value={deliveryLocation} onChange={(e) => setDeliveryLocation(e.target.value)} placeholder="e.g. Mumbai, Maharashtra"
                className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
            </Field>
            <div className="flex justify-between font-semibold text-sm">
              <span>Total Value</span>
              <span className="font-mono text-brand-deep">₹{((qty / 100) * (selectedItem.expectedPrice || 0)).toLocaleString()}</span>
            </div>
            {orderSuccess && <div className="text-green-600 text-sm font-semibold">{orderSuccess}</div>}
            {error && <div className="text-red-500 text-sm">{error}</div>}
            <Button onClick={placeOrder} loading={ordering} className="w-full" variant="lime">
              Confirm Order
            </Button>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
};

// ====================== BUYER ORDERS PAGE ======================
const BuyerOrdersPage: React.FC = () => {
  const { version } = useSystem();
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Load orders from the store, scoped to the current buyer.
  const orders = useMemo(() => {
    const actor = getActorIds('BUYER');
    if (!actor.buyerId) return [];
    let data = db.orders.filter((o) => o.buyerId === actor.buyerId);
    if (statusFilter !== 'All') data = data.filter((o) => o.status === statusFilter);
    return data.map((o) => ({
      ...decorateOrder(o),
      items: o.items.map((it) => ({ ...it, produce: { cropName: resolveCropName(it) } })),
      payment: db.payments.find((p) => p.orderId === o.id),
      shipment: db.shipments.find((s) => s.orderId === o.id),
    }));
  }, [statusFilter, version]);

  const handleAction = async (id: string, action: string) => {
    setActionLoading(id);
    setError('');
    try {
      if (action === 'cancel') {
        await httpOrders.cancelOrder(id);
      } else if (action === 'pay') {
        // Charge the buyer and lock the funds in escrow.
        const res: any = await httpOrders.payOrder(id, 'UPI');
        if (res && res.success === false) throw new Error(res.message || 'Payment failed');
      } else if (action === 'confirm') {
        // Buyer confirms receipt — releases escrow to the seller.
        await httpOrders.confirmDelivery(id);
      }
      // Re-read from the backend so the row shows the authoritative status.
      await syncNow();
    } catch (e: any) {
      setError(e?.message || 'Could not update the order.');
    }
    setActionLoading(null);
  };

  return (
    <DashboardLayout role="buyer">
      <h1 className="font-display font-bold text-2xl text-foreground">My Orders</h1>
      <p className="text-foreground-secondary text-sm">Track and manage your procurement orders.</p>

      <div className="flex gap-2 mt-4 flex-wrap">
        {['All', 'PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELLED'].map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)} className={`px-4 py-2 rounded-full text-sm ${statusFilter === s ? 'bg-brand-deep text-white' : 'bg-white border border-border'}`}>{s}</button>
        ))}
      </div>

      {error && <ErrorState message={error} onRetry={() => setError('')} />}

      {!error && (
        <div className="space-y-3 mt-5">
          {orders.length === 0 ? <Empty text="No orders found." />
            : orders.map((o: any) => (
              <div key={o.id} className="rounded-2xl border border-border bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-mono font-semibold text-brand-deep text-sm">{o.orderNumber ?? o.id}
                    <span className="ml-2"><StatusBadge status={o.status} /></span>
                  </div>
                  <div className="text-sm text-foreground mt-1">
                    {o.items?.map((it: any) => `${it.quantity} KG ${it.produce?.cropName || 'Unknown'}`).join(', ')}
                  </div>
                  <div className="text-[11px] text-foreground-muted mt-0.5">
                    Seller: {o.seller?.name || 'N/A'} · {o.deliveryLocation} · ₹{o.totalAmount?.toLocaleString()}
                  </div>
                  {o.shipment && (
                    <div className="text-[11px] mt-0.5"><StatusBadge status={o.shipment.status} /> shipment</div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {o.status === 'DELIVERED' && (
                    <Button variant="lime" onClick={() => handleAction(o.id, 'confirm')} disabled={actionLoading === o.id} loading={actionLoading === o.id}>
                      <Check className="w-3.5 h-3.5" /> Confirm Delivery
                    </Button>
                  )}
                  {/* Pay from where the buyer actually sees the order. The
                      Payments screen only lists rows the server has raised, so
                      this is the reliable entry point for settling an order. */}
                  {!['DELIVERED', 'COMPLETED', 'CANCELLED'].includes(o.status)
                    && o.payment?.status !== 'COMPLETED'
                    && o.payment?.status !== 'ESCROW' && (
                    <Button variant="lime" onClick={() => handleAction(o.id, 'pay')} disabled={actionLoading === o.id} loading={actionLoading === o.id}>
                      <CreditCard className="w-3.5 h-3.5" /> Pay Now
                    </Button>
                  )}
                  {['PENDING', 'CONFIRMED'].includes(o.status) && (
                    <Button variant="danger" onClick={() => handleAction(o.id, 'cancel')} disabled={actionLoading === o.id}>
                      <X className="w-3.5 h-3.5" /> Cancel
                    </Button>
                  )}
                </div>
              </div>
            ))}
        </div>
      )}
    </DashboardLayout>
  );
};

// ====================== BUYER SUPPLIERS PAGE ======================
const BuyerSuppliersPage: React.FC = () => {
  const { version } = useSystem();
  const [tab, setTab] = useState<'all' | 'top' | 'preferred'>('all');
  const [preferred, setPreferred] = useState<string[]>([]);

  // Suppliers are the farmers and FPOs actually listing produce in the shared
  // store, scored on the real quality grades attached to their listings.
  const suppliers = useMemo(() => {
    const map = new Map<string, any>();
    db.produce.filter((p) => p.status === 'ACTIVE').forEach((p) => {
      const id = p.sellerType === 'FPO' && p.fpoId ? p.fpoId : p.farmerId;
      const name =
        p.sellerType === 'FPO'
          ? db.fpos.find((f) => f.id === p.fpoId)?.name ?? 'FPO'
          : resolveSellerName(p.farmerId, 'FARMER');
      const cur = map.get(id) ?? {
        id,
        name,
        type: p.sellerType,
        location: '',
        crops: new Set<string>(),
        activeListings: 0,
        qualityScores: [] as number[],
      };
      cur.crops.add(p.cropName);
      cur.activeListings += 1;
      cur.location = cur.location || (p.sellerType === 'FPO'
        ? db.fpos.find((f) => f.id === p.fpoId)?.location ?? ''
        : resolveSellerLocation(p.farmerId, 'FARMER'));
      if (typeof p.qualityScore === 'number') cur.qualityScores.push(p.qualityScore);
      map.set(id, cur);
    });
    return [...map.values()].map((s) => ({
      ...s,
      crops: [...s.crops],
      avgQuality: s.qualityScores.length
        ? s.qualityScores.reduce((a: number, b: number) => a + b, 0) / s.qualityScores.length / 100
        : null,
    }));
  }, [version]);

  const topSuppliers = [...suppliers].sort((a, b) => (b.avgQuality || 0) - (a.avgQuality || 0)).slice(0, 5);
  const preferredSuppliers = suppliers.filter((s: any) => preferred.includes(s.id));

  const togglePreferred = (id: string) => {
    setPreferred((prev) => prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]);
  };

  return (
    <DashboardLayout role="buyer">
      <div className="flex items-end justify-between">
        <div><h1 className="font-display font-bold text-2xl text-foreground">Suppliers</h1><p className="text-foreground-secondary text-sm">Manage supplier relationships, ratings, and preferred vendor lists.</p></div>
      </div>

      <div className="grid grid-cols-3 gap-3 mt-5">
        <div className="rounded-2xl bg-white border border-border p-5">
          <div className="text-2xl font-display font-extrabold text-brand-deep">{suppliers.length}</div>
          <div className="text-xs text-foreground-secondary mt-1">Total Suppliers</div>
        </div>
        <div className="rounded-2xl bg-white border border-border p-5">
          <div className="text-2xl font-display font-extrabold text-brand-deep">{topSuppliers.length}</div>
          <div className="text-xs text-foreground-secondary mt-1">Top Rated</div>
        </div>
        <div className="rounded-2xl bg-white border border-border p-5">
          <div className="text-2xl font-display font-extrabold text-brand-deep">{preferred.length}</div>
          <div className="text-xs text-foreground-secondary mt-1">Preferred Vendors</div>
        </div>
      </div>

      <div className="flex gap-2 mt-5">
        {([['all', 'All Suppliers'], ['top', 'Top Rated'], ['preferred', 'Preferred']] as const).map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)} className={`px-5 py-2.5 rounded-full text-sm font-semibold transition-colors ${tab === t ? 'bg-brand-deep text-white' : 'bg-white border border-border text-foreground hover:bg-background-secondary'}`}>{label}</button>
        ))}
      </div>

      {tab === 'all' && (
        <div className="mt-5 rounded-2xl border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-foreground-muted border-b border-border bg-background-secondary/40">
                <th className="py-3 px-4">Name</th><th className="py-3 px-4">Location</th><th className="py-3 px-4">Crops</th><th className="py-3 px-4">Quality</th><th className="py-3 px-4">Listings</th><th className="py-3 px-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {suppliers.length === 0 ? <tr><td colSpan={6} className="py-6 text-center text-foreground-secondary">No active suppliers right now.</td></tr>
                : suppliers.map((s: any) => (
                  <tr key={s.id} className="hover:bg-background-secondary/30 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-medium text-foreground">{s.name}</div>
                      <div className="flex items-center gap-1 mt-0.5">
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((st) => (
                            <div key={st} className={`w-3 h-3 rounded-full ${st <= Math.round(s.avgQuality * 5 || 4) ? 'bg-brand-fresh' : 'bg-border'}`} />
                          ))}
                        </div>
                        <span className="text-[10px] text-foreground-muted">{s.avgQuality ? `${Math.round(s.avgQuality * 100)}%` : 'Ungraded'}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-foreground-secondary text-xs">{s.location || 'N/A'}</td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {s.crops.slice(0, 3).map((c: string) => (
                          <span key={c} className="px-2 py-0.5 rounded-full bg-brand-fresh/15 text-brand-primary text-[10px] font-bold">{c}</span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      {s.avgQuality ? <span className="text-brand-deep font-semibold">{Math.round(s.avgQuality * 100)}%</span> : <span className="text-foreground-muted">--</span>}
                    </td>
                    <td className="py-3 px-4 font-mono">{s.activeListings || 0}</td>
                    <td className="py-3 px-4">
                      <div className="flex gap-2">
                        <Button variant="ghost" className="text-xs py-1.5"><Eye className="w-3 h-3" /> View</Button>
                        <button onClick={() => togglePreferred(s.id)} className={`px-2 py-1 rounded-full text-xs font-semibold transition-colors ${preferred.includes(s.id) ? 'bg-brand-fresh/20 text-brand-deep' : 'bg-background-secondary text-foreground-muted hover:bg-brand-fresh/10'}`}>
                          {preferred.includes(s.id) ? '★ Preferred' : '+ Preferred'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'top' && (
        <div className="mt-5 space-y-3">
          {topSuppliers.length === 0 ? <Empty text="No suppliers to rank yet." />
            : topSuppliers.map((s: any, i: number) => (
              <div key={s.id} className="rounded-2xl border border-border bg-white p-4 flex items-center gap-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${i === 0 ? 'bg-amber-100 text-amber-700' : i === 1 ? 'bg-gray-100 text-gray-600' : i === 2 ? 'bg-orange-100 text-orange-700' : 'bg-background-secondary text-foreground-muted'}`}>
                  #{i + 1}
                </div>
                <div className="flex-1">
                  <div className="font-semibold text-foreground">{s.name}</div>
                  <div className="text-xs text-foreground-secondary mt-0.5">{s.location} · {s.crops.slice(0, 3).join(', ')}</div>
                </div>
                <div className="text-center">
                  <div className="text-xl font-display font-extrabold text-brand-deep">{s.avgQuality ? `${Math.round(s.avgQuality * 100)}%` : '--'}</div>
                  <div className="text-[10px] text-foreground-muted">Quality Score</div>
                </div>
                <div className="text-center">
                  <div className="text-xl font-display font-extrabold">{s.activeListings || 0}</div>
                  <div className="text-[10px] text-foreground-muted">Listings</div>
                </div>
                <Button variant="lime" className="text-xs py-1.5"><ShoppingBag className="w-3 h-3" /> Order</Button>
              </div>
            ))}
        </div>
      )}

      {tab === 'preferred' && (
        <div className="mt-5">
          {preferredSuppliers.length === 0 ? (
            <Empty text="No preferred vendors set. Mark suppliers as preferred from the All Suppliers tab." />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {preferredSuppliers.map((s: any) => (
                <div key={s.id} className="rounded-2xl border border-brand-fresh/30 bg-brand-subtle/50 p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-semibold text-foreground">{s.name}</div>
                      <div className="text-xs text-foreground-secondary mt-0.5">{s.location}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-brand-fresh/15 text-brand-primary text-[11px] font-bold">★ Preferred</span>
                  </div>
                  <div className="flex items-center gap-1 mt-2">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((st) => (
                        <div key={st} className={`w-3 h-3 rounded-full ${st <= Math.round(s.avgQuality * 5 || 4) ? 'bg-brand-fresh' : 'bg-border'}`} />
                      ))}
                    </div>
                    <span className="text-[10px] text-foreground-muted">{s.avgQuality ? `${Math.round(s.avgQuality * 100)}%` : 'Ungraded'}</span>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <Button variant="lime" className="flex-1 text-xs py-2"><ShoppingBag className="w-3 h-3" /> Order</Button>
                    <Button variant="ghost" className="text-xs py-2"><Eye className="w-3 h-3" /> Profile</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
};

// ====================== BUYER ANALYTICS PAGE ======================
const BuyerAnalyticsPage: React.FC = () => {
  // Recompute when the store changes (same race as the farmer analytics page).
  const { version } = useSystem();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    // Buyer analytics derive from the signed-in buyer's real order book, so the
    // numbers match what the rest of the buyer module shows.
    const { buyerId } = getActorIds('BUYER');
    const orders = db.orders.filter((o) => o.buyerId === buyerId);
    const completed = orders.filter((o) => ['DELIVERED', 'COMPLETED'].includes(o.status));
    const inProgress = orders.filter((o) => !['DELIVERED', 'COMPLETED', 'CANCELLED'].includes(o.status));
    const spending = completed.reduce((s, o) => s + o.totalAmount, 0);
    setData({
      totalOrders: orders.length,
      pendingOrders: inProgress.length,
      completedOrders: completed.length,
      totalSpending: spending,
      avgOrderValue: completed.length ? Math.round(spending / completed.length) : 0,
    });
    setLoading(false);
  }, [version]);

  if (loading) return <DashboardLayout role="buyer"><Loading text="Loading analytics..." /></DashboardLayout>;
  if (error) return <DashboardLayout role="buyer"><ErrorState message={error} /></DashboardLayout>;
  if (!data) return <DashboardLayout role="buyer"><Empty text="No data available." /></DashboardLayout>;

  return (
    <DashboardLayout role="buyer">
      <h1 className="font-display font-bold text-2xl text-foreground">Analytics</h1>
      <p className="text-foreground-secondary text-sm">Your procurement insights and spending summary.</p>
      <div className="grid sm:grid-cols-4 gap-4 mt-5">
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.totalOrders ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Total Orders</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-amber-600">{data.pendingOrders ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">In Progress</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-green-600">{data.completedOrders ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Completed</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">₹{((data.totalSpending ?? 0) / 100000).toFixed(2)}L</div><div className="text-xs text-foreground-secondary mt-1">Total Spent</div></div>
      </div>
    </DashboardLayout>
  );
};

// ====================== FPO DASHBOARD PAGE ======================
const FpoDashboardPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    httpFpo.getAnalytics().then((r) => {
      setLoading(false);
      if (r.success) setData(r.data);
      else setError(r.message);
    });
  }, []);

  if (loading) return <DashboardLayout role="fpo"><Loading text="Loading FPO dashboard..." /></DashboardLayout>;
  if (error) return <DashboardLayout role="fpo"><ErrorState message={error} /></DashboardLayout>;
  if (!data) return <DashboardLayout role="fpo"><Empty text="No data available." /></DashboardLayout>;

  return (
    <DashboardLayout role="fpo">
      <h1 className="font-display font-bold text-2xl text-foreground">FPO Dashboard</h1>
      <p className="text-foreground-secondary text-sm">Aggregate produce from farmers and fulfil buyer orders.</p>
      <div className="grid sm:grid-cols-4 gap-4 mt-5">
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.totalFarmers ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Member Farmers</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.totalInventory ?? 0} KG</div><div className="text-xs text-foreground-secondary mt-1">Total Inventory</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.activeOrders ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Active Orders</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">₹{((data.totalRevenue ?? 0) / 100000).toFixed(2)}L</div><div className="text-xs text-foreground-secondary mt-1">Total Revenue</div></div>
      </div>
      {data.inventoryByCrop?.length > 0 && (
        <Panel title="Inventory by Crop" className="mt-5">
          <div className="space-y-3">
            {data.inventoryByCrop.map((i: any) => (
              <div key={i.cropName} className="flex items-center gap-3">
                <div className="w-28 text-sm text-foreground-secondary">{i.cropName}</div>
                <div className="flex-1 h-2 bg-background-secondary rounded-full overflow-hidden">
                  <div className="h-full bg-brand-fresh rounded-full" style={{ width: `${Math.min(100, (i.available / Math.max(1, data.totalInventory)) * 100)}%` }} />
                </div>
                <div className="w-20 text-right font-mono text-sm text-foreground">{i.available} KG</div>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </DashboardLayout>
  );
};

// ====================== FPO FARMERS PAGE ======================
const FpoFarmersPage: React.FC = () => {
  const { version } = useSystem();
  const [addCode, setAddCode] = useState('');
  const [notice, setNotice] = useState('');

  const fpoId = getActorIds('FPO').fpoId;

  // Membership roster is read from the store, so adding or removing a member
  // immediately changes what the FPO can aggregate.
  const farmers = useMemo(() => {
    if (!fpoId) return [] as any[];
    return db.fpoFarmers
      .filter((m) => m.fpoId === fpoId)
      .map((m) => db.farmers.find((f) => f.id === m.farmerId))
      .filter(Boolean)
      .map((profile: any) => {
        const produce = db.produce.filter((p) => p.farmerId === profile.id && p.status === 'ACTIVE');
        return {
          id: profile.id,
          code: profile.code,
          name: db.users.find((u) => u.id === profile.userId)?.name ?? profile.code,
          village: profile.village,
          district: profile.district,
          verification: profile.verificationStatus,
          produce,
        };
      });
  }, [fpoId, version]);

  const addFarmer = () => {
    const code = addCode.trim();
    if (!code) return;
    const profile = db.farmers.find((f) => f.code.toLowerCase() === code.toLowerCase());
    if (!profile) { setNotice(`No farmer found with code "${code}".`); return; }
    if (db.fpoFarmers.some((m) => m.fpoId === fpoId && m.farmerId === profile.id)) {
      setNotice(`${profile.code} is already a member.`);
      return;
    }
    db.fpoFarmers.push({ fpoId, farmerId: profile.id });
    setAddCode('');
    setNotice(`${profile.code} added to your roster.`);
    emit();
  };

  const removeFarmer = (id: string) => {
    const idx = db.fpoFarmers.findIndex((m) => m.fpoId === fpoId && m.farmerId === id);
    if (idx >= 0) db.fpoFarmers.splice(idx, 1);
    setNotice('Farmer removed from your roster.');
    emit();
  };

  return (
    <DashboardLayout role="fpo">
      <div className="flex items-end justify-between">
        <div><h1 className="font-display font-bold text-2xl text-foreground">Farmers</h1><p className="text-foreground-secondary text-sm">Manage your member farmers.</p></div>
      </div>

      <Panel title="Add Farmer by Code" className="mt-5">
        <div className="flex gap-2">
          <input value={addCode} onChange={(e) => setAddCode(e.target.value)} placeholder="Enter farmer code (e.g. F102)"
            className="flex-1 h-11 px-4 rounded-full border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh" />
          <Button onClick={addFarmer} variant="lime"><Plus className="w-4 h-4" /> Add</Button>
        </div>
        {notice && <p className="text-xs text-foreground-secondary mt-2">{notice}</p>}
      </Panel>

      <div className="mt-5 rounded-2xl border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-foreground-muted border-b border-border bg-background-secondary/40">
              <th className="py-3 px-4">Name</th><th className="py-3 px-4">Location</th><th className="py-3 px-4">Crops</th><th className="py-3 px-4">Listings</th><th className="py-3 px-4">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {farmers.length === 0 ? <tr><td colSpan={5} className="py-6 text-center text-foreground-secondary">No farmers yet. Add farmers by their code.</td></tr>
              : farmers.map((f: any) => (
                <tr key={f.id}>
                  <td className="py-3 px-4 font-medium text-foreground">{f.name} <span className="text-foreground-muted text-xs font-mono">({f.code})</span></td>
                  <td className="py-3 px-4 text-foreground-secondary text-xs">{f.village}, {f.district}</td>
                  <td className="py-3 px-4">
                    <div className="flex flex-wrap gap-1">
                      {f.produce.slice(0, 2).map((p: any) => (
                        <span key={p.id} className="px-2 py-0.5 rounded-full bg-brand-fresh/15 text-brand-primary text-[10px] font-bold">{p.cropName}</span>
                      ))}
                      {f.produce.length === 0 && <span className="text-xs text-foreground-muted">No active listings</span>}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono">{f.produce.length}</td>
                  <td className="py-3 px-4">
                    <Button variant="danger" onClick={() => removeFarmer(f.id)} className="text-xs py-1.5">
                      <Trash2 className="w-3 h-3" /> Remove
                    </Button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
};

// ====================== FPO INVENTORY PAGE ======================
const FpoInventoryPage: React.FC = () => {
  const { version } = useSystem();
  const fpoId = getActorIds('FPO').fpoId;

  // Inventory is the FPO's own aggregated stock in the shared store; it grows
  // automatically when an aggregation batch is created.
  const inventory = useMemo(
    () => (fpoId ? db.inventory.filter((i) => i.fpoId === fpoId) : []),
    [fpoId, version]
  );

  const withPrice = useMemo(
    () =>
      inventory.map((i: any) => ({
        ...i,
        pricePerKg:
          i.pricePerKg ??
          db.produce.find((p) => p.sellerType === 'FPO' && p.fpoId === i.fpoId && p.cropId === i.cropId)
            ?.expectedPrice ??
          db.marketPrices.find((m) => m.crop.toLowerCase() === i.cropName.toLowerCase())?.price ??
          0,
      })),
    [inventory]
  );

  return (
    <DashboardLayout role="fpo">
      <h1 className="font-display font-bold text-2xl text-foreground">Inventory</h1>
      <p className="text-foreground-secondary text-sm">Aggregated produce inventory from all member farmers.</p>

      <div className="mt-5 rounded-2xl border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-foreground-muted border-b border-border bg-background-secondary/40">
              <th className="py-3 px-4">Crop</th><th className="py-3 px-4">Available (KG)</th><th className="py-3 px-4">Reserved (KG)</th><th className="py-3 px-4">Sold (KG)</th><th className="py-3 px-4">Price</th><th className="py-3 px-4">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {withPrice.length === 0 ? <tr><td colSpan={6} className="py-6 text-center text-foreground-secondary">No inventory. Add produce through aggregation.</td></tr>
              : withPrice.map((i: any) => (
                <tr key={`${i.fpoId}-${i.cropId}`}>
                  <td className="py-3 px-4 font-medium text-foreground">{i.cropName}</td>
                  <td className="py-3 px-4 font-mono text-green-600">{(i.available ?? 0).toLocaleString()}</td>
                  <td className="py-3 px-4 font-mono text-amber-600">{(i.reserved ?? 0).toLocaleString()}</td>
                  <td className="py-3 px-4 font-mono text-red-500">{(i.sold ?? 0).toLocaleString()}</td>
                  <td className="py-3 px-4 font-mono text-brand-deep">₹{i.pricePerKg}/kg</td>
                  <td className="py-3 px-4 font-mono font-semibold">{((i.available ?? 0) + (i.reserved ?? 0) + (i.sold ?? 0)).toLocaleString()}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
};

// ====================== FPO AGGREGATION PAGE ======================
const FpoAggregationPage: React.FC = () => {
  const { version } = useSystem();
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [selectedCropId, setSelectedCropId] = useState('');
  const [creating, setCreating] = useState(false);

  const fpoId = getActorIds('FPO').fpoId;

  // Batches live in the shared store; items are pulled in so each card can show
  // which farmers contributed.
  const batches = useMemo(
    () =>
      (fpoId ? db.aggregationBatches.filter((b) => b.fpoId === fpoId) : []).map((b: any) => ({
        ...b,
        items: db.aggregationItems.filter((i) => i.batchId === b.id),
      })),
    [fpoId, version]
  );

  // Only crops a member farmer is actually selling can be aggregated, and each
  // option carries the quantity that would be pulled into the batch.
  const memberFarmerIds = useMemo(
    () => new Set(db.fpoFarmers.filter((m) => m.fpoId === fpoId).map((m) => m.farmerId)),
    [fpoId, version]
  );

  const crops = useMemo(() => {
    const map = new Map<string, { id: string; name: string; category: string; available: number; lots: number }>();
    db.produce
      .filter((p) => p.status === 'ACTIVE' && p.availableQuantity > 0 && memberFarmerIds.has(p.farmerId))
      .forEach((p) => {
        const cur = map.get(p.cropId) ?? { id: p.cropId, name: p.cropName, category: '', available: 0, lots: 0 };
        cur.available += p.availableQuantity * listingKgFactor(p.unit);
        cur.lots += 1;
        map.set(p.cropId, cur);
      });
    return [...map.values()].sort((a, b) => b.available - a.available);
  }, [memberFarmerIds, version]);

  const selectedCrop = crops.find((c) => c.id === selectedCropId) ?? null;

  const createBatch = async () => {
    if (!selectedCrop || !fpoId) return;
    setCreating(true);
    setError('');
    const items = db.produce
      .filter((p) => p.cropId === selectedCrop.id && p.status === 'ACTIVE' && p.availableQuantity > 0 && memberFarmerIds.has(p.farmerId))
      .map((p) => ({
        farmerId: p.farmerId,
        produceId: p.id,
        quantity: p.availableQuantity * listingKgFactor(p.unit),
        qualityGrade: p.qualityGrade ?? 'A',
      }));

    const created: any = await httpFpo.createBatch({
      cropId: selectedCrop.id,
      cropName: selectedCrop.name,
      items,
    });
    setCreating(false);
    if (!created?.success || !created.data?.batch?.id) {
      setError(created?.message ?? 'Could not create the batch.');
      return;
    }

    setShowCreate(false);
    setSelectedCropId('');
    await syncNow();
    emit();
  };

  return (
    <DashboardLayout role="fpo">
      <div className="flex items-end justify-between">
        <div><h1 className="font-display font-bold text-2xl text-foreground">Stock Hub</h1><p className="text-foreground-secondary text-sm">Aggregate farmer produce and manage inventory in one place.</p></div>
        <Button onClick={() => setShowCreate(true)} disabled={fpoId === '' }><Plus className="w-4 h-4" /> New Batch</Button>
      </div>

      {error && <ErrorState message={error} onRetry={() => setError('')} />}

      <div className="space-y-3 mt-5">
        {batches.length === 0 ? <Empty text="No aggregation batches yet. Create your first batch." />
          : batches.map((b: any) => (
            <div key={b.id} className="rounded-2xl border border-border bg-white p-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-semibold text-foreground">{b.cropName}</div>
                  <div className="text-xs text-foreground-secondary mt-0.5">
                    {b.id} · Total: {b.totalQuantity} KG · {b.items?.length || 0} farmers · Grade {b.qualityGrade} ·{' '}
                    <StatusBadge status={b.status} />
                  </div>
                </div>
                <div className="text-[11px] text-foreground-muted">{b.createdAt}</div>
              </div>
              {b.items?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {b.items.map((it: any) => (
                    <span key={it.id} className="px-2 py-0.5 rounded-full bg-brand-subtle text-brand-deep text-[10px]">
                      {db.users.find((u) => u.id === db.farmers.find((f) => f.id === it.farmerId)?.userId)?.name ?? it.farmerId}: {it.quantity} KG
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
      </div>

      <Modal open={showCreate} onClose={() => { setShowCreate(false); setSelectedCropId(''); }} title="Create Aggregation Batch">
        <div className="space-y-3">
          {crops.length === 0 ? (
            <Empty text="No member farmer has active listings to aggregate right now." />
          ) : (
            <Field label="Select Crop">
              <select value={selectedCropId} onChange={(e) => setSelectedCropId(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
                <option value="">Choose a crop...</option>
                {crops.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.available} KG across {c.lots} lots</option>)}
              </select>
            </Field>
          )}
          {selectedCrop && (
            <p className="text-xs text-foreground-secondary">
              This pulls all {selectedCrop.available} KG of {selectedCrop.name} from your member farmers, creates one Grade-A bulk listing, and adds the stock to your inventory.
            </p>
          )}
          <Button onClick={createBatch} loading={creating} disabled={!selectedCrop} className="w-full" variant="lime">Create Batch</Button>
        </div>
      </Modal>
    </DashboardLayout>
  );
};

// ====================== FPO ORDERS PAGE ======================
export const FpoOrdersPage: React.FC = () => {
  const ds = useDataService();
  // Subscribe to the store version. Without this the page rendered exactly once,
  // before syncFromBackend() had finished hydrating db.orders, and then showed
  // "No orders." forever — the FPO's orders were in the store, the page just
  // never re-read them.
  const { version } = useSystem();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Orders come from the shared store, so anything a buyer places through the
  // marketplace appears here; status changes made here flow back to the buyer.
  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    // Scope to the signed-in FPO rather than a hardcoded demo id.
    const rows = fpoOrderScope(getActorIds('FPO').fpoId).map(decorateOrder);
    const data = statusFilter !== 'All' ? rows.filter((o) => o.status === statusFilter) : rows;
    setOrders(data);
    setLoading(false);
  }, [statusFilter, version]);

  useEffect(() => { loadOrders(); }, [loadOrders]);

  const handleAction = async (id: string, action: string) => {
    setActionLoading(id);
    setError('');
    // Backend status values — 'ACCEPTED' is only an internal UI state and is
    // rejected by the server's status enum.
    const statusMap: any = { accept: 'CONFIRMED', reject: 'CANCELLED', ship: 'SHIPPED' };
    const next = statusMap[action];
    if (next) {
      const res: any = await ds.updateOrderStatus(id, next);
      if (!res || res.error) {
        setError(res?.error ?? 'Could not update the order.');
        setActionLoading(null);
        return;
      }
    }
    await loadOrders();
    setActionLoading(null);
  };

  return (
    <DashboardLayout role="fpo">
      <h1 className="font-display font-bold text-2xl text-foreground">Orders</h1>
      <p className="text-foreground-secondary text-sm">Fulfil buyer orders by allocating from your inventory.</p>

      <div className="flex gap-2 mt-4 flex-wrap">
        {['All', 'PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELLED'].map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)} className={`px-4 py-2 rounded-full text-sm ${statusFilter === s ? 'bg-brand-deep text-white' : 'bg-white border border-border'}`}>{s}</button>
        ))}
      </div>

      {loading && <Loading />}
      {error && <ErrorState message={error} onRetry={loadOrders} />}

      {!loading && !error && (
        <div className="space-y-3 mt-5">
          {orders.length === 0 ? <Empty text="No orders." />
            : orders.map((o: any) => (
              <div key={o.id} className="rounded-2xl border border-border bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-mono font-semibold text-brand-deep text-sm">{o.orderNumber || o.id}<span className="ml-2"><StatusBadge status={o.status} /></span></div>
                  <div className="text-sm text-foreground mt-1">{o.items?.map((it: any) => `${it.quantity} KG ${it.produce?.cropName || 'Unknown'}`).join(', ')}</div>
                  <div className="text-[11px] text-foreground-muted mt-0.5">Buyer: {o.buyer?.name || 'N/A'} · ₹{o.totalAmount?.toLocaleString()}</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {o.status === 'PENDING' && (
                    <>
                      <Button variant="lime" onClick={() => handleAction(o.id, 'accept')} disabled={actionLoading === o.id} loading={actionLoading === o.id}>
                        <Check className="w-3.5 h-3.5" /> Accept
                      </Button>
                      <Button variant="danger" onClick={() => handleAction(o.id, 'reject')} disabled={actionLoading === o.id}>
                        <X className="w-3.5 h-3.5" /> Reject
                      </Button>
                    </>
                  )}
                  {['CONFIRMED', 'PROCESSING', 'PACKED', 'READY_FOR_PICKUP'].includes(o.status) && (
                    <Button onClick={() => handleAction(o.id, 'ship')} disabled={actionLoading === o.id} loading={actionLoading === o.id}>
                      <Truck className="w-3.5 h-3.5" /> Ship
                    </Button>
                  )}
                </div>
              </div>
            ))}
        </div>
      )}
    </DashboardLayout>
  );
};

// ====================== FPO SETTLEMENTS PAGE ======================
const FPO_COMMISSION_RATE = 0.05;

const SETTLEMENT_COLUMNS: DataTableColumn[] = [
  { key: 'farmer', label: 'Farmer' },
  { key: 'crop', label: 'Crop', hideOnMobile: true },
  { key: 'qty', label: 'Quantity (KG)' },
  { key: 'amount', label: 'Amount', align: 'right' },
  { key: 'status', label: 'Status' },
  { key: 'due', label: 'Due Date' },
];

const FpoSettlementsPage: React.FC = () => {
  const { version } = useSystem();
  const [tab, setTab] = useState<'payouts' | 'commission' | 'history'>('payouts');
  const [bulkNotice, setBulkNotice] = useState('');

  // Settlements are derived from the FPO's real order book: every delivered or
  // completed order owes the supplying farmer their share, minus FPO commission.
  const settlements = useMemo(() => {
    return fpoOrderScope(getActorIds('FPO').fpoId)
      .filter((o) => !['CANCELLED', 'PENDING', 'REJECTED'].includes(o.status))
      .map((o: any) => {
        const amount = o.totalAmount ?? 0;
        const commission = Math.round(amount * FPO_COMMISSION_RATE);
        const paid = ['DELIVERED', 'COMPLETED'].includes(o.status);
        return {
          id: o.id,
          cropName: o.items.map((i: any) => i.cropName).join(', ') || 'Mixed',
          quantity: o.items.reduce((s: number, i: any) => s + (i.quantity ?? 0), 0),
          amount: amount - commission,
          commission,
          status: paid ? 'PAID' : 'PENDING',
          farmer: { id: o.sellerId, name: o.sellerType === 'FPO' ? 'FPO bulk stock' : resolveSellerName(o.sellerId, 'FARMER') },
          dueDate: o.deliveredAt ?? o.createdAt,
          paidAt: paid ? o.deliveredAt ?? o.createdAt : undefined,
        };
      })
      .sort((a, b) => new Date(b.dueDate).getTime() - new Date(a.dueDate).getTime());
  }, [version]);

  const totalPaid = settlements.filter((s: any) => s.status === 'PAID').reduce((s, st) => s + (st.amount || 0), 0);
  const totalPending = settlements.filter((s: any) => s.status === 'PENDING').reduce((s, st) => s + (st.amount || 0), 0);
  const totalCommission = settlements.reduce((s, st) => s + (st.commission || 0), 0);

  const settlementIds = useMemo(() => settlements.map((s: any) => s.id), [settlements]);

  const bulkSettlementStatement = (ids: readonly string[]) => {
    const picked = settlements.filter((s: any) => ids.includes(s.id));
    const net = picked.reduce((s: number, st: any) => s + (st.amount || 0), 0);
    const pending = picked.filter((s: any) => s.status === 'PENDING').length;
    setBulkNotice(
      `Payout batch prepared: ${picked.length} settlement${picked.length === 1 ? '' : 's'} · ₹${net.toLocaleString()} net · ${pending} still pending.`,
    );
  };

  return (
    <DashboardLayout role="fpo">
      <div className="flex items-end justify-between">
        <div><h1 className="font-display font-bold text-2xl text-foreground">Farmer Settlements</h1><p className="text-foreground-secondary text-sm">Track payments to farmers and FPO commission earnings.</p></div>
      </div>

      <div className="grid grid-cols-3 gap-3 mt-5">
        <div className="rounded-2xl bg-white border border-border p-5">
          <div className="text-2xl font-display font-extrabold text-green-600">₹{totalPaid.toLocaleString()}</div>
          <div className="text-xs text-foreground-secondary mt-1">Total Paid</div>
        </div>
        <div className="rounded-2xl bg-white border border-border p-5">
          <div className="text-2xl font-display font-extrabold text-amber-600">₹{totalPending.toLocaleString()}</div>
          <div className="text-xs text-foreground-secondary mt-1">Pending Payouts</div>
        </div>
        <div className="rounded-2xl bg-white border border-border p-5">
          <div className="text-2xl font-display font-extrabold text-brand-deep">₹{totalCommission.toLocaleString()}</div>
          <div className="text-xs text-foreground-secondary mt-1">FPO Commission</div>
        </div>
      </div>

      <div className="flex gap-2 mt-5">
        {([['payouts', 'Farmer Payouts'], ['commission', 'Commission'], ['history', 'History']] as const).map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)} className={`px-5 py-2.5 rounded-full text-sm font-semibold transition-colors ${tab === t ? 'bg-brand-deep text-white' : 'bg-white border border-border text-foreground hover:bg-background-secondary'}`}>{label}</button>
        ))}
      </div>

      {bulkNotice && (
        <p className="text-xs text-foreground-secondary mt-3" data-testid="settlements-bulk-notice">{bulkNotice}</p>
      )}

      {tab === 'payouts' && (
        <DataTable
          noun="settlement"
          rows={settlements}
          allIds={settlementIds}
          getId={(s: any) => s.id}
          columns={SETTLEMENT_COLUMNS}
          emptyMessage="No settlements yet. Delivered orders generate payouts."
          testIdPrefix="settlements"
          bulkActions={(ids, clear) => (
            <Button variant="soft" className="text-xs py-1.5" data-testid="settlements-bulk-statement"
              onClick={() => { bulkSettlementStatement(ids as readonly string[]); clear(); }}>Prepare payout batch</Button>
          )}
          renderCells={(s: any) => (
            <>
              <td className="py-3 px-4 font-medium text-foreground">{s.farmer?.name || 'N/A'}</td>
              <td className="py-3 px-4 text-foreground-secondary text-xs">{s.cropName || 'Mixed'}</td>
              <td className="py-3 px-4 font-mono">{s.quantity ?? 0}</td>
              <td className="py-3 px-4 font-mono text-brand-deep font-semibold text-right">₹{s.amount?.toLocaleString() || 0}</td>
              <td className="py-3 px-4"><StatusBadge status={s.status || 'PENDING'} /></td>
              <td className="py-3 px-4 text-foreground-muted text-xs">{s.dueDate ? new Date(s.dueDate).toLocaleDateString() : '--'}</td>
            </>
          )}
        />
      )}

      {tab === 'commission' && (
        <div className="mt-5 space-y-4">
          <Panel title="Commission Summary">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-border bg-white p-4 text-center">
                <div className="text-xs text-foreground-muted uppercase tracking-wider">Total Commission</div>
                <div className="text-2xl font-display font-extrabold text-brand-deep mt-1">₹{totalCommission.toLocaleString()}</div>
              </div>
              <div className="rounded-xl border border-border bg-white p-4 text-center">
                <div className="text-xs text-foreground-muted uppercase tracking-wider">Commission Rate</div>
                <div className="text-2xl font-display font-extrabold text-brand-deep mt-1">{FPO_COMMISSION_RATE * 100}%</div>
              </div>
              <div className="rounded-xl border border-border bg-white p-4 text-center">
                <div className="text-xs text-foreground-muted uppercase tracking-wider">Avg per Settlement</div>
                <div className="text-2xl font-display font-extrabold text-brand-deep mt-1">₹{settlements.length > 0 ? Math.round(totalCommission / settlements.length).toLocaleString() : 0}</div>
              </div>
            </div>
          </Panel>
          <Panel title="Commission by Crop">
            <div className="space-y-3">
              {Object.keys(
                settlements.reduce((acc: Record<string, number>, s: any) => {
                  acc[s.cropName] = (acc[s.cropName] ?? 0) + (s.commission || 0);
                  return acc;
                }, {})
              ).map((c) => {
                const cropTotal = settlements.filter((s) => s.cropName === c).reduce((s, st) => s + (st.commission || 0), 0);
                return (
                  <div key={c} className="flex items-center gap-3">
                    <div className="w-20 text-sm text-foreground-secondary">{c}</div>
                    <div className="flex-1 h-2 bg-background-secondary rounded-full overflow-hidden">
                      <div className="h-full bg-brand-deep rounded-full" style={{ width: `${totalCommission > 0 ? (cropTotal / totalCommission) * 100 : 0}%` }} />
                    </div>
                    <div className="w-20 text-right font-mono text-sm text-foreground">₹{cropTotal.toLocaleString()}</div>
                  </div>
                );
              })}
              {settlements.length === 0 && <Empty text="No commission earned yet." />}
            </div>
          </Panel>
        </div>
      )}

      {tab === 'history' && (
        <div className="mt-5 space-y-3">
          {settlements.filter((s) => s.status === 'PAID').length === 0 ? <Empty text="No payouts made yet." />
            : settlements.filter((s) => s.status === 'PAID').map((s: any) => (
              <div key={s.id} className="rounded-2xl border border-border bg-white p-4 flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                  <Check className="w-5 h-5 text-green-600" />
                </div>
                <div className="flex-1">
                  <div className="font-semibold text-foreground">{s.farmer?.name}</div>
                  <div className="text-xs text-foreground-secondary">{s.cropName} · {s.quantity} KG · ₹{s.amount?.toLocaleString()}</div>
                </div>
                <div className="text-right">
                  <StatusBadge status={s.status} />
                  <div className="text-[10px] text-foreground-muted mt-0.5">{s.paidAt ? new Date(s.paidAt).toLocaleDateString() : ''}</div>
                </div>
              </div>
            ))}
        </div>
      )}
    </DashboardLayout>
  );
};

// ====================== ADMIN DASHBOARD PAGE ======================
const AdminDashboardPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    httpAdmin.getOverview().then((r) => {
      setLoading(false);
      if (r.success) setData(r.data);
      else setError(r.message);
    });
  }, []);

  if (loading) return <DashboardLayout role="admin"><Loading text="Loading overview..." /></DashboardLayout>;
  if (error) return <DashboardLayout role="admin"><ErrorState message={error} /></DashboardLayout>;
  if (!data) return <DashboardLayout role="admin"><Empty text="No data available." /></DashboardLayout>;

  return (
    <DashboardLayout role="admin">
      <h1 className="font-display font-bold text-2xl text-foreground">Admin Dashboard</h1>
      <p className="text-foreground-secondary text-sm">Platform-wide oversight and management.</p>
      <div className="grid sm:grid-cols-4 gap-4 mt-5">
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.totalUsers ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Total Users</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.totalFarmers ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Farmers</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.totalOrders ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Orders</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">₹{((data.totalGMV ?? 0) / 100000).toFixed(2)}L</div><div className="text-xs text-foreground-secondary mt-1">Total GMV</div></div>
      </div>
    </DashboardLayout>
  );
};

// ====================== ADMIN USERS PAGE ======================
const ADMIN_USER_COLUMNS: DataTableColumn[] = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email', hideOnMobile: true },
  { key: 'role', label: 'Role' },
  { key: 'status', label: 'Status' },
  { key: 'action', label: 'Action' },
];

const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [bulkNotice, setBulkNotice] = useState('');

  // The role filter reloads from the API, so a pick made on "All" would be
  // dropped the moment the list narrows. Remembering every id we have ever
  // seen keeps those picks alive and lets the panel report them as hidden.
  const [knownIds, setKnownIds] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    // Ask for the whole set. The endpoint pages at 20 by default and the screen
    // has no pager, so without this the tail of the list never reaches the UI.
    const resp = await httpAdmin.getUsers({
      role: roleFilter !== 'All' ? roleFilter : undefined,
      limit: 500,
    });
    setLoading(false);
    if (!resp.success) { setError(resp.message); return; }
    const rows = resp.data.users || [];
    setUsers(rows);
    setTotal(typeof resp.data.total === 'number' ? resp.data.total : rows.length);
    setKnownIds((prev) => {
      const seen = new Set(prev);
      let changed = false;
      rows.forEach((u: any) => { if (!seen.has(u.id)) { seen.add(u.id); changed = true; } });
      return changed ? [...seen] : prev;
    });
  }, [roleFilter]);

  useEffect(() => { load(); }, [load]);

  const updateStatus = async (id: string, status: string) => {
    await httpAdmin.updateUserStatus(id, status);
    load();
  };

  const updateStatusBulk = async (ids: readonly string[], status: string) => {
    setBulkNotice(`Updating ${ids.length} user${ids.length === 1 ? '' : 's'}...`);
    let ok = 0;
    for (const id of ids) {
      const r = await httpAdmin.updateUserStatus(id, status);
      if (r?.success !== false) ok += 1;
    }
    setBulkNotice(`${ok} of ${ids.length} user${ids.length === 1 ? '' : 's'} set to ${status}.`);
    load();
  };

  return (
    <DashboardLayout role="admin">
      <h1 className="font-display font-bold text-2xl text-foreground">Users</h1>
      <p className="text-foreground-secondary text-sm">
        Manage all platform users and their roles.
        {total !== null && (
          <span className="ml-1 text-foreground-muted" data-testid="admin-users-total">
            Showing {users.length} of {total} users
            {roleFilter !== 'All' ? ` (role: ${roleFilter})` : ''}.
          </span>
        )}
      </p>

      <div className="flex gap-2 mt-4 flex-wrap">
        {['All', 'FARMER', 'BUYER', 'FPO', 'ADMIN'].map((r) => (
          <button key={r} onClick={() => setRoleFilter(r)} className={`px-4 py-2 rounded-full text-sm ${roleFilter === r ? 'bg-brand-deep text-white' : 'bg-white border border-border'}`}>{r}</button>
        ))}
      </div>

      {loading && <Loading />}
      {error && <ErrorState message={error} onRetry={load} />}

      {bulkNotice && (
        <p className="text-xs text-foreground-secondary mt-3" data-testid="admin-users-bulk-notice">{bulkNotice}</p>
      )}

      {!loading && !error && (
        <DataTable
          noun="user"
          rows={users}
          allIds={knownIds}
          getId={(u: any) => u.id}
          columns={ADMIN_USER_COLUMNS}
          emptyMessage="No users found."
          testIdPrefix="admin-users"
          renderCells={(u: any) => (
            <>
              <td className="py-3 px-4 font-medium text-foreground">{u.name}</td>
              <td className="py-3 px-4 text-foreground-secondary hidden md:table-cell">{u.email}</td>
              <td className="py-3 px-4"><span className="px-2 py-0.5 rounded-full bg-brand-fresh/15 text-brand-primary text-[11px] font-bold">{u.role}</span></td>
              <td className="py-3 px-4"><StatusBadge status={u.status} /></td>
              <td className="py-3 px-4">
                {u.status === 'ACTIVE' && u.role !== 'ADMIN' ? (
                  <Button variant="danger" onClick={() => updateStatus(u.id, 'SUSPENDED')} className="text-xs py-1.5">Suspend</Button>
                ) : u.status === 'SUSPENDED' ? (
                  <Button variant="lime" onClick={() => updateStatus(u.id, 'ACTIVE')} className="text-xs py-1.5">Activate</Button>
                ) : null}
              </td>
            </>
          )}
          bulkActions={(ids, clear) => (
            <>
              <Button variant="danger" className="text-xs py-1.5" data-testid="admin-users-bulk-suspend"
                onClick={() => { updateStatusBulk(ids, 'SUSPENDED'); clear(); }}>Suspend selected</Button>
              <Button variant="lime" className="text-xs py-1.5" data-testid="admin-users-bulk-activate"
                onClick={() => { updateStatusBulk(ids, 'ACTIVE'); clear(); }}>Activate selected</Button>
            </>
          )}
        />
      )}
    </DashboardLayout>
  );
};

// ====================== ADMIN FARMERS PAGE ======================
const ADMIN_FARMER_COLUMNS: DataTableColumn[] = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email', hideOnMobile: true },
  { key: 'location', label: 'Location' },
  { key: 'fpo', label: 'FPO', hideOnMobile: true },
  { key: 'status', label: 'Status' },
  { key: 'joined', label: 'Joined' },
];

type AdminFarmerRow = {
  id: string; name: string; email: string; status: string; createdAt: string;
  village: string; district: string; fpo: string; verification: string;
};

const AdminFarmersPage: React.FC = () => {
  const { version } = useSystem();

  // Read the real roster from the shared store so a farmer who registers or
  // updates their profile shows up here without a reload.
  const users = useMemo<AdminFarmerRow[]>(
    () =>
      db.users
        .filter((u) => u.role === 'FARMER')
        .map((u) => {
          const profile = db.farmers.find((f) => f.userId === u.id);
          const membership = db.fpoFarmers.find((m) => m.farmerId === profile?.id);
          const fpo = membership ? db.fpos.find((o) => o.id === membership.fpoId) : undefined;
          return {
            id: u.id,
            name: u.name,
            email: u.email,
            status: u.status,
            createdAt: u.createdAt,
            village: profile?.village ?? '—',
            district: profile?.district ?? '—',
            fpo: fpo?.name ?? 'Independent',
            verification: profile?.verificationStatus ?? 'PENDING',
          };
        }),
    [version]
  );

  const allIds = useMemo(() => users.map((u) => u.id), [users]);

  return (
    <DashboardLayout role="admin">
      <h1 className="font-display font-bold text-2xl text-foreground">Farmers</h1>
      <p className="text-foreground-secondary text-sm">All registered farmers on the platform.</p>

      <DataTable<AdminFarmerRow>
        noun="farmer"
        rows={users}
        allIds={allIds}
        getId={(u) => u.id}
        columns={ADMIN_FARMER_COLUMNS}
        emptyMessage="No farmers."
        testIdPrefix="admin-farmers"
        renderCells={(u) => (
          <>
            <td className="py-3 px-4 font-medium text-foreground">{u.name}</td>
            <td className="py-3 px-4 text-foreground-secondary hidden md:table-cell">{u.email}</td>
            <td className="py-3 px-4 text-foreground-secondary">{u.village}, {u.district}</td>
            <td className="py-3 px-4 text-foreground-secondary hidden md:table-cell">{u.fpo}</td>
            <td className="py-3 px-4"><StatusBadge status={u.verification} /></td>
            <td className="py-3 px-4 text-foreground-muted text-xs">{new Date(u.createdAt).toLocaleDateString()}</td>
          </>
        )}
      />
    </DashboardLayout>
  );
};

// ====================== ADMIN ORDERS PAGE ======================
const ADMIN_ORDER_COLUMNS: DataTableColumn[] = [
  { key: 'id', label: 'Order ID' },
  { key: 'buyer', label: 'Buyer' },
  { key: 'amount', label: 'Amount', align: 'right' },
  { key: 'status', label: 'Status' },
  { key: 'date', label: 'Date' },
];

const AdminOrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    // Pull every order: the endpoint pages at 20 and this screen has no pager.
    httpAdmin.getOrders({ limit: 500 }).then((r) => {
      setLoading(false);
      if (r.success) {
        const rows = r.data.orders || [];
        setOrders(rows);
        setTotal(typeof r.data.total === 'number' ? r.data.total : rows.length);
      } else setError(r.message);
    });
  }, []);

  const allIds = useMemo(() => orders.map((o: any) => o.id), [orders]);

  return (
    <DashboardLayout role="admin">
      <h1 className="font-display font-bold text-2xl text-foreground">All Orders</h1>
      <p className="text-foreground-secondary text-sm">
        Platform-wide order oversight.
        {total !== null && (
          <span className="ml-1 text-foreground-muted" data-testid="admin-orders-total">
            Showing {orders.length} of {total} orders.
          </span>
        )}
      </p>

      {loading && <Loading />}
      {error && <ErrorState message={error} />}
      {!loading && !error && (
        <DataTable
          noun="order"
          rows={orders}
          allIds={allIds}
          getId={(o: any) => o.id}
          columns={ADMIN_ORDER_COLUMNS}
          emptyMessage="No orders."
          testIdPrefix="admin-orders"
          renderCells={(o: any) => (
            <>
              <td className="py-3 px-4 font-mono font-semibold text-brand-deep">{o.orderNumber ?? o.id}</td>
              <td className="py-3 px-4 text-foreground">{o.buyer?.name || o.buyerId}</td>
              <td className="py-3 px-4 font-mono text-brand-deep text-right">₹{o.totalAmount?.toLocaleString()}</td>
              <td className="py-3 px-4"><StatusBadge status={o.status} /></td>
              <td className="py-3 px-4 text-foreground-muted text-xs">{new Date(o.createdAt).toLocaleDateString()}</td>
            </>
          )}
        />
      )}
    </DashboardLayout>
  );
};

// ====================== ADMIN PAYMENTS PAGE ======================
const ADMIN_PAYMENT_COLUMNS: DataTableColumn[] = [
  { key: 'txn', label: 'Txn ID' },
  { key: 'order', label: 'Order', hideOnMobile: true },
  { key: 'amount', label: 'Amount', align: 'right' },
  { key: 'status', label: 'Status' },
  { key: 'date', label: 'Date' },
];

const AdminPaymentsPage: React.FC = () => {
  const [payments, setPayments] = useState<any[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bulkNotice, setBulkNotice] = useState('');

  useEffect(() => {
    // Pull every payment: the endpoint pages at 20 and this screen has no pager.
    httpAdmin.getPayments({ limit: 500 }).then((r) => {
      setLoading(false);
      if (r.success) {
        const rows = r.data.payments || [];
        setPayments(rows);
        setTotal(typeof r.data.total === 'number' ? r.data.total : rows.length);
      } else setError(r.message);
    });
  }, []);

  const allIds = useMemo(() => payments.map((p: any) => p.id), [payments]);

  const bulkStatement = (ids: readonly string[]) => {
    const picked = payments.filter((p) => ids.includes(p.id));
    const sum = picked.reduce((s, p) => s + (p.amount ?? 0), 0);
    setBulkNotice(`Statement prepared for ${picked.length} payment${picked.length === 1 ? '' : 's'} · ₹${sum.toLocaleString()} total.`);
  };

  return (
    <DashboardLayout role="admin">
      <h1 className="font-display font-bold text-2xl text-foreground">Payments</h1>
      <p className="text-foreground-secondary text-sm">
        All payment transactions across the platform.
        {total !== null && (
          <span className="ml-1 text-foreground-muted" data-testid="admin-payments-total">
            Showing {payments.length} of {total} payments.
          </span>
        )}
      </p>

      {loading && <Loading />}
      {error && <ErrorState message={error} />}

      {bulkNotice && (
        <p className="text-xs text-foreground-secondary mt-3" data-testid="admin-payments-bulk-notice">{bulkNotice}</p>
      )}

      {!loading && !error && (
        <DataTable
          noun="payment"
          rows={payments}
          allIds={allIds}
          getId={(p: any) => p.id}
          columns={ADMIN_PAYMENT_COLUMNS}
          emptyMessage="No payments."
          testIdPrefix="admin-payments"
          bulkActions={(ids, clear) => (
            <Button variant="soft" className="text-xs py-1.5" data-testid="admin-payments-bulk-statement"
              onClick={() => { bulkStatement(ids as readonly string[]); clear(); }}>Generate statement</Button>
          )}
          renderCells={(p: any) => (
            <>
              <td className="py-3 px-4 font-mono text-xs">{p.gatewayTxnId || p.id}</td>
              <td className="py-3 px-4 font-mono text-xs hidden md:table-cell">{p.orderId}</td>
              <td className="py-3 px-4 font-mono text-brand-deep font-bold text-right">₹{p.amount?.toLocaleString()}</td>
              <td className="py-3 px-4"><StatusBadge status={p.status} /></td>
              <td className="py-3 px-4 text-foreground-muted text-xs">{p.paidAt ? new Date(p.paidAt).toLocaleDateString() : new Date(p.createdAt).toLocaleDateString()}</td>
            </>
          )}
        />
      )}
    </DashboardLayout>
  );
};

// ====================== ADMIN SETTLEMENTS PAGE ======================
// Platform-side counterpart of /fpo/settlements: the FPO pays its members, the
// platform supervises that flow and keeps a commission. One row per FPO, bucketed
// from realised orders by the FPO owning the listing each order was raised on.
const ADMIN_SETTLEMENT_COLUMNS: DataTableColumn[] = [
  { key: 'fpo', label: 'FPO' },
  { key: 'orders', label: 'Orders', align: 'right' },
  { key: 'gross', label: 'Order Value', align: 'right' },
  { key: 'commission', label: 'Commission', align: 'right' },
  { key: 'net', label: 'Net to FPO', align: 'right' },
  { key: 'status', label: 'Status' },
  { key: 'period', label: 'Last Activity', hideOnMobile: true },
];

const AdminSettlementsPage: React.FC = () => {
  const [settlements, setSettlements] = useState<any[]>([]);
  const [meta, setMeta] = useState<{ total: number; totalCommission: number; totalNet: number; totalGMV: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'all' | 'pending' | 'settled'>('all');
  const [bulkNotice, setBulkNotice] = useState('');
  // Track which FPOs an admin has batched in this session. Neither the Order
  // nor a Settlement table carries settlement state, so this is deliberately
  // session-local until the ledger is persisted (see PLAN-admin-settlements.md §2).
  const [settled, setSettled] = useState<Set<string>>(new Set());

  useEffect(() => {
    httpAdmin.getSettlements().then((r) => {
      setLoading(false);
      if (r.success) {
        const rows = r.data.settlements || [];
        setSettlements(rows);
        setMeta({
          total: typeof r.data.total === 'number' ? r.data.total : rows.length,
          totalGMV: r.data.totalGMV ?? 0,
          totalCommission: r.data.totalCommission ?? 0,
          totalNet: r.data.totalNet ?? 0,
        });
      } else setError(r.message);
    });
  }, []);

  const rows = useMemo(
    () => (tab === 'all' ? settlements : settlements.filter((s: any) =>
      (tab === 'settled' ? settled.has(s.id) : !settled.has(s.id)))),
    [settlements, tab, settled]
  );

  const allIds = useMemo(() => settlements.map((s: any) => s.id), [settlements]);

  const bulkSettle = (ids: readonly string[]) => {
    const picked = settlements.filter((s) => ids.includes(s.id));
    const commission = picked.reduce((s, r: any) => s + (r.commission || 0), 0);
    const net = picked.reduce((s, r: any) => s + (r.net || 0), 0);
    setSettled((prev) => new Set([...prev, ...ids]));
    setBulkNotice(
      `Settlement batch prepared: ${picked.length} FPO${picked.length === 1 ? '' : 's'} · ₹${net.toLocaleString()} net payable · ₹${commission.toLocaleString()} platform commission.`,
    );
  };

  const totalCommission = meta?.totalCommission ?? 0;
  const totalNet = meta?.totalNet ?? 0;
  const settledIds = settlements.filter((s: any) => settled.has(s.id));
  const settledValue = settledIds.reduce((s, r: any) => s + (r.net || 0), 0);
  const outstandingValue = totalNet - settledValue;

  return (
    <DashboardLayout role="admin">
      <h1 className="font-display font-bold text-2xl text-foreground">Settlements</h1>
      <p className="text-foreground-secondary text-sm">
        Platform commission and net payouts owed to each FPO collective.
        {meta && (
          <span className="ml-1 text-foreground-muted" data-testid="admin-settlements-total">
            Showing {rows.length} of {meta.total} FPOs with settled business.
          </span>
        )}
      </p>

      {loading && <Loading />}
      {error && <ErrorState message={error} />}

      {!loading && !error && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
            <div className="rounded-2xl bg-white border border-border p-5">
              <div className="text-2xl font-display font-extrabold text-brand-deep" data-testid="admin-settlements-commission">
                ₹{totalCommission.toLocaleString()}
              </div>
              <div className="text-xs text-foreground-secondary mt-1">Platform Commission</div>
            </div>
            <div className="rounded-2xl bg-white border border-border p-5">
              <div className="text-2xl font-display font-extrabold text-green-600" data-testid="admin-settlements-settled">
                ₹{settledValue.toLocaleString()}
              </div>
              <div className="text-xs text-foreground-secondary mt-1">Settled This Session</div>
            </div>
            <div className="rounded-2xl bg-white border border-border p-5">
              <div className="text-2xl font-display font-extrabold text-amber-600" data-testid="admin-settlements-outstanding">
                ₹{outstandingValue.toLocaleString()}
              </div>
              <div className="text-xs text-foreground-secondary mt-1">Outstanding</div>
            </div>
          </div>

          <div className="flex gap-2 mt-5">
            {([['all', 'All FPOs'], ['pending', 'Pending'], ['settled', 'Settled']] as const).map(([t, label]) => (
              <button key={t} onClick={() => setTab(t)}
                data-testid={`admin-settlements-tab-${t}`}
                className={`px-5 py-2.5 rounded-full text-sm font-semibold transition-colors ${tab === t ? 'bg-brand-deep text-white' : 'bg-white border border-border text-foreground hover:bg-background-secondary'}`}>
                {label}
              </button>
            ))}
          </div>

          {bulkNotice && (
            <p className="text-xs text-foreground-secondary mt-3" data-testid="admin-settlements-bulk-notice">{bulkNotice}</p>
          )}

          <DataTable
            noun="settlement"
            rows={rows}
            allIds={allIds}
            getId={(s: any) => s.id}
            columns={ADMIN_SETTLEMENT_COLUMNS}
            emptyMessage="No settled FPO business yet. Delivered orders generate payouts."
            testIdPrefix="admin-settlements"
            bulkActions={(ids, clear) => (
              <Button variant="soft" className="text-xs py-1.5" data-testid="admin-settlements-bulk-settle"
                onClick={() => { bulkSettle(ids as readonly string[]); clear(); }}>Prepare settlement batch</Button>
            )}
            renderCells={(s: any) => (
              <>
                <td className="py-3 px-4">
                  <div className="font-medium text-foreground">{s.name}</div>
                  <div className="text-[11px] text-foreground-muted">{s.email}</div>
                </td>
                <td className="py-3 px-4 font-mono text-right">{s.orders ?? 0}</td>
                <td className="py-3 px-4 font-mono text-right">₹{(s.gross ?? 0).toLocaleString()}</td>
                <td className="py-3 px-4 font-mono text-right text-brand-deep">₹{(s.commission ?? 0).toLocaleString()}</td>
                <td className="py-3 px-4 font-mono text-right font-semibold">₹{(s.net ?? 0).toLocaleString()}</td>
                <td className="py-3 px-4">
                  <StatusBadge status={settled.has(s.id) ? 'SETTLED' : (s.status || 'PENDING')} />
                </td>
                <td className="py-3 px-4 text-foreground-muted text-xs">{s.period ? new Date(s.period).toLocaleDateString() : '--'}</td>
              </>
            )}
          />
        </>
      )}
    </DashboardLayout>
  );
};

// ====================== ADMIN VERIFICATION PAGE ======================
const AdminVerificationPage: React.FC = () => {
  const [pending, setPending] = useState<any[]>([]);
  const [verified, setVerified] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setNotice('');
    const [vResp, uResp] = await Promise.all([
      httpAdmin.getPendingVerifications(),
      httpAdmin.getUsers({ role: 'FARMER', limit: 200 }),
    ]);
    setLoading(false);
    if (!vResp.success) { setError(vResp.message); return; }
    setPending(vResp.data || []);
    if (uResp.success) {
      setVerified((uResp.data?.users ?? []).filter((u: any) => u.role === 'FARMER' && u.status === 'ACTIVE').slice(0, 8));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleVerify = async (f: any, action: 'approve' | 'reject') => {
    setBusy(f.id);
    setNotice('');
    const resp = await httpAdmin.verifyFarmer(f.id, action);
    setBusy(null);
    if (!resp.success) { setNotice(resp.message || 'Action failed.'); return; }
    setNotice(`${f.user?.name ?? f.farmerId} ${action === 'approve' ? 'approved' : 'rejected'} — profile updated.`);
    load();
  };

  return (
    <DashboardLayout role="admin">
      <h1 className="font-display font-bold text-2xl text-foreground">Verification Queue</h1>
      <p className="text-foreground-secondary text-sm">Farmer KYC and land-record review. Approvals unlock marketplace listing privileges.</p>

      {loading && <Loading />}
      {error && <ErrorState message={error} onRetry={load} />}
      {!loading && !error && (
        <>
          {notice && <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800" data-testid="verify-notice">{notice}</div>}

          <div className="grid sm:grid-cols-3 gap-4 mt-5">
            <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{pending.length}</div><div className="text-xs text-foreground-secondary mt-1">Awaiting review</div></div>
            <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-green-600">{verified.length}+</div><div className="text-xs text-foreground-secondary mt-1">Verified farmers</div></div>
            <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-amber-600">{pending.filter((f: any) => (f.totalLandArea ?? 0) > 0).length}</div><div className="text-xs text-foreground-secondary mt-1">With land records attached</div></div>
          </div>

          <div className="space-y-3 mt-5">
            {pending.length === 0 ? <Empty text="No pending verifications — the queue is clear." />
              : pending.map((f: any) => (
                <div key={f.id} className="rounded-2xl border border-amber-200 bg-amber-50/30 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="font-semibold text-foreground">{f.user?.name || f.farmerId || f.id}</div>
                      <div className="text-xs text-foreground-secondary mt-1">{f.user?.email} · {f.user?.phone ?? 'no phone'}</div>
                      <div className="text-xs text-foreground-secondary">{f.village}, {f.district}, {f.state}</div>
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                        <span className="rounded-full border border-border bg-white px-2 py-0.5 font-mono">{f.farmerId ?? '—'}</span>
                        <span className="rounded-full border border-border bg-white px-2 py-0.5">Land: {f.totalLandArea ?? '—'} {f.landUnit ?? 'acres'}</span>
                        <span className="rounded-full border border-border bg-white px-2 py-0.5">Applied {new Date(f.createdAt).toLocaleDateString('en-IN')}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="lime" loading={busy === f.id} onClick={() => handleVerify(f, 'approve')}><Check className="w-3.5 h-3.5" /> Approve</Button>
                      <Button variant="danger" loading={busy === f.id} onClick={() => handleVerify(f, 'reject')}><X className="w-3.5 h-3.5" /> Reject</Button>
                    </div>
                  </div>
                </div>
              ))}
          </div>

          {verified.length > 0 && (
            <div className="mt-7">
              <h2 className="font-display font-bold text-lg text-foreground">Recently verified</h2>
              <p className="text-xs text-foreground-secondary">A sample of farmers already approved to trade.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {verified.map((u: any) => (
                  <span key={u.id} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-3 py-1.5 text-xs">
                    <span className="h-2 w-2 rounded-full bg-green-500" />{u.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
};

// ====================== BUYER TRACEABILITY PAGE ======================
const BuyerTraceabilityPage: React.FC = () => {
  const { version } = useSystem();
  const [code, setCode] = useState('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Batches come from the shared store, so anything the buyer actually ordered
  // is verifiable here.
  const recentBatches = useMemo(
    () => db.traceBatches.map((b: any) => ({ ...b, events: db.traceEvents.filter((e) => e.batchId === b.id) })),
    [version]
  );

  const doLookup = async () => {
    if (!code.trim()) return;
    setLoading(true);
    setError('');
    setData(null);
    const needle = code.trim().toLowerCase();
    const batch = db.traceBatches.find(
      (b) => b.batchCode.toLowerCase() === needle || b.id.toLowerCase() === needle
    );
    if (!batch) { setError('Batch not found. Please check the code and try again.'); setLoading(false); return; }
    const produce = db.produce.find((p) => p.id === batch.produceId);
    const quality = batch.qualityId ? db.quality.find((q) => q.id === batch.qualityId) : undefined;
    setData({
      ...batch,
      cropName: produce?.cropName ?? 'Produce',
      qualityGrade: quality?.grade ?? produce?.qualityGrade ?? 'N/A',
      farmerName: resolveSellerName(batch.farmerId, 'FARMER'),
      events: db.traceEvents
        .filter((e: any) => e.batchId === batch.id)
        .sort((a: any, b: any) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()),
    });
    setLoading(false);
  };

  return (
    <DashboardLayout role="buyer">
      <h1 className="font-display font-bold text-2xl text-foreground">Traceability</h1>
      <p className="text-foreground-secondary text-sm">Scan a QR code or enter a batch ID to verify produce origin and journey.</p>

      <Panel title="Lookup Batch" className="mt-5">
        <div className="flex gap-2">
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. KNX-TMT-2026-01000"
            className="flex-1 h-11 px-4 rounded-full border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh"
            onKeyDown={(e) => e.key === 'Enter' && doLookup()} />
          <Button onClick={doLookup} loading={loading}><Search className="w-4 h-4" /> Lookup</Button>
        </div>
        {error && <div className="text-red-500 text-sm mt-2">{error}</div>}
        {data && (
          <div className="mt-5 grid sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-brand-subtle border border-brand-fresh/30 p-4">
              <div className="text-[11px] font-mono uppercase text-brand-primary font-bold">Batch Code</div>
              <div className="font-mono text-lg text-foreground">{data.batchCode}</div>
              <div className="mt-2 text-sm text-foreground-secondary">Crop: {data.cropName}</div>
              <div className="text-sm text-foreground-secondary">Farmer: {data.farmerName}</div>
              <div className="text-sm text-foreground-secondary">Route: {data.origin || 'Farm'} → {data.destination || '—'}</div>
              <div className="text-sm text-foreground-secondary">Harvest: {data.harvestDate ? new Date(data.harvestDate).toLocaleDateString() : 'N/A'}</div>
              <div className="text-sm text-foreground-secondary">Quality: <span className="font-bold">Grade {data.qualityGrade || 'N/A'}</span></div>
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground mb-2">Journey Timeline</div>
              <div className="space-y-3">
                {(data.events || []).map((e: any, i: number) => (
                  <div key={i} className="flex gap-3">
                    <span className="w-2.5 h-2.5 mt-1.5 rounded-full bg-brand-fresh shrink-0" />
                    <div>
                      <div className="text-sm font-semibold text-foreground">{e.eventType}</div>
                      <div className="text-xs text-foreground-secondary">{e.description} {e.location ? `· ${e.location}` : ''}</div>
                      <div className="text-[10px] text-foreground-muted">{e.timestamp ? new Date(e.timestamp).toLocaleString() : ''}</div>
                    </div>
                  </div>
                ))}
                {(data.events || []).length === 0 && <Empty text="No events recorded for this batch." />}
              </div>
            </div>
          </div>
        )}
      </Panel>

      <Panel title="Your Tracked Batches" className="mt-5">
        <div className="space-y-2">
          {recentBatches.length === 0 ? <Empty text="No traceability batches recorded yet." />
            : recentBatches.slice(0, 12).map((b: any) => (
              <button key={b.id} onClick={() => { setCode(b.batchCode); }}
                className="w-full flex items-center justify-between gap-3 rounded-xl border border-border bg-white px-4 py-3 text-left hover:border-brand-fresh transition-colors">
                <div>
                  <div className="font-mono text-xs text-brand-deep">{b.batchCode}</div>
                  <div className="text-sm text-foreground mt-0.5">
                    {db.produce.find((p) => p.id === b.produceId)?.cropName ?? 'Produce'} · {b.origin} → {b.destination}
                  </div>
                </div>
                <div className="text-right text-[11px] text-foreground-muted shrink-0">
                  {b.events.length} events
                </div>
              </button>
            ))}
        </div>
      </Panel>
    </DashboardLayout>
  );
};

// ====================== BUYER MARKET PRICES PAGE ======================
// NOTE: this component is not routed — `BuyerPages.MarketPrices` points at
// `BuyerLiveMandiPage`. It is kept only until the dead-code sweep removes it,
// so no check-all work is invested here.
const BuyerMarketPricesPage: React.FC = () => {
  const [commodity, setCommodity] = useState('Tomato');
  const [state, setState] = useState('All');
  const { version } = useSystem();

  // Prices come from the seeded mandi feed. The seed stores one modal price per
  // crop/mandi/day, so the min/max band and day change are derived here from
  // that modal price plus the previous record for the same crop and mandi.
  const allPrices = useMemo(() => {
    const rows = [...db.marketPrices].sort((a, b) => a.date.localeCompare(b.date) || a.mandi.localeCompare(b.mandi));
    const lastByKey = new Map<string, number>();
    return rows.map((m) => {
      const key = `${m.crop}|${m.mandi}`;
      const prev = lastByKey.get(key);
      lastByKey.set(key, m.price);
      const change = prev ? Math.round(((m.price - prev) / prev) * 1000) / 10 : 0;
      return {
        id: m.id,
        commodity: m.crop,
        variety: m.region,
        state: m.region,
        district: m.region,
        market: m.mandi,
        minPrice: Math.round(m.price * 0.95),
        maxPrice: Math.round(m.price * 1.05),
        modalPrice: m.price,
        change,
        demand: change >= 2 ? 'high' : change <= -2 ? 'low' : 'medium',
        date: m.date,
      };
    });
  }, [version]);

  const commodities = useMemo(() => [...new Set(allPrices.map((m) => m.commodity))].sort(), [allPrices]);
  const states = useMemo(() => [...new Set(allPrices.map((m) => m.state))].sort(), [allPrices]);

  // Keep the selected commodity valid even if the seed does not contain it.
  const activeCommodity = commodities.includes(commodity) ? commodity : commodities[0] ?? 'All';
  const activeState = state === 'All' || states.includes(state) ? state : 'All';

  const prices = useMemo(
    () => allPrices.filter((m) => (activeCommodity === 'All' || m.commodity === activeCommodity) && (activeState === 'All' || m.state === activeState)),
    [allPrices, activeCommodity, activeState]
  );

  const stats = useMemo(() => ({
    avgPrice: prices.length ? Math.round(prices.reduce((s, m) => s + m.modalPrice, 0) / prices.length) : 0,
    trendingUp: prices.filter((m) => m.change > 0).length,
    trendingDown: prices.filter((m) => m.change < 0).length,
    highDemand: prices.filter((m) => m.demand === 'high').length,
  }), [prices]);

  const priceIds = useMemo(() => prices.map((m) => m.id), [prices]);

  return (
    <DashboardLayout role="buyer">
      <h1 className="font-display font-bold text-2xl text-foreground">Live Mandi Prices</h1>
      <p className="text-foreground-secondary text-sm">Real-time agricultural commodity prices from mandis across India.</p>

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
          <div className="rounded-xl border border-border bg-white p-3">
            <div className="text-[11px] text-foreground-muted uppercase tracking-wider">Avg Price</div>
            <div className="text-xl font-bold font-mono text-brand-deep">₹{stats.avgPrice?.toLocaleString()}</div>
            <div className="text-[11px] text-foreground-muted">per quintal</div>
          </div>
          <div className="rounded-xl border border-border bg-white p-3">
            <div className="text-[11px] text-foreground-muted uppercase tracking-wider">Trending Up</div>
            <div className="text-xl font-bold font-mono text-green-600">{stats.trendingUp}</div>
            <div className="text-[11px] text-green-600">commodities</div>
          </div>
          <div className="rounded-xl border border-border bg-white p-3">
            <div className="text-[11px] text-foreground-muted uppercase tracking-wider">Trending Down</div>
            <div className="text-xl font-bold font-mono text-red-500">{stats.trendingDown}</div>
            <div className="text-[11px] text-red-500">commodities</div>
          </div>
          <div className="rounded-xl border border-border bg-white p-3">
            <div className="text-[11px] text-foreground-muted uppercase tracking-wider">High Demand</div>
            <div className="text-xl font-bold font-mono text-amber-600">{stats.highDemand}</div>
            <div className="text-[11px] text-amber-600">commodities</div>
          </div>
        </div>
      )}

      <div className="flex gap-3 mt-4 flex-wrap">
        <select value={activeCommodity} onChange={(e) => setCommodity(e.target.value)} className="h-10 px-3 rounded-full border border-border bg-white text-sm">
          <option value="All">All Commodities</option>
          {commodities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={activeState} onChange={(e) => setState(e.target.value)} className="h-10 px-3 rounded-full border border-border bg-white text-sm">
          <option value="All">All States</option>
          {states.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="mt-5 rounded-2xl border border-border overflow-hidden">
        <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-foreground-muted border-b border-border bg-background-secondary/40">
                <th className="py-3 px-4">Commodity</th>
                <th className="py-3 px-4">State / District</th>
                <th className="py-3 px-4">Market</th>
                <th className="py-3 px-4">Min</th>
                <th className="py-3 px-4">Max</th>
                <th className="py-3 px-4">Modal</th>
                <th className="py-3 px-4">Change</th>
                <th className="py-3 px-4">Demand</th>
              </tr>
            </thead>
          <tbody className="divide-y divide-border/60">
            {prices.length === 0 ? <tr><td colSpan={8} className="py-8 text-center text-foreground-secondary">No price data available for selected filters.</td></tr>
              : prices.map((m: any) => (
                <tr key={m.id} className="hover:bg-background-secondary/30 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-foreground">{m.commodity}</div>
                    <div className="text-[10px] text-foreground-muted">{m.date}</div>
                  </td>
                  <td className="py-3 px-4 text-foreground-secondary">{m.state}</td>
                  <td className="py-3 px-4 font-medium">{m.market}</td>
                  <td className="py-3 px-4 font-mono">₹{m.minPrice.toLocaleString()}</td>
                  <td className="py-3 px-4 font-mono">₹{m.maxPrice.toLocaleString()}</td>
                  <td className="py-3 px-4 font-mono font-bold text-brand-deep">₹{m.modalPrice.toLocaleString()}</td>
                  <td className="py-3 px-4">
                    <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${m.change >= 0 ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
                      {m.change >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                      {m.change >= 0 ? '+' : ''}{m.change}%
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${m.demand === 'high' ? 'bg-amber-50 text-amber-700' : m.demand === 'medium' ? 'bg-blue-50 text-blue-600' : 'bg-gray-50 text-gray-600'}`}>
                      {m.demand.toUpperCase()}
                    </span>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
};

// ====================== FPO ANALYTICS PAGE ======================
const FpoAnalyticsPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    httpFpo.getAnalytics().then((r) => {
      setLoading(false);
      if (r.success) setData(r.data);
      else setError(r.message);
    });
  }, []);

  if (loading) return <DashboardLayout role="fpo"><Loading text="Loading analytics..." /></DashboardLayout>;
  if (error) return <DashboardLayout role="fpo"><ErrorState message={error} /></DashboardLayout>;
  if (!data) return <DashboardLayout role="fpo"><Empty text="No analytics data available." /></DashboardLayout>;

  return (
    <DashboardLayout role="fpo">
      <h1 className="font-display font-bold text-2xl text-foreground">Analytics</h1>
      <p className="text-foreground-secondary text-sm">FPO performance insights and farmer supply analytics.</p>
      <div className="grid sm:grid-cols-4 gap-4 mt-5">
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.totalFarmers ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Member Farmers</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.totalInventory ?? 0} KG</div><div className="text-xs text-foreground-secondary mt-1">Total Inventory</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.activeOrders ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Active Orders</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">₹{((data.totalRevenue ?? 0) / 100000).toFixed(2)}L</div><div className="text-xs text-foreground-secondary mt-1">Revenue</div></div>
      </div>
      {data.inventoryByCrop?.length > 0 && (
        <Panel title="Inventory Distribution" className="mt-5">
          <div className="space-y-3">
            {data.inventoryByCrop.map((i: any) => (
              <div key={i.cropName} className="flex items-center gap-3">
                <div className="w-28 text-sm text-foreground-secondary">{i.cropName}</div>
                <div className="flex-1 h-2 bg-background-secondary rounded-full overflow-hidden">
                  <div className="h-full bg-brand-fresh rounded-full" style={{ width: `${Math.min(100, (i.available / Math.max(1, data.totalInventory)) * 100)}%` }} />
                </div>
                <div className="w-20 text-right font-mono text-sm text-foreground">{i.available} KG</div>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </DashboardLayout>
  );
};

// ====================== FPO BUYERS PAGE ======================
const FPO_BUYER_COLUMNS: DataTableColumn[] = [
  { key: 'buyer', label: 'Buyer' },
  { key: 'orders', label: 'Orders', align: 'right' },
  { key: 'value', label: 'Total Value', align: 'right' },
  { key: 'last', label: 'Last Order', hideOnMobile: true },
];

const FpoBuyersPage: React.FC = () => {
  const { version } = useSystem();
  const [error, setError] = useState('');
  const [bulkNotice, setBulkNotice] = useState('');

  // Buyers the FPO actually trades with, derived from the shared order book so
  // a new buyer order shows up here without a reload.
  const orders = useMemo(
    () => fpoOrderScope(getActorIds('FPO').fpoId).map(decorateOrder),
    [version]
  );

  const byBuyer = useMemo(() => {
    const map = new Map<string, { buyerId: string; name: string; orders: number; value: number; lastOrder: string }>();
    orders.forEach((o: any) => {
      const cur = map.get(o.buyerId) ?? { buyerId: o.buyerId, name: o.buyer?.name ?? o.buyerId, orders: 0, value: 0, lastOrder: o.createdAt };
      cur.orders += 1;
      cur.value += o.totalAmount ?? 0;
      if (new Date(o.createdAt) > new Date(cur.lastOrder)) cur.lastOrder = o.createdAt;
      map.set(o.buyerId, cur);
    });
    return [...map.values()].sort((a, b) => b.value - a.value);
  }, [orders]);

  const buyerIds = useMemo(() => byBuyer.map((b) => b.buyerId), [byBuyer]);

  const bulkBuyerDigest = (ids: readonly string[]) => {
    const picked = byBuyer.filter((b) => ids.includes(b.buyerId));
    const value = picked.reduce((s, b) => s + b.value, 0);
    const count = picked.reduce((s, b) => s + b.orders, 0);
    setBulkNotice(`Digest ready for ${picked.length} buyer${picked.length === 1 ? '' : 's'} · ${count} order${count === 1 ? '' : 's'} · ₹${value.toLocaleString()} lifetime value.`);
  };

  return (
    <DashboardLayout role="fpo">
      <h1 className="font-display font-bold text-2xl text-foreground">Buyers</h1>
      <p className="text-foreground-secondary text-sm">Buyer orders received and their status.</p>

      {error && <ErrorState message={error} onRetry={() => setError('')} />}

      {bulkNotice && (
        <p className="text-xs text-foreground-secondary mt-3" data-testid="fpo-buyers-bulk-notice">{bulkNotice}</p>
      )}

      <DataTable
        noun="buyer"
        rows={byBuyer}
        allIds={buyerIds}
        getId={(b) => b.buyerId}
        columns={FPO_BUYER_COLUMNS}
        emptyMessage="No buyers yet. Orders placed on your marketplace listings appear here."
        testIdPrefix="fpo-buyers"
        bulkActions={(ids, clear) => (
          <Button variant="soft" className="text-xs py-1.5" data-testid="fpo-buyers-bulk-digest"
            onClick={() => { bulkBuyerDigest(ids as readonly string[]); clear(); }}>Build buyer digest</Button>
        )}
        renderCells={(b) => (
          <>
            <td className="py-3 px-4 font-medium text-foreground">{b.name}</td>
            <td className="py-3 px-4 font-mono text-right">{b.orders}</td>
            <td className="py-3 px-4 font-mono text-brand-deep font-semibold text-right">₹{b.value.toLocaleString()}</td>
            <td className="py-3 px-4 text-foreground-muted text-xs hidden md:table-cell">{new Date(b.lastOrder).toLocaleDateString()}</td>
          </>
        )}
      />

      <Panel title="Recent Buyer Orders" className="mt-5">
        <div className="space-y-2">
          {orders.length === 0 ? <Empty text="No buyer orders yet." />
            : orders.slice(0, 10).map((o: any) => (
              <div key={o.id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-white px-4 py-3">
                <div>
                  <div className="font-mono text-xs text-brand-deep">{o.id}</div>
                  <div className="text-sm text-foreground mt-0.5">{o.buyer?.name || o.buyerId}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm font-semibold text-foreground">₹{o.totalAmount?.toLocaleString()}</div>
                  <div className="mt-0.5"><StatusBadge status={o.status} /></div>
                </div>
              </div>
            ))}
        </div>
      </Panel>
    </DashboardLayout>
  );
};

// ====================== FPO LOGISTICS PAGE ======================
const FpoLogisticsPage: React.FC = () => {
  const ds = useDataService();
  const { version } = useSystem();
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [tab, setTab] = useState<'active' | 'delivered' | 'partners'>('active');
  const [bulkNotice, setBulkNotice] = useState('');

  // Shipments are the FPO's real orders, read straight from the shared store so
  // this page tracks the same records as the FPO orders page. Tracking records
  // are attached here so the timeline and ETA reflect what was actually booked.
  const orders = useMemo(
    () =>
      fpoOrderScope(getActorIds('FPO').fpoId)
        .map(decorateOrder)
        .map((o) => {
          const shipment = db.shipments.find((s) => s.orderId === o.id);
          return {
            ...o,
            shipment,
            eta: shipment?.estimatedDelivery ?? o.deliveredAt ?? '',
            carrier: shipment?.pickupLocation ? 'Assigned partner' : '',
          };
        }),
    [version]
  );

  const advance = async (id: string, status: 'SHIPPED' | 'DELIVERED') => {
    setActionLoading(id);
    setError('');
    const res: any = await ds.updateOrderStatus(id, status);
    if (!res || res.error) setError(res?.error ?? 'Could not update the shipment.');
    setActionLoading(null);
  };

  // ESCROW_FUNDED is the post-payment "paid, awaiting fulfilment" state the
  // procurement flow lands on — without it here a paid order had no ship button.
  const activeShipments = orders.filter((o: any) => ['CONFIRMED', 'ESCROW_FUNDED', 'PROCESSING', 'PACKED', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(o.status));
  const deliveredOrders = orders.filter((o: any) => ['DELIVERED', 'COMPLETED'].includes(o.status));

  // Selection covers the shipments the active tab is showing; `allIds` spans
  // every shipment so switching tabs does not silently discard picks.
  const activeShipmentIds = useMemo(() => activeShipments.map((o: any) => o.id), [activeShipments]);
  const allShipmentIds = useMemo(() => orders.map((o: any) => o.id), [orders]);
  const shipmentSelection = useSelection({ ids: activeShipmentIds, allIds: allShipmentIds });

  const bulkAdvance = async (ids: readonly string[], status: 'SHIPPED' | 'DELIVERED') => {
    const picked = activeShipments.filter((o: any) => ids.includes(o.id));
    setBulkNotice(`Updating ${picked.length} shipment${picked.length === 1 ? '' : 's'}...`);
    let ok = 0;
    for (const o of picked) {
      const res: any = await ds.updateOrderStatus(o.id, status);
      if (!res || !res.error) ok += 1;
    }
    setBulkNotice(`${ok} of ${picked.length} shipment${picked.length === 1 ? '' : 's'} marked ${status}.`);
  };

  // Transport partners are the platform's real vehicle fleet (driver + vehicle),
  // fetched from the backend rather than a hardcoded demo list.
  const [transportPartners, setTransportPartners] = useState<any[]>([]);
  useEffect(() => {
    let alive = true;
    httpLogistics.vehicles()
      .then((res: any) => {
        const list = res?.data?.vehicles ?? res?.vehicles ?? [];
        if (alive) setTransportPartners(list.map((v: any) => ({
          id: v.id, name: v.driverName, phone: v.driverPhone, registration: v.registration,
          type: v.type, capacityKg: v.capacityKg, refrigerated: v.refrigerated,
          status: v.status, baseLocation: v.baseLocation,
        })));
      })
      .catch(() => { if (alive) setTransportPartners([]); });
    return () => { alive = false; };
  }, [version]);

  // ETA comes from the shipment record when one exists; otherwise it is derived
  // deterministically from the order id so it stays stable across re-renders.
  const getETA = (order: any) => {
    if (order.eta) return new Date(order.eta).toLocaleDateString();
    const hash = order.id.split('').reduce((a: number, c: string) => a + c.charCodeAt(0), 0);
    const d = new Date();
    d.setDate(d.getDate() + (hash % 3) + 1);
    return d.toLocaleDateString();
  };

  const getTimeline = (order: any) => [
    { step: 'Order Confirmed', done: true, time: order.createdAt },
    { step: 'Processing', done: ['PROCESSING', 'PACKED', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(order.status), time: null },
    { step: 'Packed & Ready', done: ['PACKED', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(order.status), time: null },
    { step: 'Shipped', done: ['SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(order.status), time: null },
    { step: 'In Transit', done: ['IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(order.status), time: null },
    { step: 'Delivered', done: order.status === 'DELIVERED' || order.status === 'COMPLETED', time: null },
  ];

  return (
    <DashboardLayout role="fpo">
      <div className="flex items-end justify-between">
        <div><h1 className="font-display font-bold text-2xl text-foreground">Logistics</h1><p className="text-foreground-secondary text-sm">Active shipments, delivery tracking, and transport partner management.</p></div>
      </div>

      <div className="grid grid-cols-3 gap-3 mt-5">
        <div className="rounded-2xl bg-white border border-border p-5">
          <div className="text-2xl font-display font-extrabold text-brand-deep">{activeShipments.length}</div>
          <div className="text-xs text-foreground-secondary mt-1">Active Shipments</div>
        </div>
        <div className="rounded-2xl bg-white border border-border p-5">
          <div className="text-2xl font-display font-extrabold text-brand-deep">{deliveredOrders.length}</div>
          <div className="text-xs text-foreground-secondary mt-1">Delivered</div>
        </div>
        <div className="rounded-2xl bg-white border border-border p-5">
          <div className="text-2xl font-display font-extrabold text-brand-deep">{transportPartners.length}</div>
          <div className="text-xs text-foreground-secondary mt-1">Transport Partners</div>
        </div>
      </div>

      <div className="flex gap-2 mt-5">
        {([['active', 'Active Shipments'], ['delivered', 'Delivered'], ['partners', 'Transport Partners']] as const).map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)} className={`px-5 py-2.5 rounded-full text-sm font-semibold transition-colors ${tab === t ? 'bg-brand-deep text-white' : 'bg-white border border-border text-foreground hover:bg-background-secondary'}`}>{label}</button>
        ))}
      </div>

      {error && <ErrorState message={error} onRetry={() => setError('')} />}

      {bulkNotice && (
        <p className="text-xs text-foreground-secondary mt-3" data-testid="fpo-logistics-bulk-notice">{bulkNotice}</p>
      )}

      {tab === 'active' && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <CheckAllCheckbox
              summary={shipmentSelection.summary}
              onToggleAll={shipmentSelection.toggleAll}
              noun="shipments"
              testId="fpo-logistics-check-all"
            />
            <span className="text-xs text-foreground-muted font-mono" data-testid="fpo-logistics-rowcount">
              {activeShipments.length} of {orders.length} shipments shown
            </span>
          </div>

          <CheckAllStatus
            summary={shipmentSelection.summary}
            selectedIds={shipmentSelection.selected}
            idPrefix="fpo-logistics-check-all"
          />

          <CheckAllBar
            summary={shipmentSelection.summary}
            noun="shipment"
            onClear={shipmentSelection.clear}
            onInvert={shipmentSelection.invert}
            idPrefix="fpo-logistics-check-all"
            selectedIds={shipmentSelection.selected}
            actions={(ids, clear) => (
              <>
                <Button variant="lime" className="text-xs py-1.5" data-testid="fpo-logistics-bulk-ship"
                  onClick={async () => { await bulkAdvance(ids, 'SHIPPED'); clear(); }}>Mark shipped</Button>
                <Button className="text-xs py-1.5" data-testid="fpo-logistics-bulk-deliver"
                  onClick={async () => { await bulkAdvance(ids, 'DELIVERED'); clear(); }}>Mark delivered</Button>
              </>
            )}
          />

          {activeShipments.length === 0 ? <Empty text="No active shipments." />
            : activeShipments.map((o: any) => {
              const timeline = getTimeline(o);
              const checked = shipmentSelection.selectedSet.has(o.id);
              return (
                <div
                  key={o.id}
                  className={`rounded-2xl border p-4 ${checked ? 'border-brand-fresh bg-brand-subtle/40' : 'border-border bg-white'}`}
                  data-testid="fpo-logistics-card"
                  data-row-id={o.id}
                  data-checked={checked ? 'true' : 'false'}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="pt-0.5">
                      <Checkbox
                        checked={checked}
                        onChange={() => shipmentSelection.toggle(o.id)}
                        label={`Select shipment ${o.id}`}
                        testId={`fpo-logistics-check-${o.id}`}
                      />
                    </div>
                    <div className="flex-1">
                      <div className="font-mono text-sm text-brand-deep font-semibold">{o.id}</div>
                      <div className="text-sm text-foreground mt-0.5">{o.items?.map((it: any) => `${it.quantity} KG ${it.produce?.cropName || ''}`).join(', ')}</div>
                      <div className="text-xs text-foreground-muted mt-0.5">{o.deliveryLocation || 'Delivery location'} · Buyer: {o.buyer?.name || 'N/A'}</div>
                    </div>
                    <div className="text-right">
                      <StatusBadge status={o.status} />
                      <div className="text-xs text-foreground-muted mt-1">ETA: {getETA(o)}</div>
                    </div>
                  </div>
                  <div className="mt-3">
                    <div className="flex items-center gap-1">
                      {timeline.map((step, i) => (
                        <React.Fragment key={step.step}>
                          <div className={`flex flex-col items-center ${i > 0 ? 'ml-1' : ''}`}>
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${step.done ? 'bg-brand-fresh text-white' : 'bg-border text-foreground-muted'}`}>
                              {step.done ? '✓' : i + 1}
                            </div>
                            <div className="text-[9px] text-foreground-muted mt-0.5 text-center leading-tight">{step.step}</div>
                          </div>
                          {i < timeline.length - 1 && <div className={`flex-1 h-0.5 mt-[-12px] ${timeline[i + 1].done ? 'bg-brand-fresh' : 'bg-border'}`} style={{ minWidth: 8 }} />}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {['CONFIRMED', 'PROCESSING', 'PACKED'].includes(o.status) && (
                      <Button variant="lime" onClick={() => advance(o.id, 'SHIPPED')} disabled={actionLoading === o.id} loading={actionLoading === o.id} className="text-xs py-1.5">
                        <Truck className="w-3.5 h-3.5" /> Mark Shipped
                      </Button>
                    )}
                    {['SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(o.status) && (
                      <Button onClick={() => advance(o.id, 'DELIVERED')} disabled={actionLoading === o.id} loading={actionLoading === o.id} className="text-xs py-1.5">
                        <Check className="w-3.5 h-3.5" /> Mark Delivered
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {tab === 'delivered' && (
        <div className="mt-5 space-y-3">
          {deliveredOrders.length === 0 ? <Empty text="No delivered orders yet." />
            : deliveredOrders.slice(0, 10).map((o: any) => (
              <div key={o.id} className="rounded-2xl border border-border bg-white p-4 flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                  <Check className="w-5 h-5 text-green-600" />
                </div>
                <div className="flex-1">
                  <div className="font-mono text-sm text-brand-deep">{o.id}</div>
                  <div className="text-xs text-foreground-secondary">{o.items?.map((it: any) => `${it.quantity} KG ${it.produce?.cropName}`).join(', ')}</div>
                </div>
                <div className="text-right">
                  <StatusBadge status={o.status} />
                  <div className="text-[10px] text-foreground-muted mt-0.5">{o.deliveredAt ? new Date(o.deliveredAt).toLocaleDateString() : ''}</div>
                </div>
              </div>
            ))}
        </div>
      )}

      {tab === 'partners' && (
        <div className="mt-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {transportPartners.length === 0 && <Empty text="No vehicles registered yet." />}
          {transportPartners.map((p: any) => (
            <div key={p.id} className="rounded-2xl border border-border bg-white p-4">
              <div className="flex items-start justify-between">
                <div className="w-10 h-10 rounded-full bg-brand-subtle flex items-center justify-center">
                  <Truck className="w-5 h-5 text-brand-deep" />
                </div>
                <span className="px-2 py-0.5 rounded-full bg-green-50 text-green-700 text-[11px] font-semibold">{p.status ?? 'AVAILABLE'}</span>
              </div>
              <div className="font-semibold text-foreground mt-3">{p.name}</div>
              <div className="text-xs text-foreground-secondary mt-0.5">{p.registration} · {p.type}</div>
              <div className="text-xs text-foreground-secondary mt-1">Capacity {Number(p.capacityKg ?? 0).toLocaleString('en-IN')} kg{p.refrigerated ? ' · refrigerated' : ''}</div>
              <div className="text-xs text-foreground-muted mt-2">{p.phone || p.baseLocation}</div>
              <Button variant="lime" className="w-full mt-3 text-xs py-2"><Phone className="w-3 h-3" /> Contact</Button>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
};

// ====================== FPO PROCUREMENT PAGE ======================
const FPO_PROCUREMENT_COLUMNS: DataTableColumn[] = [
  { key: 'farmer', label: 'Farmer' },
  { key: 'location', label: 'Location' },
  { key: 'crops', label: 'Active Crops' },
  { key: 'listings', label: 'Listings', align: 'right' },
];

const FpoProcurementPage: React.FC = () => {
  const { version } = useSystem();
  const [selectedFarmer, setSelectedFarmer] = useState<any>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [farmerCode, setFarmerCode] = useState('');
  const [notice, setNotice] = useState('');
  const [bulkNotice, setBulkNotice] = useState('');

  const fpoId = getActorIds('FPO').fpoId;

  // Procurement works off the same membership roster as the Farmers page, with
  // each member's live listings attached so collection can be planned.
  const farmers = useMemo(() => {
    if (!fpoId) return [] as any[];
    return db.fpoFarmers
      .filter((m) => m.fpoId === fpoId)
      .map((m) => db.farmers.find((f) => f.id === m.farmerId))
      .filter(Boolean)
      .map((profile: any) => {
        const produce = db.produce.filter((p) => p.farmerId === profile.id && p.status === 'ACTIVE');
        return {
          id: profile.id,
          code: profile.code,
          name: db.users.find((u) => u.id === profile.userId)?.name ?? profile.code,
          phone: db.users.find((u) => u.id === profile.userId)?.phone ?? '—',
          village: profile.village,
          district: profile.district,
          produce,
        };
      });
  }, [fpoId, version]);

  const addFarmer = () => {
    const code = farmerCode.trim();
    if (!code) return;
    const profile = db.farmers.find((f) => f.code.toLowerCase() === code.toLowerCase());
    if (!profile) { setNotice(`No farmer found with code "${code}".`); return; }
    if (db.fpoFarmers.some((m) => m.fpoId === fpoId && m.farmerId === profile.id)) {
      setNotice(`${profile.code} is already in your network.`);
      return;
    }
    db.fpoFarmers.push({ fpoId, farmerId: profile.id });
    setFarmerCode('');
    setShowAdd(false);
    setNotice(`${profile.code} added to your procurement network.`);
    emit();
  };

  const topCrop = useMemo(() => {
    const counts = new Map<string, number>();
    farmers.forEach((f: any) => f.produce.forEach((p: any) => counts.set(p.cropName, (counts.get(p.cropName) ?? 0) + p.availableQuantity)));
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  }, [farmers]);

  const farmerIds = useMemo(() => farmers.map((f: any) => f.id), [farmers]);

  const bulkProcurementPlan = (ids: readonly string[]) => {
    const picked = farmers.filter((f: any) => ids.includes(f.id));
    const kg = picked.reduce((s: number, f: any) => s + f.produce.reduce((t: number, p: any) => t + (p.availableQuantity || 0), 0), 0);
    const listings = picked.reduce((s: number, f: any) => s + f.produce.length, 0);
    setBulkNotice(`Collection plan drafted for ${picked.length} farmer${picked.length === 1 ? '' : 's'} · ${listings} listing${listings === 1 ? '' : 's'} · ${kg.toLocaleString()} KG to collect.`);
  };

  return (
    <DashboardLayout role="fpo">
      <div className="flex items-end justify-between">
        <div><h1 className="font-display font-bold text-2xl text-foreground">Procurement</h1><p className="text-foreground-secondary text-sm">Manage farmer relationships and coordinate produce collection.</p></div>
        <Button onClick={() => setShowAdd(true)}><Plus className="w-4 h-4" /> Add Farmer</Button>
      </div>

      <Panel title="AI Recommendations" className="mt-5">
        <Recommendation text={topCrop
          ? `Your network is holding ${topCrop[1]} KG of ${topCrop[0]}. Consider aggregating it now while the mandi price is favourable.`
          : 'Add member farmers to start receiving procurement recommendations.'} />
      </Panel>

      {notice && <p className="text-xs text-foreground-secondary mt-2">{notice}</p>}
      {bulkNotice && <p className="text-xs text-foreground-secondary mt-2" data-testid="fpo-procurement-bulk-notice">{bulkNotice}</p>}

      <DataTable
        noun="farmer"
        rows={farmers}
        allIds={farmerIds}
        getId={(f: any) => f.id}
        columns={FPO_PROCUREMENT_COLUMNS}
        emptyMessage="No farmers in your network. Add farmers by their code."
        testIdPrefix="fpo-procurement"
        bulkActions={(ids, clear) => (
          <Button variant="soft" className="text-xs py-1.5" data-testid="fpo-procurement-bulk-plan"
            onClick={() => { bulkProcurementPlan(ids as readonly string[]); clear(); }}>Draft collection plan</Button>
        )}
        renderCells={(f: any) => (
          <>
            <td className="py-3 px-4 font-medium text-foreground">
              <button type="button" className="hover:text-brand-primary hover:underline" onClick={() => setSelectedFarmer(f)}>
                {f.name} <span className="text-foreground-muted text-xs font-mono">({f.code})</span>
              </button>
            </td>
            <td className="py-3 px-4 text-foreground-secondary text-xs">{f.village}, {f.district}</td>
            <td className="py-3 px-4">
              <div className="flex flex-wrap gap-1">
                {f.produce.slice(0, 2).map((p: any) => (
                  <span key={p.id} className="px-2 py-0.5 rounded-full bg-brand-fresh/15 text-brand-primary text-[10px] font-bold">{p.cropName}</span>
                ))}
                {f.produce.length === 0 && <span className="text-xs text-foreground-muted">No active listings</span>}
                {f.produce.length > 2 && <span className="text-[10px] text-foreground-muted">+{f.produce.length - 2}</span>}
              </div>
            </td>
            <td className="py-3 px-4 font-mono text-right">{f.produce.length}</td>
          </>
        )}
      />

      <Modal open={!!selectedFarmer} onClose={() => setSelectedFarmer(null)} title={selectedFarmer ? `${selectedFarmer.name} (${selectedFarmer.code})` : ''}>
        {selectedFarmer && (
          <div className="space-y-3">
            <div className="text-sm text-foreground-secondary">{selectedFarmer.village}, {selectedFarmer.district} · {selectedFarmer.phone}</div>
            {selectedFarmer.produce.length === 0 ? <Empty text="This farmer has no active listings." />
              : selectedFarmer.produce.map((p: any) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-border bg-white px-4 py-3">
                  <div>
                    <div className="font-semibold text-foreground">{p.cropName}</div>
                    <div className="text-xs text-foreground-secondary">{p.availableQuantity} KG available · Grade {p.qualityGrade ?? '—'}</div>
                  </div>
                  <div className="font-mono text-sm text-brand-deep">₹{p.expectedPrice}/kg</div>
                </div>
              ))}
          </div>
        )}
      </Modal>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add Farmer to Network">
        <div className="space-y-3">
          <p className="text-sm text-foreground-secondary">Enter the farmer's registration code to add them to your FPO network.</p>
          <Field label="Farmer Code">
            <input value={farmerCode} onChange={(e) => setFarmerCode(e.target.value)} placeholder="e.g. F102"
              className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
          </Field>
          <Button onClick={addFarmer} className="w-full" variant="lime">Add Farmer</Button>
        </div>
      </Modal>
    </DashboardLayout>
  );
};

// ====================== ADMIN FPOs PAGE ======================
const ADMIN_FPO_COLUMNS: DataTableColumn[] = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email', hideOnMobile: true },
  { key: 'status', label: 'Status' },
  { key: 'created', label: 'Created' },
];

const AdminFposPage: React.FC = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    // `limit` keeps the whole set visible; the endpoint pages at 20 otherwise.
    httpAdmin.getUsers({ role: 'FPO', limit: 500 }).then((r) => {
      setLoading(false);
      if (r.success) {
        const rows = r.data.users || [];
        setUsers(rows);
        setTotal(typeof r.data.total === 'number' ? r.data.total : rows.length);
      } else setError(r.message);
    });
  }, []);

  const allIds = useMemo(() => users.map((u: any) => u.id), [users]);

  return (
    <DashboardLayout role="admin">
      <h1 className="font-display font-bold text-2xl text-foreground">FPOs</h1>
      <p className="text-foreground-secondary text-sm">
        All registered FPOs on the platform.
        {total !== null && (
          <span className="ml-1 text-foreground-muted" data-testid="admin-fpos-total">
            Showing {users.length} of {total} FPOs.
          </span>
        )}
      </p>

      {loading && <Loading />}
      {error && <ErrorState message={error} />}
      {!loading && !error && (
        <DataTable
          noun="FPO"
          plural="FPOs"
          rows={users}
          allIds={allIds}
          getId={(u: any) => u.id}
          columns={ADMIN_FPO_COLUMNS}
          emptyMessage="No FPOs registered."
          testIdPrefix="admin-fpos"
          renderCells={(u: any) => (
            <>
              <td className="py-3 px-4 font-medium text-foreground">{u.name}</td>
              <td className="py-3 px-4 text-foreground-secondary hidden md:table-cell">{u.email}</td>
              <td className="py-3 px-4"><StatusBadge status={u.status} /></td>
              <td className="py-3 px-4 text-foreground-muted text-xs">{new Date(u.createdAt).toLocaleDateString()}</td>
            </>
          )}
        />
      )}
    </DashboardLayout>
  );
};

// ====================== ADMIN BUYERS PAGE ======================
const ADMIN_BUYER_COLUMNS: DataTableColumn[] = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email', hideOnMobile: true },
  { key: 'status', label: 'Status' },
  { key: 'created', label: 'Created' },
];

const AdminBuyersPage: React.FC = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    // `limit` keeps the whole set visible; the endpoint pages at 20 otherwise.
    httpAdmin.getUsers({ role: 'BUYER', limit: 500 }).then((r) => {
      setLoading(false);
      if (r.success) {
        const rows = r.data.users || [];
        setUsers(rows);
        setTotal(typeof r.data.total === 'number' ? r.data.total : rows.length);
      } else setError(r.message);
    });
  }, []);

  const allIds = useMemo(() => users.map((u: any) => u.id), [users]);

  return (
    <DashboardLayout role="admin">
      <h1 className="font-display font-bold text-2xl text-foreground">Buyers</h1>
      <p className="text-foreground-secondary text-sm">
        All registered buyers on the platform.
        {total !== null && (
          <span className="ml-1 text-foreground-muted" data-testid="admin-buyers-total">
            Showing {users.length} of {total} buyers.
          </span>
        )}
      </p>

      {loading && <Loading />}
      {error && <ErrorState message={error} />}
      {!loading && !error && (
        <DataTable
          noun="buyer"
          rows={users}
          allIds={allIds}
          getId={(u: any) => u.id}
          columns={ADMIN_BUYER_COLUMNS}
          emptyMessage="No buyers registered."
          testIdPrefix="admin-buyers"
          renderCells={(u: any) => (
            <>
              <td className="py-3 px-4 font-medium text-foreground">{u.name}</td>
              <td className="py-3 px-4 text-foreground-secondary hidden md:table-cell">{u.email}</td>
              <td className="py-3 px-4"><StatusBadge status={u.status} /></td>
              <td className="py-3 px-4 text-foreground-muted text-xs">{new Date(u.createdAt).toLocaleDateString()}</td>
            </>
          )}
        />
      )}
    </DashboardLayout>
  );
};

// ====================== ADMIN PRODUCE PAGE ======================
const AdminProducePage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [listings, setListings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('ALL');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [ov, ls] = await Promise.all([
      httpAdmin.getOverview(),
      httpAdmin.getListings({ status, q: query || undefined, limit: 100 }),
    ]);
    setLoading(false);
    if (ov.success) setData(ov.data);
    else setError(ov.message);
    if (ls.success) setListings(ls.data?.listings || []);
  }, [status, query]);

  useEffect(() => { load(); }, [load]);

  if (loading && !data) return <DashboardLayout role="admin"><Loading text="Loading produce..." /></DashboardLayout>;
  if (error) return <DashboardLayout role="admin"><ErrorState message={error} onRetry={load} /></DashboardLayout>;

  const unitKg = (l: any) => (l.unit === 'qtl' ? Number(l.availableQuantity ?? 0) * 100 : Number(l.availableQuantity ?? 0));
  const totalKg = listings.reduce((s, l) => s + unitKg(l), 0);
  const statuses = ['ALL', 'ACTIVE', 'DRAFT', 'SOLD_OUT', 'CANCELLED'];

  return (
    <DashboardLayout role="admin">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-foreground">Produce</h1>
          <p className="text-foreground-secondary text-sm">All marketplace produce listings across the platform.</p>
        </div>
        <Button variant="soft" onClick={load}><RefreshCw className="w-4 h-4" /> Refresh</Button>
      </div>

      <div className="grid sm:grid-cols-4 gap-4 mt-5">
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data?.totalListings ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Total Listings</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-green-600">{data?.activeListings ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Active</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-red-500">{data?.soldOut ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Sold Out</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{(totalKg / 1000).toFixed(1)} t</div><div className="text-xs text-foreground-secondary mt-1">Available ({listings.length} shown)</div></div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mt-5">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search crop or location..."
          className="flex-1 h-11 px-4 rounded-xl border border-border bg-white text-sm"
          data-testid="admin-produce-search"
        />
        <div className="flex gap-2 flex-wrap">
          {statuses.map((s) => (
            <button key={s} onClick={() => setStatus(s)} data-testid={`admin-produce-status-${s}`} className={`px-4 py-2 rounded-full text-sm ${status === s ? 'bg-brand-deep text-white' : 'bg-white border border-border text-foreground-secondary'}`}>
              {s === 'ALL' ? 'All' : s.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-border bg-white overflow-hidden">
        {listings.length === 0 ? (
          <div className="p-8"><Empty text="No listings match this filter." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-background-secondary text-foreground-secondary text-xs uppercase">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Crop</th>
                  <th className="text-left px-4 py-3 font-semibold">Seller</th>
                  <th className="text-left px-4 py-3 font-semibold">Location</th>
                  <th className="text-right px-4 py-3 font-semibold">Available</th>
                  <th className="text-right px-4 py-3 font-semibold">Price</th>
                  <th className="text-center px-4 py-3 font-semibold">Grade</th>
                  <th className="text-center px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {listings.map((l) => (
                  <tr key={l.id} className="border-t border-border hover:bg-background-secondary/50" data-testid={`admin-produce-row-${l.cropName}`}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-foreground">{l.cropName}</div>
                      {l.variety && <div className="text-xs text-foreground-muted">{l.variety}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-foreground">{l.sellerName}</div>
                      <div className="text-xs text-foreground-muted">{l.sellerType}{l.sellerCode ? ` · ${l.sellerCode}` : ''}</div>
                    </td>
                    <td className="px-4 py-3 text-foreground-secondary">{l.location || '—'}</td>
                    <td className="px-4 py-3 text-right font-mono text-foreground">{l.availableQuantity} {l.unit}</td>
                    <td className="px-4 py-3 text-right font-mono text-brand-deep">₹{l.expectedPrice}/{l.unit}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-2 py-0.5 rounded-full bg-brand-fresh/15 text-brand-primary text-xs font-semibold">{l.qualityGrade}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${l.status === 'ACTIVE' ? 'bg-green-50 text-green-700' : l.status === 'SOLD_OUT' ? 'bg-red-50 text-red-600' : 'bg-gray-100 text-gray-600'}`}>{l.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

// ====================== ADMIN ANALYTICS PAGE ======================
const AdminAnalyticsPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    httpAdmin.getOverview().then((r) => {
      setLoading(false);
      if (r.success) setData(r.data);
      else setError(r.message);
    });
  }, []);

  if (loading) return <DashboardLayout role="admin"><Loading text="Loading analytics..." /></DashboardLayout>;
  if (error) return <DashboardLayout role="admin"><ErrorState message={error} /></DashboardLayout>;

  return (
    <DashboardLayout role="admin">
      <h1 className="font-display font-bold text-2xl text-foreground">Platform Analytics</h1>
      <p className="text-foreground-secondary text-sm">Aggregated insights across all platform activity.</p>

      <div className="grid sm:grid-cols-4 gap-4 mt-5">
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.totalUsers ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Total Users</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.totalOrders ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Total Orders</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.totalListings ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Listings</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">₹{((data.totalGMV ?? 0) / 100000).toFixed(2)}L</div><div className="text-xs text-foreground-secondary mt-1">Total GMV</div></div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5 mt-5">
        <Panel title="Users by Role">
          <div className="space-y-3">
            {[
              { label: 'Farmers', value: data.totalFarmers ?? 0, color: 'bg-green-500' },
              { label: 'Buyers', value: data.totalBuyers ?? 0, color: 'bg-blue-500' },
              { label: 'FPOs', value: data.totalFpos ?? 0, color: 'bg-purple-500' },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-3">
                <div className="w-24 text-sm text-foreground-secondary">{item.label}</div>
                <div className="flex-1 h-2 bg-background-secondary rounded-full overflow-hidden">
                  <div className={`h-full ${item.color} rounded-full`} style={{ width: `${Math.min(100, (item.value / Math.max(1, data.totalUsers)) * 100)}%` }} />
                </div>
                <div className="w-16 text-right font-mono text-sm text-foreground">{item.value}</div>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Order Status Distribution">
          <div className="space-y-3">
            {[
              { label: 'Pending', value: data.pendingOrders ?? 0, color: 'bg-amber-500' },
              { label: 'Completed', value: data.completedOrders ?? 0, color: 'bg-green-500' },
              { label: 'Active', value: data.activeOrders ?? 0, color: 'bg-blue-500' },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-3">
                <div className="w-24 text-sm text-foreground-secondary">{item.label}</div>
                <div className="flex-1 h-2 bg-background-secondary rounded-full overflow-hidden">
                  <div className={`h-full ${item.color} rounded-full`} style={{ width: `${Math.min(100, (item.value / Math.max(1, data.totalOrders)) * 100)}%` }} />
                </div>
                <div className="w-16 text-right font-mono text-sm text-foreground">{item.value}</div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </DashboardLayout>
  );
};

// ====================== ADMIN REPORTS PAGE ======================
const AdminReportsPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [esc, setEsc] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [o, e] = await Promise.all([
      httpAdmin.getOverview(),
      httpEscrow.listDisputes(),
    ]);
    setLoading(false);
    if (!o.success) { setError(o.message); return; }
    setData(o.data);
    if (e.success) setEsc(Array.isArray(e.data) ? e.data : []);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <DashboardLayout role="admin"><Loading text="Building reports..." /></DashboardLayout>;
  if (error) return <DashboardLayout role="admin"><ErrorState message={error} onRetry={load} /></DashboardLayout>;

  const byStatus: any[] = Object.entries(data.ordersByStatus ?? {}).map(([status, count]) => ({ status, count: Number(count) }));
  const maxStatus = Math.max(1, ...byStatus.map((s) => s.count));
  const disputes: any[] = Array.isArray(esc) ? esc : [];

  return (
    <DashboardLayout role="admin">
      <h1 className="font-display font-bold text-2xl text-foreground">Platform Reports</h1>
      <p className="text-foreground-secondary text-sm">Operational summary across users, orders, supply and disputes.</p>

      <div className="grid sm:grid-cols-4 gap-4 mt-5">
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.totalFarmers ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Farmers</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.totalFpos ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">FPOs</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">{data.totalBuyers ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Buyers</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-2xl font-display font-extrabold text-brand-deep">₹{((data.totalGMV ?? 0) / 100000).toFixed(2)}L</div><div className="text-xs text-foreground-secondary mt-1">Total GMV</div></div>
      </div>

      <div className="grid sm:grid-cols-4 gap-4 mt-5">
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-lg font-display font-bold text-brand-deep">{data.totalOrders ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Total Orders</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-lg font-display font-bold text-green-600">{data.completedOrders ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Completed</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-lg font-display font-bold text-amber-600">{data.pendingOrders ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Pending</div></div>
        <div className="rounded-2xl bg-white border border-border p-5"><div className="text-lg font-display font-bold text-red-600">{data.closedOrders ?? 0}</div><div className="text-xs text-foreground-secondary mt-1">Closed / cancelled</div></div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 mt-6">
        <Panel title="Orders by status" subtitle="Live distribution across the 21-state order lifecycle">
          {byStatus.length === 0 ? <Empty text="No orders yet." /> : (
            <div className="space-y-2.5">
              {byStatus.sort((a, b) => b.count - a.count).map((s) => (
                <div key={s.status} className="flex items-center gap-3">
                  <span className="w-40 shrink-0 text-xs font-semibold text-foreground">{s.status}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-background-secondary">
                    <div className="h-full rounded-full bg-brand-deep" style={{ width: `${Math.round((s.count / maxStatus) * 100)}%` }} />
                  </div>
                  <span className="w-8 text-right font-mono text-xs text-foreground-secondary">{s.count}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel title="Supply & settlement" subtitle="Marketplace inventory and pending payment position">
          <div className="space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-foreground-secondary">Active listings</span><span className="font-mono font-bold">{data.activeListings ?? 0}</span></div>
            <div className="flex justify-between"><span className="text-foreground-secondary">Total listings</span><span className="font-mono font-bold">{data.totalListings ?? 0}</span></div>
            <div className="flex justify-between"><span className="text-foreground-secondary">Sold out</span><span className="font-mono font-bold">{data.soldOut ?? 0}</span></div>
            <div className="flex justify-between"><span className="text-foreground-secondary">Quantity listed (kg)</span><span className="font-mono font-bold">{(data.totalQuantityKg ?? 0).toLocaleString('en-IN')}</span></div>
            <div className="flex justify-between border-t border-border/60 pt-3"><span className="text-foreground-secondary">Pending payments</span><span className="font-mono font-bold text-amber-600">₹{(data.pendingPayments ?? 0).toLocaleString('en-IN')}</span></div>
          </div>
        </Panel>
      </div>

      <div className="mt-6">
        <Panel title="Dispute summary" subtitle="Escalations raised through the escrow workflow">
          {disputes.length === 0 ? <Empty text="No disputes recorded." /> : (
            <div className="space-y-3">
              {disputes.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{d.reason}</span>
                      <span className="rounded-full border border-border bg-background-secondary px-2 py-0.5 text-[10px] font-bold">{d.status}</span>
                      {d.resolution && <span className="rounded-full border border-border bg-white px-2 py-0.5 text-[10px]">{d.resolution}</span>}
                    </div>
                    <div className="text-xs text-foreground-secondary mt-1">{d.order?.orderNumber ?? d.orderId} · raised by {d.raisedByRole}</div>
                  </div>
                  {(d.refundAmount || d.releaseAmount) && (
                    <div className="text-xs font-mono text-foreground-secondary">
                      {d.refundAmount ? `refund ₹${Number(d.refundAmount).toLocaleString('en-IN')}` : ''}
                      {d.refundAmount && d.releaseAmount ? ' · ' : ''}
                      {d.releaseAmount ? `release ₹${Number(d.releaseAmount).toLocaleString('en-IN')}` : ''}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </DashboardLayout>
  );
};

// ====================== FPO PRODUCE PAGE ======================
const FPO_DEFAULT_GRADE_SCORES: Record<string, number> = {
  'A+': 94,
  A: 88,
  'B+': 82,
  B: 76,
  C: 65,
};

const FpoProducePage: React.FC = () => {
  const { version } = useSystem();
  const navigate = useNavigate();
  const location = useLocation();
  const [tab, setTab] = useState<'overview' | 'quality' | 'listings'>(() => {
    const q = new URLSearchParams(location.search).get('tab');
    return q === 'quality' || q === 'listings' ? q : 'overview';
  });

  useEffect(() => {
    const q = new URLSearchParams(location.search).get('tab');
    if (q === 'quality' || q === 'listings' || q === 'overview') {
      setTab(q);
    }
  }, [location.search]);
  const [invSearch, setInvSearch] = useState('');
  const [listingStatusFilter, setListingStatusFilter] = useState<'ACTIVE' | 'SOLD_OUT' | 'DRAFT' | 'ALL'>('ACTIVE');
  const [listingSearch, setListingSearch] = useState('');
  const [listingCropFilter, setListingCropFilter] = useState('All');
  const [scanFilter, setScanFilter] = useState<'ALL' | 'CERTIFIED' | 'PENDING'>('ALL');
  const [syncing, setSyncing] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Grade / Manual Inspection Modal
  const [showGradeModal, setShowGradeModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [gradeForm, setGradeForm] = useState({
    listingId: '',
    grade: '',
    score: '88',
    colorScore: '88',
    sizeScore: '86',
    freshnessScore: '90',
    damagePercent: '4',
    notes: '',
  });
  const [gradeSaving, setGradeSaving] = useState(false);
  const [gradeError, setGradeError] = useState('');

  // AI Vision Scan Modal
  const [showScanModal, setShowScanModal] = useState(false);
  const [scanForm, setScanForm] = useState({
    listingId: '',
    cropName: '',
    variety: '',
    imageUrl: '',
    imageBase64: '',
  });
  const [scanRunning, setScanRunning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [certBusyId, setCertBusyId] = useState<string | null>(null);

  // Publish Listing Modal
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [publishForm, setPublishForm] = useState({
    cropName: 'Tomato',
    farmerId: '',
    quantity: '',
    unit: 'qtl',
    expectedPrice: '',
    qualityGrade: 'A',
    harvestDate: new Date().toISOString().slice(0, 10),
    location: '',
    description: '',
  });
  const [publishSaving, setPublishSaving] = useState(false);
  const [publishError, setPublishError] = useState('');

  // Edit Listing Modal
  const [editListing, setEditListing] = useState<any>(null);
  const [editForm, setEditForm] = useState({
    expectedPrice: '',
    availableQuantity: '',
    qualityGrade: 'A',
    status: 'ACTIVE',
    location: '',
    description: '',
  });
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');
  const [toggleBusyId, setToggleBusyId] = useState<string | null>(null);

  const actor = getActorIds('FPO');
  const fpoId = actor.fpoId;
  const fpoRecord = useMemo(
    () => db.fpos.find((f) => f.id === fpoId || f.userId === actor.userId || f.backendId === fpoId),
    [fpoId, actor.userId, version],
  );

  const inventory = useMemo(
    () => (fpoId ? db.inventory.filter((i) => i.fpoId === fpoId) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fpoId, version],
  );

  const listings = useMemo(
    () => (fpoId ? db.produce.filter((p) => p.fpoId === fpoId) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fpoId, version],
  );

  const memberFarmers = useMemo(() => {
    const ids = new Set(db.fpoFarmers.filter((m) => m.fpoId === fpoId).map((m) => m.farmerId));
    return db.farmers
      .filter((f) => ids.has(f.id))
      .map((f) => {
        const u = db.users.find((x) => x.id === f.userId);
        return {
          id: f.id,
          code: f.code,
          name: u?.name ?? f.code,
          location: [f.village, f.district].filter(Boolean).join(', '),
        };
      });
  }, [fpoId, version]);

  const fpoOrders = useMemo(
    () => (fpoId ? fpoOrderScope(fpoId) : []),
    [fpoId, version],
  );

  const orderCountByListing = useMemo(() => {
    const counts = new Map<string, number>();
    fpoOrders.forEach((o) => {
      o.items.forEach((it) => {
        if (it.produceId) counts.set(it.produceId, (counts.get(it.produceId) ?? 0) + 1);
      });
    });
    return counts;
  }, [fpoOrders]);

  const openRfqsByCrop = useMemo(() => {
    const counts = new Map<string, number>();
    db.requirements
      .filter((r) => r.status !== 'Closed')
      .forEach((r) => {
        const key = r.crop.trim().toLowerCase();
        counts.set(key, (counts.get(key) ?? 0) + 1);
      });
    return counts;
  }, [version]);

  const activeListings = useMemo(
    () => listings.filter((l) => l.status === 'ACTIVE' && l.availableQuantity > 0),
    [listings],
  );

  const gradeableListings = useMemo(() => {
    if (!selectedItem) return activeListings;
    return activeListings.filter((l) => l.cropId === selectedItem.cropId);
  }, [activeListings, selectedItem]);
  const currentGradeListing = gradeableListings.find((l) => l.id === gradeForm.listingId);

  const qualityDistribution = useMemo(() => {
    const groups = new Map<string, { lots: number; quantityKg: number; scoreSum: number; scoreCount: number }>();
    activeListings.forEach((l) => {
      const grade = l.qualityGrade || 'Ungraded';
      const group = groups.get(grade) ?? { lots: 0, quantityKg: 0, scoreSum: 0, scoreCount: 0 };
      group.lots += 1;
      group.quantityKg += Number(l.availableQuantity) * listingKgFactor(l.unit);
      if (l.qualityScore > 0) {
        group.scoreSum += Number(l.qualityScore);
        group.scoreCount += 1;
      }
      groups.set(grade, group);
    });
    const gradeOrder = ['A+', 'A', 'B+', 'B', 'C', 'Ungraded'];
    return [...groups.entries()].sort((a, b) => {
      const ai = gradeOrder.indexOf(a[0]);
      const bi = gradeOrder.indexOf(b[0]);
      return (ai < 0 ? gradeOrder.length : ai) - (bi < 0 ? gradeOrder.length : bi);
    });
  }, [activeListings]);

  const qualityChecks = useMemo(() => {
    const listingById = new Map(listings.map((l) => [l.id, l]));
    const memberNames = new Set(memberFarmers.map((m) => m.name.toLowerCase()));
    const fpoCrops = new Set(listings.map((l) => l.cropName.toLowerCase()));
    return db.quality
      .filter((q) => {
        if (q.produceId && listingById.has(q.produceId)) return true;
        if (q.farmerName && memberNames.has(q.farmerName.toLowerCase())) return true;
        if (!q.produceId && q.crop && fpoCrops.has(q.crop.toLowerCase())) return true;
        return false;
      })
      .sort((a, b) => (b.producedAt || '').localeCompare(a.producedAt || ''))
      .map((quality) => ({
        quality,
        listing: quality.produceId ? listingById.get(quality.produceId) : undefined,
      }));
  }, [listings, memberFarmers, version]);

  const certByListingId = useMemo(() => {
    const map = new Map<string, string>();
    db.quality.forEach((q) => {
      if (q.produceId && q.certificateId && !map.has(q.produceId)) {
        map.set(q.produceId, q.certificateId);
      }
    });
    return map;
  }, [version]);

  const filteredQualityChecks = useMemo(() => {
    if (scanFilter === 'CERTIFIED') return qualityChecks.filter((x) => Boolean(x.quality.certificateId));
    if (scanFilter === 'PENDING') return qualityChecks.filter((x) => !x.quality.certificateId);
    return qualityChecks;
  }, [qualityChecks, scanFilter]);

  const filteredInventory = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    if (!q) return inventory;
    return inventory.filter((i) =>
      i.cropName.toLowerCase().includes(q)
      || (i.farmers ?? []).some((f) => f.toLowerCase().includes(q)),
    );
  }, [inventory, invSearch]);

  const listingCounts = useMemo(() => ({
    ACTIVE: listings.filter((l) => l.status === 'ACTIVE').length,
    SOLD_OUT: listings.filter((l) => l.status === 'SOLD_OUT').length,
    DRAFT: listings.filter((l) => l.status === 'DRAFT' || l.status === 'RESERVED' || l.status === 'CANCELLED').length,
    ALL: listings.length,
  }), [listings]);

  const filteredListings = useMemo(() => {
    const q = listingSearch.trim().toLowerCase();
    return listings.filter((l) => {
      if (listingStatusFilter === 'ACTIVE' && l.status !== 'ACTIVE') return false;
      if (listingStatusFilter === 'SOLD_OUT' && l.status !== 'SOLD_OUT') return false;
      if (listingStatusFilter === 'DRAFT' && !['DRAFT', 'RESERVED', 'CANCELLED', 'EXPIRED'].includes(l.status)) return false;
      if (listingCropFilter !== 'All' && l.cropName !== listingCropFilter) return false;
      if (!q) return true;
      return (
        l.cropName.toLowerCase().includes(q)
        || (l.sellerName || '').toLowerCase().includes(q)
        || (l.location || '').toLowerCase().includes(q)
      );
    });
  }, [listings, listingStatusFilter, listingCropFilter, listingSearch]);

  const totalAvailableKg = inventory.reduce((s, i) => s + Number(i.available || 0), 0);
  const totalReservedKg = inventory.reduce((s, i) => s + Number(i.reserved || 0), 0);
  const totalSoldKg = inventory.reduce((s, i) => s + Number(i.sold || 0), 0);
  const totalValue = inventory.reduce(
    (s, i) => s + Number(i.value ?? (i.available || 0) * (i.pricePerKg || 0)),
    0,
  );

  const handleRefresh = async () => {
    setSyncing(true);
    setBanner(null);
    const res = await syncNow();
    setSyncing(false);
    setBanner(res.ok ? { kind: 'ok', text: 'Synced latest inventory, quality scans, and listings from database.' } : { kind: 'err', text: 'Could not reach backend; showing cached store data.' });
  };

  const openGradeModal = (item: any, preselectedListing?: any) => {
    setSelectedItem(item);
    const targetListing = preselectedListing
      ?? (item ? activeListings.find((l) => l.cropId === item.cropId) : activeListings[0]);
    const grade = targetListing?.qualityGrade || 'A';
    const score = String(
      targetListing?.qualityScore && targetListing.qualityScore > 0
        ? Math.round(targetListing.qualityScore)
        : (FPO_DEFAULT_GRADE_SCORES[grade] ?? 85),
    );
    setGradeForm({
      listingId: targetListing?.id ?? '',
      grade,
      score,
      colorScore: score,
      sizeScore: String(Math.max(60, Number(score) - 2)),
      freshnessScore: String(Math.min(99, Number(score) + 1)),
      damagePercent: String(Math.max(0, Math.round((100 - Number(score)) * 0.35))),
      notes: '',
    });
    setGradeError('');
    setShowGradeModal(true);
  };

  const saveGrade = async () => {
    if (!gradeForm.listingId || !gradeForm.grade) return;
    setGradeSaving(true);
    setGradeError('');
    try {
      const result = await httpFpo.gradeListing(gradeForm.listingId, {
        grade: gradeForm.grade,
        score: Number(gradeForm.score) || undefined,
        colorScore: Number(gradeForm.colorScore) || undefined,
        sizeScore: Number(gradeForm.sizeScore) || undefined,
        freshnessScore: Number(gradeForm.freshnessScore) || undefined,
        damagePercent: Number(gradeForm.damagePercent) >= 0 ? Number(gradeForm.damagePercent) : undefined,
        notes: gradeForm.notes.trim() || undefined,
      });
      if (!result?.success) {
        throw new Error(result?.message ?? (result as any)?.error ?? 'Could not save this quality grade.');
      }
      await syncNow();
      setShowGradeModal(false);
      setSelectedItem(null);
      setBanner({ kind: 'ok', text: `Saved Grade ${gradeForm.grade} (${gradeForm.score}/100) — updated across Inventory, Quality, and Buyer Marketplace.` });
    } catch (error) {
      setGradeError(error instanceof Error ? error.message : 'Could not save this quality grade.');
    } finally {
      setGradeSaving(false);
    }
  };

  const openScanModal = (listing?: any) => {
    const target = listing ?? activeListings[0];
    setScanForm({
      listingId: target?.id ?? '',
      cropName: target?.cropName ?? 'Tomato',
      variety: target?.variety ?? '',
      imageUrl: target ? (imagesFor(target)[0] ?? cropImage(target.cropName)) : cropImage('Tomato'),
      imageBase64: '',
    });
    setScanError('');
    setShowScanModal(true);
  };

  const handleScanImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setScanForm((prev) => ({ ...prev, imageBase64: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const runQualityScan = async () => {
    if (!scanForm.cropName.trim()) {
      setScanError('Select a lot or enter a crop name.');
      return;
    }
    if (!scanForm.imageBase64 && !scanForm.imageUrl.trim()) {
      setScanError('Upload a lot image or provide an image URL.');
      return;
    }
    setScanRunning(true);
    setScanError('');
    try {
      const res: any = await httpQuality.analyze({
        cropName: scanForm.cropName.trim(),
        listingId: scanForm.listingId || undefined,
        variety: scanForm.variety.trim() || undefined,
        imageBase64: scanForm.imageBase64 || undefined,
        imageUrl: scanForm.imageBase64 ? undefined : scanForm.imageUrl.trim(),
      });
      if (res?.success === false || res?.error) {
        throw new Error(res?.message ?? res?.error ?? 'AI quality scan failed.');
      }
      await syncNow();
      setShowScanModal(false);
      const scanGrade = res?.data?.result?.grade ?? res?.result?.grade ?? res?.data?.scan?.grade ?? '';
      const scanScore = res?.data?.result?.score ?? res?.result?.score ?? res?.data?.scan?.overallScore ?? '';
      setBanner({
        kind: 'ok',
        text: `AI quality scan completed${scanGrade ? `: Grade ${scanGrade} (${scanScore}/100)` : ''}. Linked to FPO & Buyer quality records.`,
      });
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'AI quality scan failed.');
    } finally {
      setScanRunning(false);
    }
  };

  const issueCertificate = async (scanId: string) => {
    setCertBusyId(scanId);
    try {
      const res: any = await httpQuality.getCertificate(scanId);
      const already = res?.success === false && (
        res?.errorCode === 'ALREADY_EXISTS' || /already generated/i.test(res?.message || '')
      );
      if (res?.success === false && !already) {
        throw new Error(res?.message || 'Certificate generation failed.');
      }
      await syncNow();
      setBanner({ kind: 'ok', text: already ? 'Quality certificate already on record.' : 'Blockchain quality certificate issued and synced to buyers.' });
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Certificate generation failed.' });
    } finally {
      setCertBusyId(null);
    }
  };

  const downloadCertPdf = async (scanId: string, certNo?: string) => {
    setCertBusyId(scanId);
    try {
      await downloadDocument(
        `/quality/${encodeURIComponent(scanId)}/certificate.pdf`,
        `quality-certificate-${certNo || scanId}.pdf`,
      );
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Could not download certificate PDF.' });
    } finally {
      setCertBusyId(null);
    }
  };

  const openPublishModal = () => {
    setPublishForm({
      cropName: db.crops[0]?.name ?? 'Tomato',
      farmerId: memberFarmers[0]?.id ?? '',
      quantity: '',
      unit: 'qtl',
      expectedPrice: '',
      qualityGrade: 'A',
      harvestDate: new Date().toISOString().slice(0, 10),
      location: fpoRecord?.location || memberFarmers[0]?.location || 'Nashik, Maharashtra',
      description: '',
    });
    setPublishError('');
    setShowPublishModal(true);
  };

  const publishListing = async () => {
    if (!publishForm.cropName.trim() || !Number(publishForm.quantity) || !Number(publishForm.expectedPrice)) {
      setPublishError('Crop, quantity, and expected price are required.');
      return;
    }
    setPublishSaving(true);
    setPublishError('');
    try {
      const res: any = await httpFpo.createListing({
        cropName: publishForm.cropName.trim(),
        farmerId: publishForm.farmerId || undefined,
        quantity: Number(publishForm.quantity),
        unit: publishForm.unit,
        expectedPrice: Number(publishForm.expectedPrice),
        qualityGrade: publishForm.qualityGrade,
        harvestDate: publishForm.harvestDate || undefined,
        location: publishForm.location.trim() || undefined,
        description: publishForm.description.trim() || undefined,
        status: 'ACTIVE',
      });
      if (!res?.success || res?.error) {
        throw new Error(res?.message ?? res?.error ?? 'Could not publish listing.');
      }
      await syncNow();
      setShowPublishModal(false);
      setListingStatusFilter('ACTIVE');
      setTab('listings');
      setBanner({ kind: 'ok', text: `Published ${publishForm.quantity} ${publishForm.unit} of ${publishForm.cropName} — now live in Buyer Marketplace.` });
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Could not publish listing.');
    } finally {
      setPublishSaving(false);
    }
  };

  const openEditModal = (listing: any) => {
    setEditListing(listing);
    setEditForm({
      expectedPrice: String(listing.expectedPrice ?? ''),
      availableQuantity: String(listing.availableQuantity ?? ''),
      qualityGrade: listing.qualityGrade || 'A',
      status: listing.status || 'ACTIVE',
      location: listing.location || '',
      description: listing.description || '',
    });
    setEditError('');
  };

  const saveEditListing = async () => {
    if (!editListing) return;
    const price = Number(editForm.expectedPrice);
    const avail = Number(editForm.availableQuantity);
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(avail) || avail < 0) {
      setEditError('Enter a valid price (> 0) and available quantity (>= 0).');
      return;
    }
    setEditSaving(true);
    setEditError('');
    try {
      const res: any = await httpFpo.updateListing(editListing.id, {
        expectedPrice: price,
        availableQuantity: avail,
        qualityGrade: editForm.qualityGrade,
        status: editForm.status,
        location: editForm.location,
        description: editForm.description,
      });
      if (!res?.success) {
        throw new Error(res?.message ?? res?.error ?? 'Could not update listing.');
      }
      await syncNow();
      setEditListing(null);
      setBanner({ kind: 'ok', text: `Updated ${editListing.cropName} listing — synced with Inventory and Buyer Marketplace.` });
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Could not update listing.');
    } finally {
      setEditSaving(false);
    }
  };

  const toggleListingStatus = async (listing: any) => {
    const nextStatus = listing.status === 'ACTIVE' ? 'DRAFT' : 'ACTIVE';
    setToggleBusyId(listing.id);
    try {
      const res: any = await httpFpo.updateListing(listing.id, { status: nextStatus });
      if (!res?.success) {
        throw new Error(res?.message ?? 'Could not update listing status.');
      }
      await syncNow();
      setBanner({
        kind: 'ok',
        text: nextStatus === 'ACTIVE'
          ? `${listing.cropName} is now LIVE for buyers in the marketplace.`
          : `${listing.cropName} paused (hidden from buyers).`,
      });
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Could not update listing status.' });
    } finally {
      setToggleBusyId(null);
    }
  };

  const cropFilterOptions = useMemo(
    () => ['All', ...new Set(listings.map((l) => l.cropName))],
    [listings],
  );

  return (
    <DashboardLayout role="fpo">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-foreground">Produce</h1>
          <p className="text-foreground-secondary text-sm">
            Manage aggregated inventory, quality grading, and marketplace listings linked across farmers and buyers.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={handleRefresh} loading={syncing}>
            <RefreshCw className="w-4 h-4" /> Sync DB
          </Button>
          <Button variant="lime" onClick={openPublishModal}>
            <Plus className="w-4 h-4" /> Publish Listing
          </Button>
        </div>
      </div>

      {banner && (
        <div className={`mt-4 rounded-xl border px-4 py-2.5 text-sm flex items-center justify-between gap-3 ${
          banner.kind === 'ok'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
            : 'border-red-200 bg-red-50 text-red-700'
        }`}>
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid sm:grid-cols-3 gap-3 mt-5">
        <div className="rounded-2xl bg-white border border-border p-5">
          <div className="text-2xl font-display font-extrabold text-brand-deep">{totalAvailableKg.toLocaleString('en-IN')}</div>
          <div className="text-xs text-foreground-secondary mt-1">Available Stock (kg)</div>
          <div className="text-[11px] text-foreground-muted mt-1">
            {(totalAvailableKg / 1000).toFixed(2)} T · {totalReservedKg.toLocaleString('en-IN')} kg reserved · {totalSoldKg.toLocaleString('en-IN')} kg sold
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-border p-5">
          <div className="text-2xl font-display font-extrabold text-brand-deep">{inventory.length}</div>
          <div className="text-xs text-foreground-secondary mt-1">Crop Types</div>
          <div className="text-[11px] text-foreground-muted mt-1">
            {activeListings.length} active buyer-ready lot{activeListings.length === 1 ? '' : 's'} · {memberFarmers.length} member farmer{memberFarmers.length === 1 ? '' : 's'}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-border p-5">
          <div className="text-2xl font-display font-extrabold text-brand-deep">₹{(totalValue / 100000).toFixed(2)}L</div>
          <div className="text-xs text-foreground-secondary mt-1">Estimated Value</div>
          <div className="text-[11px] text-foreground-muted mt-1">
            ₹{Math.round(totalValue).toLocaleString('en-IN')} across available FPO stock
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mt-5">
        <div className="flex gap-2">
          {([['overview', 'Inventory'], ['quality', 'Quality Grading'], ['listings', 'Listings']] as const).map(([t, label]) => (
            <button key={t} onClick={() => setTab(t)} className={`px-5 py-2.5 rounded-full text-sm font-semibold transition-colors ${tab === t ? 'bg-brand-deep text-white' : 'bg-white border border-border text-foreground hover:bg-background-secondary'}`}>{label}</button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-xs text-foreground-secondary">
          <button type="button" onClick={() => navigate('/fpo/farmers')} className="hover:text-brand-deep underline">Farmers ({memberFarmers.length})</button>
          <span>→</span>
          <button type="button" onClick={() => navigate('/fpo/stock-hub')} className="hover:text-brand-deep underline">Stock Hub</button>
          <span>→</span>
          <button type="button" onClick={() => navigate('/fpo/orders')} className="hover:text-brand-deep underline">Buyer Orders ({fpoOrders.length})</button>
        </div>
      </div>

      {tab === 'overview' && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground-muted" />
              <input
                value={invSearch}
                onChange={(e) => setInvSearch(e.target.value)}
                placeholder="Search crop or member farmer..."
                className="w-full h-10 pl-10 pr-4 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => navigate('/fpo/stock-hub')}>
                <Layers className="w-4 h-4" /> Stock Hub Aggregation
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-white overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-foreground-muted border-b border-border bg-background-secondary/40">
                  <th className="py-3 px-4">Crop &amp; Contributing Farmers</th>
                  <th className="py-3 px-4">Available (kg)</th>
                  <th className="py-3 px-4">Reserved (kg)</th>
                  <th className="py-3 px-4">Sold (kg)</th>
                  <th className="py-3 px-4">Avg Grade</th>
                  <th className="py-3 px-4">Rate (₹/kg)</th>
                  <th className="py-3 px-4">Available Value (₹)</th>
                  <th className="py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredInventory.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-foreground-secondary">
                      {inventory.length === 0
                        ? 'No FPO stock yet. Aggregate available produce from member farmers first.'
                        : 'No crops match your search.'}
                    </td>
                  </tr>
                ) : filteredInventory.map((i: any) => {
                  const rowValue = Number(i.value ?? ((i.available || 0) * (i.pricePerKg || 0)));
                  const rate = Number(i.pricePerKg || (i.available > 0 ? rowValue / i.available : 0));
                  const hasActiveLots = listings.some((l) => l.cropId === i.cropId && l.status === 'ACTIVE' && l.availableQuantity > 0);
                  return (
                    <tr key={`${i.fpoId}-${i.cropId}`} className="hover:bg-background-secondary/30">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-foreground">{i.cropName}</div>
                        <div className="text-[11px] text-foreground-secondary">
                          {i.farmers?.length ? i.farmers.join(', ') : 'Member collective'}
                          {i.totalLots ? ` · ${i.activeLots ?? 0}/${i.totalLots} active lots` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-green-600 font-semibold">{Number(i.available || 0).toLocaleString('en-IN')}</td>
                      <td className="py-3 px-4 font-mono text-amber-600">{Number(i.reserved || 0).toLocaleString('en-IN')}</td>
                      <td className="py-3 px-4 font-mono text-red-500">{Number(i.sold || 0).toLocaleString('en-IN')}</td>
                      <td className="py-3 px-4">
                        {i.avgGrade
                          ? <span className="px-2 py-0.5 rounded-full bg-brand-fresh/15 text-brand-primary text-[11px] font-bold">Grade {i.avgGrade}</span>
                          : <span className="text-foreground-muted text-xs">Ungraded</span>}
                      </td>
                      <td className="py-3 px-4 font-mono text-foreground-secondary">
                        {rate > 0 ? `₹${rate.toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '—'}
                      </td>
                      <td className="py-3 px-4 font-mono font-medium">₹{Math.round(rowValue).toLocaleString('en-IN')}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => openGradeModal(i)}
                            disabled={!hasActiveLots}
                            className="text-xs font-semibold text-brand-deep hover:underline disabled:text-foreground-muted disabled:no-underline"
                          >
                            Grade lot
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setListingCropFilter(i.cropName);
                              setListingStatusFilter('ALL');
                              setTab('listings');
                            }}
                            className="text-xs font-medium text-foreground-secondary hover:text-brand-deep hover:underline"
                          >
                            View lots
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {filteredInventory.length > 0 && (
                <tfoot>
                  <tr className="bg-background-secondary/50 border-t border-border font-semibold text-xs">
                    <td className="py-3 px-4 text-foreground">Total ({filteredInventory.length} crops)</td>
                    <td className="py-3 px-4 font-mono text-green-700">
                      {filteredInventory.reduce((s, i) => s + Number(i.available || 0), 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 font-mono text-amber-700">
                      {filteredInventory.reduce((s, i) => s + Number(i.reserved || 0), 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 font-mono text-red-600">
                      {filteredInventory.reduce((s, i) => s + Number(i.sold || 0), 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4" />
                    <td className="py-3 px-4" />
                    <td className="py-3 px-4 font-mono text-brand-deep">
                      ₹{Math.round(filteredInventory.reduce((s, i) => s + Number(i.value ?? (i.available || 0) * (i.pricePerKg || 0)), 0)).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {tab === 'quality' && (
        <div className="mt-5 space-y-5">
          <Panel
            title="Quality Distribution"
            action={
              <div className="flex items-center gap-2">
                <Button variant="ghost" onClick={() => openGradeModal(null)} disabled={activeListings.length === 0} className="text-xs py-1.5 px-3.5">
                  <Edit3 className="w-3.5 h-3.5" /> Grade Lot
                </Button>
                <Button variant="lime" onClick={() => openScanModal()} disabled={activeListings.length === 0} className="text-xs py-1.5 px-3.5">
                  <Camera className="w-3.5 h-3.5" /> AI Quality Scan
                </Button>
              </div>
            }
          >
            <p className="text-xs text-foreground-secondary mb-4">
              Live quality grade distribution across active FPO-linked buyer-ready stock ({activeListings.length} active lot{activeListings.length === 1 ? '' : 's'}).
            </p>
            {qualityDistribution.length === 0 ? (
              <Empty text="No available FPO stock to grade. Aggregate produce from member farmers or publish a listing first." />
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {qualityDistribution.map(([grade, data]) => {
                  const topGrade = grade.startsWith('A');
                  const middleGrade = grade.startsWith('B');
                  const tone = topGrade
                    ? 'border-green-300 bg-green-50/50'
                    : middleGrade
                      ? 'border-blue-300 bg-blue-50/50'
                      : grade === 'C'
                        ? 'border-amber-300 bg-amber-50/50'
                        : 'border-border bg-background-secondary/40';
                  const bar = topGrade
                    ? 'bg-green-500'
                    : middleGrade
                      ? 'bg-blue-500'
                      : grade === 'C'
                        ? 'bg-amber-500'
                        : 'bg-gray-400';
                  const totalGradedKg = qualityDistribution.reduce((sum, [, value]) => sum + value.quantityKg, 0);
                  const pct = totalGradedKg ? Math.round((data.quantityKg / totalGradedKg) * 100) : 0;
                  const avgScore = data.scoreCount > 0 ? Math.round(data.scoreSum / data.scoreCount) : null;
                  return (
                    <div key={grade} className={`rounded-2xl border p-4 ${tone}`}>
                      <div className="flex items-center justify-between">
                        <div className="text-2xl font-display font-extrabold text-foreground">
                          {grade === 'Ungraded' ? grade : `Grade ${grade}`}
                        </div>
                        <span className="text-xs font-mono font-semibold text-foreground-secondary">{pct}% of stock</span>
                      </div>
                      <div className="text-sm text-foreground-secondary mt-1">
                        {data.lots} lot{data.lots === 1 ? '' : 's'} · {Math.round(data.quantityKg).toLocaleString('en-IN')} kg
                        {avgScore !== null ? ` · avg ${avgScore}/100` : ''}
                      </div>
                      <div className="mt-2.5 h-2 bg-white/80 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          <Panel title="Active Lots — Grade &amp; Inspect">
            <p className="text-xs text-foreground-secondary mb-3">
              Update manual FPO inspection grades or run an AI vision scan on any active lot. Changes sync immediately to Buyer Marketplace and Quality Verification.
            </p>
            {activeListings.length === 0 ? (
              <Empty text="No active FPO lots available." />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left uppercase tracking-wider text-foreground-muted border-b border-border bg-background-secondary/40">
                      <th className="py-2.5 px-3">Crop &amp; Farmer</th>
                      <th className="py-2.5 px-3">Available</th>
                      <th className="py-2.5 px-3">Grade &amp; Score</th>
                      <th className="py-2.5 px-3">Certificate</th>
                      <th className="py-2.5 px-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {activeListings.map((l) => {
                      const cert = l.latestCertificate || certByListingId.get(l.id);
                      const kg = Math.round(Number(l.availableQuantity || 0) * listingKgFactor(l.unit));
                      return (
                        <tr key={l.id} className="hover:bg-background-secondary/20">
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-foreground">{l.cropName}{l.variety ? ` (${l.variety})` : ''}</div>
                            <div className="text-[11px] text-foreground-secondary">Farmer: {l.sellerName || 'Member'} · {l.location || 'Maharashtra'}</div>
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            {Number(l.availableQuantity || 0).toLocaleString('en-IN')} {l.unit} ({kg.toLocaleString('en-IN')} kg)
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-full bg-brand-fresh/15 text-brand-primary font-bold">
                              Grade {l.qualityGrade || 'Ungraded'}
                            </span>
                            <span className="ml-2 font-mono text-foreground-secondary">
                              {l.qualityScore > 0 ? `${Math.round(l.qualityScore)}/100` : 'Unscored'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            {cert ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono">
                                <ShieldCheck className="w-3 h-3" /> {cert}
                              </span>
                            ) : (
                              <span className="text-foreground-muted">Not certified</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => openGradeModal({ cropId: l.cropId, cropName: l.cropName }, l)}
                                className="font-semibold text-brand-deep hover:underline"
                              >
                                Inspect / Grade
                              </button>
                              <button
                                type="button"
                                onClick={() => openScanModal(l)}
                                className="font-semibold text-emerald-700 hover:underline"
                              >
                                AI Scan
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel
            title="Quality Checks &amp; Certificates"
            action={
              <div className="flex gap-1.5">
                {(['ALL', 'CERTIFIED', 'PENDING'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setScanFilter(f)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      scanFilter === f ? 'bg-brand-deep text-white' : 'bg-background-secondary text-foreground-secondary hover:text-foreground'
                    }`}
                  >
                    {f === 'ALL' ? `All (${qualityChecks.length})` : f === 'CERTIFIED' ? 'Certified' : 'Needs Cert'}
                  </button>
                ))}
              </div>
            }
          >
            <div className="space-y-3">
              {filteredQualityChecks.length === 0 ? (
                <Empty text="No quality scans match this filter yet. Run an AI Vision Scan or Inspect/Grade a lot above." />
              ) : (
                filteredQualityChecks.map(({ quality, listing }) => (
                  <div key={quality.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-white">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {quality.crop ?? listing?.cropName ?? 'Produce'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-brand-fresh/15 text-brand-primary text-[11px] font-bold">
                          Grade {quality.grade}
                        </span>
                        <span className="text-xs font-mono text-brand-deep font-semibold">
                          {quality.qualityScore ?? quality.score ?? '—'}/100
                        </span>
                        {quality.detectionMode && (
                          <span className="px-2 py-0.5 rounded-full bg-background-secondary text-foreground-secondary text-[10px] font-semibold">
                            {quality.detectionMode === 'FPO_INSPECTION' ? 'FPO Inspection' : quality.detectionMode}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-foreground-secondary">
                        {quality.farmerName ? `Farmer: ${quality.farmerName} · ` : ''}
                        {listing ? `Lot ${listing.id.slice(-8)} · ` : ''}
                        {quality.producedAt || 'Date unavailable'}
                        {quality.confidence != null ? ` · ${Math.round((quality.confidence > 1 ? quality.confidence / 100 : quality.confidence) * 100)}% confidence` : ''}
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-foreground-secondary">
                        <span>Color: <strong className="text-foreground">{quality.color ?? '—'}</strong></span>
                        <span>·</span>
                        <span>Size: <strong className="text-foreground">{quality.size ?? '—'}</strong></span>
                        <span>·</span>
                        <span>Freshness: <strong className="text-foreground">{quality.freshnessScore != null ? `${Math.round(quality.freshnessScore)}/100` : '—'}</strong></span>
                        <span>·</span>
                        <span>Damage: <strong className="text-foreground">{quality.damagePercent != null ? `${Math.round(quality.damagePercent)}%` : '0%'}</strong></span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {quality.certificateId ? (
                        <>
                          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-mono font-semibold">
                            {quality.certificateId}
                          </span>
                          <Button
                            variant="ghost"
                            onClick={() => downloadCertPdf(quality.id, quality.certificateId)}
                            loading={certBusyId === quality.id}
                            className="text-xs py-1.5 px-3"
                          >
                            <Download className="w-3.5 h-3.5" /> PDF
                          </Button>
                          <Button
                            variant="soft"
                            onClick={() => navigate('/fpo/blockchain')}
                            className="text-xs py-1.5 px-3"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" /> Verify
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="lime"
                          onClick={() => issueCertificate(quality.id)}
                          loading={certBusyId === quality.id}
                          className="text-xs py-1.5 px-3.5"
                        >
                          <Award className="w-3.5 h-3.5" /> Issue Certificate
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </Panel>
        </div>
      )}

      {tab === 'listings' && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {([
                ['ACTIVE', `Active (${listingCounts.ACTIVE})`],
                ['SOLD_OUT', `Sold Out (${listingCounts.SOLD_OUT})`],
                ['DRAFT', `Paused / Other (${listingCounts.DRAFT})`],
                ['ALL', `All (${listingCounts.ALL})`],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setListingStatusFilter(key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                    listingStatusFilter === key
                      ? 'bg-brand-deep text-white'
                      : 'bg-white border border-border text-foreground-secondary hover:text-foreground'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-foreground-muted" />
                <input
                  value={listingSearch}
                  onChange={(e) => setListingSearch(e.target.value)}
                  placeholder="Search crop, farmer..."
                  className="h-9 pl-8 pr-3 rounded-xl border border-border bg-white text-xs focus:outline-none focus:border-brand-fresh"
                />
              </div>
              <select
                value={listingCropFilter}
                onChange={(e) => setListingCropFilter(e.target.value)}
                className="h-9 px-3 rounded-xl border border-border bg-white text-xs"
              >
                {cropFilterOptions.map((c) => <option key={c} value={c}>{c === 'All' ? 'All crops' : c}</option>)}
              </select>
              <Button variant="ghost" onClick={() => navigate('/fpo/stock-hub')} className="text-xs py-2 px-3.5">
                <Layers className="w-3.5 h-3.5" /> Stock Hub
              </Button>
              <Button variant="lime" onClick={openPublishModal} className="text-xs py-2 px-3.5">
                <Plus className="w-3.5 h-3.5" /> Publish Listing
              </Button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredListings.length === 0 ? (
              <div className="col-span-full">
                <Empty text="No listings match this filter. Publish a new listing or aggregate member stock from Stock Hub." />
              </div>
            ) : filteredListings.map((l: any) => {
              const unitFactor = listingKgFactor(l.unit);
              const availableKg = Number(l.availableQuantity ?? 0) * unitFactor;
              const pricePerKg = Number(l.expectedPrice ?? 0) / unitFactor;
              const ordersForListing = l.ordersCount ?? orderCountByListing.get(l.id) ?? 0;
              const matchingRfqs = openRfqsByCrop.get(String(l.cropName || '').toLowerCase()) ?? 0;
              const certNo = l.latestCertificate || certByListingId.get(l.id);

              return (
                <div key={l.id} className="rounded-2xl border border-border bg-white overflow-hidden flex flex-col">
                  <div className="aspect-[16/10] bg-brand-light flex items-center justify-center relative">
                    {imagesFor(l)[0] ? (
                      <img src={imagesFor(l)[0]} alt={l.cropName} className="w-full h-full object-cover" />
                    ) : (
                      <Sprout className="w-8 h-8 text-brand-fresh/40" />
                    )}
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      <StatusBadge status={l.status} />
                      {certNo && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" /> Certified
                        </span>
                      )}
                    </div>
                    <div className="absolute top-2.5 right-2.5">
                      <span className="px-2 py-0.5 rounded-full bg-white/95 text-brand-deep text-[11px] font-bold shadow-sm">
                        Grade {l.qualityGrade || 'Ungraded'}
                      </span>
                    </div>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-foreground">
                            {l.cropName}{l.variety ? ` (${l.variety})` : ''}
                          </div>
                          <div className="text-[11px] text-foreground-secondary mt-0.5">
                            {l.location || fpoRecord?.location || 'Maharashtra'}
                          </div>
                        </div>
                        <span className="text-[11px] font-mono text-foreground-muted">#{l.id.slice(-6)}</span>
                      </div>

                      <div className="mt-3 space-y-1.5 text-xs text-foreground-secondary">
                        <div className="flex justify-between">
                          <span>Available stock:</span>
                          <span className="font-mono font-semibold text-foreground">
                            {Number(l.availableQuantity || 0).toLocaleString('en-IN')} {l.unit} ({Math.round(availableKg).toLocaleString('en-IN')} kg)
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Asking price:</span>
                          <span className="font-mono font-semibold text-brand-deep">
                            ₹{Number(l.expectedPrice || 0).toLocaleString('en-IN')}/{l.unit} (₹{pricePerKg.toLocaleString('en-IN', { maximumFractionDigits: 2 })}/kg)
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Quality score:</span>
                          <span className="font-mono">{l.qualityScore > 0 ? `${Math.round(l.qualityScore)}/100` : 'Pending scan'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Source farmer:</span>
                          <span className="font-medium text-foreground">{l.sellerName || 'Member farmer'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>FPO collective:</span>
                          <span className="font-medium text-brand-deep">{l.fpoName || fpoRecord?.name || 'FPO Collective'}</span>
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center justify-between text-[11px]">
                        <button
                          type="button"
                          onClick={() => navigate('/fpo/orders')}
                          className="text-foreground-secondary hover:text-brand-deep font-medium"
                        >
                          {ordersForListing} buyer order{ordersForListing === 1 ? '' : 's'}
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('/fpo/marketplace')}
                          className="text-brand-deep hover:underline font-semibold"
                        >
                          {matchingRfqs} matching buyer RFQ{matchingRfqs === 1 ? '' : 's'}
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-border/60 grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(l)}
                        className="h-8 px-2 rounded-lg border border-border bg-white text-xs font-semibold text-foreground hover:bg-background-secondary flex items-center justify-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => openGradeModal({ cropId: l.cropId, cropName: l.cropName }, l)}
                        disabled={l.status !== 'ACTIVE' || l.availableQuantity <= 0}
                        className="h-8 px-2 rounded-lg border border-border bg-white text-xs font-semibold text-brand-deep hover:bg-brand-subtle disabled:opacity-40 flex items-center justify-center gap-1"
                      >
                        <Award className="w-3 h-3" /> Grade
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleListingStatus(l)}
                        disabled={toggleBusyId === l.id || l.status === 'SOLD_OUT'}
                        className="h-8 px-2 rounded-lg border border-border bg-white text-xs font-semibold text-foreground-secondary hover:text-foreground disabled:opacity-40 flex items-center justify-center gap-1"
                      >
                        {l.status === 'ACTIVE' ? <><Pause className="w-3 h-3" /> Pause</> : <><Play className="w-3 h-3" /> Activate</>}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Grade & Quality Inspection Modal */}
      <Modal open={showGradeModal} onClose={() => !gradeSaving && setShowGradeModal(false)} title={`Grade & Inspect ${selectedItem?.cropName || ''}`} maxW="max-w-md">
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-brand-subtle border border-brand-fresh/30">
            <div className="font-semibold">{currentGradeListing?.cropName || selectedItem?.cropName || 'FPO Lot'}</div>
            <div className="text-xs text-foreground-secondary mt-1">
              {currentGradeListing
                ? `${Number(currentGradeListing.availableQuantity).toLocaleString('en-IN')} ${currentGradeListing.unit} · Farmer: ${currentGradeListing.sellerName || 'Member'}`
                : `${Number(selectedItem?.available ?? totalAvailableKg).toLocaleString('en-IN')} kg currently available`}
            </div>
          </div>
          <Field label="Stock lot">
            <select
              value={gradeForm.listingId}
              onChange={(e) => {
                const listing = gradeableListings.find((item) => item.id === e.target.value);
                const g = listing?.qualityGrade || 'A';
                const sc = String(listing?.qualityScore && listing.qualityScore > 0 ? Math.round(listing.qualityScore) : (FPO_DEFAULT_GRADE_SCORES[g] ?? 85));
                setGradeForm({ ...gradeForm, listingId: e.target.value, grade: g, score: sc, colorScore: sc });
              }}
              className="w-full h-11 px-3 rounded-xl border border-border bg-white"
            >
              <option value="">Select a buyer-ready lot...</option>
              {gradeableListings.map((listing) => (
                <option key={listing.id} value={listing.id}>
                  {listing.cropName} · #{listing.id.slice(-6)} · {Number(listing.availableQuantity).toLocaleString('en-IN')} {listing.unit} ({listing.sellerName}) · Grade {listing.qualityGrade || 'Ungraded'}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Quality Grade">
              <select
                value={gradeForm.grade}
                onChange={(e) => {
                  const g = e.target.value;
                  const sc = String(FPO_DEFAULT_GRADE_SCORES[g] ?? 80);
                  setGradeForm({
                    ...gradeForm,
                    grade: g,
                    score: sc,
                    colorScore: sc,
                    sizeScore: String(Math.max(60, Number(sc) - 2)),
                    freshnessScore: String(Math.min(99, Number(sc) + 1)),
                    damagePercent: String(Math.max(0, Math.round((100 - Number(sc)) * 0.35))),
                  });
                }}
                className="w-full h-11 px-3 rounded-xl border border-border bg-white"
                disabled={!gradeForm.listingId}
              >
                <option value="">Select grade...</option>
                <option value="A+">Grade A+ — Premium</option>
                <option value="A">Grade A — High quality</option>
                <option value="B+">Grade B+ — Good quality</option>
                <option value="B">Grade B — Standard</option>
                <option value="C">Grade C — Basic</option>
              </select>
            </Field>
            <Field label="Overall Score (0–100)">
              <input
                type="number"
                min={0}
                max={100}
                value={gradeForm.score}
                onChange={(e) => setGradeForm({ ...gradeForm, score: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-border bg-white"
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Field label="Color">
              <input type="number" min={0} max={100} value={gradeForm.colorScore} onChange={(e) => setGradeForm({ ...gradeForm, colorScore: e.target.value })} className="w-full h-10 px-2.5 rounded-xl border border-border bg-white text-sm" />
            </Field>
            <Field label="Size">
              <input type="number" min={0} max={100} value={gradeForm.sizeScore} onChange={(e) => setGradeForm({ ...gradeForm, sizeScore: e.target.value })} className="w-full h-10 px-2.5 rounded-xl border border-border bg-white text-sm" />
            </Field>
            <Field label="Freshness">
              <input type="number" min={0} max={100} value={gradeForm.freshnessScore} onChange={(e) => setGradeForm({ ...gradeForm, freshnessScore: e.target.value })} className="w-full h-10 px-2.5 rounded-xl border border-border bg-white text-sm" />
            </Field>
            <Field label="Damage %">
              <input type="number" min={0} max={100} value={gradeForm.damagePercent} onChange={(e) => setGradeForm({ ...gradeForm, damagePercent: e.target.value })} className="w-full h-10 px-2.5 rounded-xl border border-border bg-white text-sm" />
            </Field>
          </div>
          <Field label="Buyer-visible quality note" hint="Creates an FPO inspection scan and updates buyer-visible listing quality.">
            <textarea value={gradeForm.notes} onChange={(e) => setGradeForm({ ...gradeForm, notes: e.target.value })} rows={2} placeholder="Color, size, moisture, or handling details..."
              className="w-full p-3 rounded-xl border border-border bg-white text-sm" />
          </Field>
          {gradeError && <div role="alert" className="p-3 rounded-xl bg-red-50 text-red-700 text-sm">{gradeError}</div>}
          <Button onClick={saveGrade} className="w-full" variant="lime" disabled={!gradeForm.listingId || !gradeForm.grade} loading={gradeSaving}>Save Grade &amp; Inspection</Button>
        </div>
      </Modal>

      {/* AI Vision Quality Scan Modal */}
      <Modal open={showScanModal} onClose={() => !scanRunning && setShowScanModal(false)} title="AI Quality Vision Scan" maxW="max-w-md">
        <div className="space-y-4">
          <Field label="Target FPO Lot">
            <select
              value={scanForm.listingId}
              onChange={(e) => {
                const l = activeListings.find((x) => x.id === e.target.value);
                setScanForm({
                  ...scanForm,
                  listingId: e.target.value,
                  cropName: l?.cropName ?? scanForm.cropName,
                  variety: l?.variety ?? '',
                  imageUrl: l ? (imagesFor(l)[0] ?? cropImage(l.cropName)) : scanForm.imageUrl,
                });
              }}
              className="w-full h-11 px-3 rounded-xl border border-border bg-white"
            >
              <option value="">Select lot...</option>
              {activeListings.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.cropName} · #{l.id.slice(-6)} · {l.availableQuantity} {l.unit} ({l.sellerName})
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Crop">
              <input value={scanForm.cropName} onChange={(e) => setScanForm({ ...scanForm, cropName: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
            </Field>
            <Field label="Variety">
              <input value={scanForm.variety} onChange={(e) => setScanForm({ ...scanForm, variety: e.target.value })} placeholder="Optional" className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
            </Field>
          </div>
          <Field label="Upload Lot Photo">
            <input type="file" accept="image/*" onChange={handleScanImageUpload} className="w-full text-xs text-foreground-secondary file:mr-3 file:py-2 file:px-3 file:rounded-full file:border-0 file:bg-brand-subtle file:text-brand-deep file:font-semibold" />
          </Field>
          <Field label="Or Image URL" hint="Used when no local photo is uploaded.">
            <input value={scanForm.imageUrl} onChange={(e) => setScanForm({ ...scanForm, imageUrl: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white text-xs" />
          </Field>
          {(scanForm.imageBase64 || scanForm.imageUrl) && (
            <div className="rounded-xl overflow-hidden border border-border aspect-[16/9] bg-background-secondary">
              <img src={scanForm.imageBase64 || scanForm.imageUrl} alt={scanForm.cropName} className="w-full h-full object-cover" />
            </div>
          )}
          {scanError && <div role="alert" className="p-3 rounded-xl bg-red-50 text-red-700 text-sm">{scanError}</div>}
          <Button onClick={runQualityScan} className="w-full" variant="lime" loading={scanRunning}>
            <Camera className="w-4 h-4" /> Run AI Quality Scan
          </Button>
        </div>
      </Modal>

      {/* Publish FPO Listing Modal */}
      <Modal open={showPublishModal} onClose={() => !publishSaving && setShowPublishModal(false)} title="Publish FPO Marketplace Listing" maxW="max-w-lg">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Crop">
              <input
                list="fpo-crop-suggestions"
                value={publishForm.cropName}
                onChange={(e) => setPublishForm({ ...publishForm, cropName: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-border bg-white"
              />
              <datalist id="fpo-crop-suggestions">
                {(db.crops.length ? db.crops.map((c) => c.name) : crops).map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </Field>
            <Field label="Source Member Farmer">
              <select
                value={publishForm.farmerId}
                onChange={(e) => setPublishForm({ ...publishForm, farmerId: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-border bg-white"
              >
                {memberFarmers.length === 0 ? (
                  <option value="">Default FPO member</option>
                ) : memberFarmers.map((f) => (
                  <option key={f.id} value={f.id}>{f.name} ({f.code})</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Quantity">
              <input type="number" min={1} value={publishForm.quantity} onChange={(e) => setPublishForm({ ...publishForm, quantity: e.target.value })} placeholder="e.g. 50" className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
            </Field>
            <Field label="Unit">
              <select value={publishForm.unit} onChange={(e) => setPublishForm({ ...publishForm, unit: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
                <option value="qtl">qtl (100 kg)</option>
                <option value="kg">kg</option>
              </select>
            </Field>
            <Field label={`Price (₹/${publishForm.unit})`}>
              <input type="number" min={1} value={publishForm.expectedPrice} onChange={(e) => setPublishForm({ ...publishForm, expectedPrice: e.target.value })} placeholder="e.g. 2400" className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Quality Grade">
              <select value={publishForm.qualityGrade} onChange={(e) => setPublishForm({ ...publishForm, qualityGrade: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
                <option value="A+">Grade A+</option>
                <option value="A">Grade A</option>
                <option value="B+">Grade B+</option>
                <option value="B">Grade B</option>
                <option value="C">Grade C</option>
              </select>
            </Field>
            <Field label="Harvest Date">
              <input type="date" value={publishForm.harvestDate} onChange={(e) => setPublishForm({ ...publishForm, harvestDate: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
            </Field>
          </div>
          <Field label="Hub / Pickup Location">
            <input value={publishForm.location} onChange={(e) => setPublishForm({ ...publishForm, location: e.target.value })} placeholder="e.g. Nashik, Maharashtra" className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
          </Field>
          <Field label="Description (visible to buyers)">
            <textarea value={publishForm.description} onChange={(e) => setPublishForm({ ...publishForm, description: e.target.value })} rows={2} placeholder="Packaging, moisture, cold storage details..." className="w-full p-3 rounded-xl border border-border bg-white text-sm" />
          </Field>
          {publishError && <div role="alert" className="p-3 rounded-xl bg-red-50 text-red-700 text-sm">{publishError}</div>}
          <Button onClick={publishListing} className="w-full" variant="lime" loading={publishSaving}>Publish to Buyer Marketplace</Button>
        </div>
      </Modal>

      {/* Edit FPO Listing Modal */}
      <Modal open={!!editListing} onClose={() => !editSaving && setEditListing(null)} title={`Edit ${editListing?.cropName || ''} Listing`} maxW="max-w-md">
        {editListing && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label={`Price (₹/${editListing.unit})`}>
                <input type="number" min={1} value={editForm.expectedPrice} onChange={(e) => setEditForm({ ...editForm, expectedPrice: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
              </Field>
              <Field label={`Available (${editListing.unit})`}>
                <input type="number" min={0} value={editForm.availableQuantity} onChange={(e) => setEditForm({ ...editForm, availableQuantity: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Quality Grade">
                <select value={editForm.qualityGrade} onChange={(e) => setEditForm({ ...editForm, qualityGrade: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
                  <option value="A+">Grade A+</option>
                  <option value="A">Grade A</option>
                  <option value="B+">Grade B+</option>
                  <option value="B">Grade B</option>
                  <option value="C">Grade C</option>
                </select>
              </Field>
              <Field label="Status">
                <select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
                  <option value="ACTIVE">ACTIVE (Live for buyers)</option>
                  <option value="DRAFT">DRAFT (Paused)</option>
                  <option value="RESERVED">RESERVED</option>
                  <option value="SOLD_OUT">SOLD_OUT</option>
                </select>
              </Field>
            </div>
            <Field label="Location">
              <input value={editForm.location} onChange={(e) => setEditForm({ ...editForm, location: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
            </Field>
            <Field label="Description">
              <textarea value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} rows={2} className="w-full p-3 rounded-xl border border-border bg-white text-sm" />
            </Field>
            {editError && <div role="alert" className="p-3 rounded-xl bg-red-50 text-red-700 text-sm">{editError}</div>}
            <Button onClick={saveEditListing} className="w-full" variant="lime" loading={editSaving}>Save Changes</Button>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
};

// ====================== BUYER PROCUREMENT HUB PAGE ======================
// Merged: BuyerBulkProcurementPage + BuyerRecurringOrdersPage
const BuyerProcurementPage: React.FC = () => {
  const { version } = useSystem();
  const [tab, setTab] = useState<'rfq' | 'subscriptions' | 'compare' | 'history'>('rfq');
  const [selectedItems, setSelectedItems] = useState<Record<string, any>>({});
  const [rfqForm, setRfqForm] = useState({ crop: 'Tomato', qty: 5000, delivery: '', notes: '' });
  const [showCreateSub, setShowCreateSub] = useState(false);
  const [subForm, setSubForm] = useState({ crop: 'Tomato', qty: 500, frequency: 'weekly', startDate: '', endDate: '' });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  // Load from store: marketplace listings for the buyer to browse.
  const requests = useMemo(() => db.produce.filter((p) => p.status === 'ACTIVE'), [version]);

  // Subscriptions are state, not a memo: "Create Subscription" appends to them,
  // and a memoised array made the create handler throw. A real backend would
  // persist these; in demo mode they live for the session.
  const [subscriptions, setSubscriptions] = useState([
    { id: 'SUB001', cropName: 'Tomato', quantity: 500, frequency: 'weekly', pricePerQtl: 2850, status: 'ACTIVE', nextDelivery: '2026-09-02', deliveryLocation: 'Pune, Maharashtra' },
    { id: 'SUB002', cropName: 'Onion', quantity: 800, frequency: 'biweekly', pricePerQtl: 2200, status: 'ACTIVE', nextDelivery: '2026-09-05', deliveryLocation: 'Pune, Maharashtra' },
    { id: 'SUB003', cropName: 'Pomegranate', quantity: 200, frequency: 'monthly', pricePerQtl: 6700, status: 'ACTIVE', nextDelivery: '2026-09-15', deliveryLocation: 'Mumbai, Maharashtra' },
  ]);

  // Load orders from the store, scoped to the current buyer.
  const orders = useMemo(() => {
    const actor = getActorIds('BUYER');
    if (!actor.buyerId) return [];
    return db.orders.filter((o) => o.buyerId === actor.buyerId).map((o) => ({
      ...o,
      isRecurring: false,
      items: o.items.map((it) => ({ ...it, produce: { cropName: resolveCropName(it) } })),
    }));
  }, [version]);

  const loading = false;

  // Bulk = the larger lots available to this buyer. The old 1,000 kg cutoff
  // filtered out every seeded listing (most are 500–800 kg), so the panel
  // always said "No bulk suppliers found" even with 33 live listings.
  const highVolume = requests
    .filter((r: any) => (r.availableQuantity || r.requiredQuantity || 0) >= 500)
    .sort((a: any, b: any) => (b.availableQuantity || 0) - (a.availableQuantity || 0));
  const activeSubscriptions = subscriptions.filter((s: any) => s.status === 'ACTIVE');
  const upcomingDeliveries = subscriptions.filter((s: any) => s.nextDelivery).slice(0, 3);

  const totalProcurementValue = highVolume.reduce((s, r: any) => s + ((r.expectedPrice || 0) * (r.availableQuantity || r.requiredQuantity || 0) / 100), 0)
    + subscriptions.reduce((s, sub) => s + ((sub.quantity || 0) / 100) * (sub.pricePerQtl || 0), 0);

  const handleSubmitRFQ = async () => {
    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 1000));
    setSubmitting(false);
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 3000);
  };

  const handleCreateSub = async () => {
    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 1000));
    const newSub = { id: `SUB${Date.now()}`, cropName: subForm.crop, quantity: subForm.qty, frequency: subForm.frequency, pricePerQtl: 2800, status: 'ACTIVE', nextDelivery: '2026-09-10', deliveryLocation: 'Pune, Maharashtra' };
    setSubscriptions((prev) => [...prev, newSub]);
    setSubmitting(false);
    setShowCreateSub(false);
  };

  return (
    <DashboardLayout role="buyer">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl text-foreground">Procurement Hub</h1>
          <p className="text-foreground-secondary text-sm mt-1">One platform for spot orders, RFQs, and recurring subscriptions.</p>
        </div>
        <Button onClick={() => setShowCreateSub(true)}><Plus className="w-4 h-4" /> New Subscription</Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
        <div className="rounded-2xl bg-white border border-border p-4">
          <div className="text-xs text-foreground-secondary mb-1">RFQ Suppliers</div>
          <div className="text-2xl font-display font-extrabold text-brand-deep">{highVolume.length}</div>
        </div>
        <div className="rounded-2xl bg-white border border-border p-4">
          <div className="text-xs text-foreground-secondary mb-1">Active Subscriptions</div>
          <div className="text-2xl font-display font-extrabold text-brand-deep">{activeSubscriptions.length}</div>
        </div>
        <div className="rounded-2xl bg-white border border-border p-4">
          <div className="text-xs text-foreground-secondary mb-1">Upcoming Deliveries</div>
          <div className="text-2xl font-display font-extrabold text-green-600">{upcomingDeliveries.length}</div>
        </div>
        <div className="rounded-2xl bg-white border border-border p-4">
          <div className="text-xs text-foreground-secondary mb-1">Total Pipeline Value</div>
          <div className="text-2xl font-display font-extrabold text-brand-deep">₹{(totalProcurementValue / 100000).toFixed(2)}L</div>
        </div>
      </div>

      {upcomingDeliveries.length > 0 && (
        <div className="mt-4 grid sm:grid-cols-3 gap-3">
          {upcomingDeliveries.map((s: any) => (
            <div key={s.id} className="rounded-xl border border-brand-fresh/30 bg-brand-subtle/50 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-foreground">{s.cropName}</div>
                  <div className="text-xs text-foreground-secondary mt-0.5">{s.quantity} KG · {s.frequency}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-semibold text-brand-primary">{s.nextDelivery ? new Date(s.nextDelivery).toLocaleDateString() : 'TBD'}</div>
                  <div className="text-[10px] text-foreground-muted">{s.deliveryLocation?.split(',')[0]}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 mt-5">
        {([
          ['rfq', 'Request Quote'],
          ['subscriptions', 'Subscriptions'],
          ['compare', 'Compare Vendors'],
          ['history', 'History'],
        ] as const).map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)} className={`px-5 py-2.5 rounded-full text-sm font-semibold transition-colors ${tab === t ? 'bg-brand-deep text-white' : 'bg-white border border-border text-foreground hover:bg-background-secondary'}`}>{label}</button>
        ))}
      </div>

      {loading && <Loading />}
      {error && <ErrorState message={error} onRetry={() => setError('')} />}

      {!loading && !error && (
        <>
          {tab === 'rfq' && (
            <div className="grid lg:grid-cols-2 gap-5 mt-5">
              <Panel title="Request for Quote">
                <div className="space-y-4">
                  <Field label="Crop / Commodity">
                    <select value={rfqForm.crop} onChange={(e) => setRfqForm({ ...rfqForm, crop: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
                      {crops.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Quantity (KG)">
                      <input type="number" value={rfqForm.qty} onChange={(e) => setRfqForm({ ...rfqForm, qty: +e.target.value })} min={1000} step={500}
                        className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
                    </Field>
                    <Field label="Delivery Location">
                      <input value={rfqForm.delivery} onChange={(e) => setRfqForm({ ...rfqForm, delivery: e.target.value })} placeholder="e.g. Mumbai"
                        className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
                    </Field>
                  </div>
                  <Field label="Additional Notes">
                    <textarea value={rfqForm.notes} onChange={(e) => setRfqForm({ ...rfqForm, notes: e.target.value })} rows={3} placeholder="Quality requirements, delivery timeline..."
                      className="w-full p-3 rounded-xl border border-border bg-white text-sm" />
                  </Field>
                  {submitted && <div className="text-green-600 text-sm font-semibold p-3 rounded-xl bg-green-50 border border-green-200">RFQ submitted! Vendors will respond within 24 hours.</div>}
                  <Button onClick={handleSubmitRFQ} loading={submitting} className="w-full" variant="lime">
                    <Send className="w-4 h-4" /> Submit RFQ
                  </Button>
                </div>
              </Panel>

              <Panel title="Bulk Suppliers">
                <div className="space-y-3">
                  {highVolume.length === 0 ? <Empty text="No bulk suppliers found." />
                    : highVolume.slice(0, 6).map((r: any) => (
                      <div key={r.id} className="flex items-center justify-between p-3 rounded-xl border border-border bg-white">
                        <div>
                          <div className="font-semibold text-foreground">{r.cropName}{r.variety ? ` (${r.variety})` : ''}</div>
                          <div className="text-xs text-foreground-secondary mt-0.5">{r.farmerName || 'FPO Supplier'} · {(r.availableQuantity || 0).toLocaleString()} KG</div>
                          <div className="flex gap-2 mt-1">
                            {r.qualityGrade && <span className="px-2 py-0.5 rounded-full bg-brand-fresh/15 text-brand-primary text-[10px] font-bold">Grade {r.qualityGrade}</span>}
                            <span className="text-[10px] text-foreground-muted">MOQ: 1000 KG</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono text-brand-deep font-bold">₹{r.expectedPrice}/Qtl</div>
                          <Button variant="ghost" className="text-xs py-1 mt-1" onClick={() => setSelectedItems((prev) => ({ ...prev, [r.id]: r }))}>
                            <Plus className="w-3 h-3" /> Compare
                          </Button>
                        </div>
                      </div>
                    ))}
                </div>
              </Panel>
            </div>
          )}

          {tab === 'subscriptions' && (
            <div className="mt-5 space-y-3">
              {activeSubscriptions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border p-10 text-center">
                  <RefreshCw className="w-8 h-8 mx-auto mb-3 text-foreground-secondary opacity-30" />
                  <p className="text-foreground-secondary font-medium">No active subscriptions yet.</p>
                  <Button onClick={() => setShowCreateSub(true)} variant="lime" className="mt-4"><Plus className="w-4 h-4" /> Create Subscription</Button>
                </div>
              ) : (
                activeSubscriptions.map((s: any) => (
                  <div key={s.id} className="rounded-2xl border border-border bg-white p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-brand-subtle flex items-center justify-center shrink-0">
                          <Package className="w-5 h-5 text-brand-deep" />
                        </div>
                        <div>
                          <div className="font-semibold text-foreground text-base">{s.cropName}</div>
                          <div className="text-xs text-foreground-secondary mt-0.5">
                            {s.quantity} KG · Every {s.frequency === 'weekly' ? 'week' : s.frequency === 'biweekly' ? '2 weeks' : 'month'}
                            <span className="mx-1">·</span>₹{s.pricePerQtl}/Qtl
                          </div>
                          <div className="flex items-center gap-2 mt-1.5">
                            <StatusBadge status={s.status} />
                            <span className="text-[10px] text-foreground-muted">{s.deliveryLocation}</span>
                            <span className="text-[10px] text-brand-primary font-semibold">Next: {new Date(s.nextDelivery).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2 sm:ml-auto">
                        <Button variant="ghost" className="text-xs py-1.5"><Edit3 className="w-3 h-3" /> Edit</Button>
                        <Button variant="danger" className="text-xs py-1.5"><X className="w-3 h-3" /> Pause</Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'compare' && (
            <Panel title="Vendor Comparison" className="mt-5">
              {Object.keys(selectedItems).length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border p-10 text-center">
                  <ShoppingBag className="w-8 h-8 mx-auto mb-3 text-foreground-secondary opacity-30" />
                  <p className="text-foreground-secondary font-medium">No vendors selected for comparison.</p>
                  <p className="text-foreground-muted text-xs mt-1">Go to "Request Quote" tab and click "Compare" on suppliers.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wider text-foreground-muted border-b border-border bg-background-secondary/40">
                        <th className="py-3 px-4">Vendor</th><th className="py-3 px-4">Crop</th><th className="py-3 px-4">Available</th><th className="py-3 px-4">Grade</th><th className="py-3 px-4">Price/Qtl</th><th className="py-3 px-4">Total Value</th><th className="py-3 px-4">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {Object.values(selectedItems).map((r: any) => (
                        <tr key={r.id}>
                          <td className="py-3 px-4 font-medium text-foreground">{r.farmerName || 'FPO Supplier'}</td>
                          <td className="py-3 px-4">{r.cropName}</td>
                          <td className="py-3 px-4 font-mono">{(r.availableQuantity || 0).toLocaleString()} KG</td>
                          <td className="py-3 px-4">{r.qualityGrade ? <span className="px-2 py-0.5 rounded-full bg-brand-fresh/15 text-brand-primary text-[11px] font-bold">Grade {r.qualityGrade}</span> : '--'}</td>
                          <td className="py-3 px-4 font-mono font-bold text-brand-deep">₹{r.expectedPrice}</td>
                          <td className="py-3 px-4 font-mono">₹{(((r.availableQuantity || 0) / 100) * (r.expectedPrice || 0)).toLocaleString()}</td>
                          <td className="py-3 px-4"><Button variant="lime" className="text-xs py-1.5"><ShoppingBag className="w-3 h-3" /> Order</Button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          )}

          {tab === 'history' && (
            <div className="mt-5 space-y-4">
              <Panel title="RFQ History">
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-foreground-secondary text-sm">
                  No RFQs submitted yet. Submit a quote request to see history here.
                </div>
              </Panel>
              <Panel title="Subscription History">
                <div className="space-y-3">
                  {orders.filter((o: any) => o.isRecurring).length === 0 ? <Empty text="No recurring order history yet." />
                    : orders.filter((o: any) => o.isRecurring).map((o: any) => (
                      <div key={o.id} className="flex items-center justify-between p-3 rounded-xl border border-border bg-white">
                        <div>
                          <div className="font-mono text-sm text-brand-deep">{o.id}<span className="ml-2"><StatusBadge status={o.status} /></span></div>
                          <div className="text-xs text-foreground-secondary mt-0.5">{o.items?.map((it: any) => `${it.quantity} KG ${it.produce?.cropName}`).join(', ')}</div>
                          <div className="text-[11px] text-foreground-muted mt-0.5">₹{o.totalAmount?.toLocaleString()} · {new Date(o.createdAt).toLocaleDateString()}</div>
                        </div>
                        <Button variant="ghost" className="text-xs py-1.5"><RefreshCw className="w-3 h-3" /> Reorder</Button>
                      </div>
                    ))}
                </div>
              </Panel>
            </div>
          )}
        </>
      )}

      <Modal open={showCreateSub} onClose={() => setShowCreateSub(false)} title="Create Recurring Subscription">
        <div className="space-y-4">
          <Field label="Crop">
            <select value={subForm.crop} onChange={(e) => setSubForm({ ...subForm, crop: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
              {crops.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Quantity per Delivery (KG)">
              <input type="number" value={subForm.qty} onChange={(e) => setSubForm({ ...subForm, qty: +e.target.value })} min={100}
                className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
            </Field>
            <Field label="Frequency">
              <select value={subForm.frequency} onChange={(e) => setSubForm({ ...subForm, frequency: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
                <option value="weekly">Weekly</option>
                <option value="biweekly">Bi-weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start Date">
              <input type="date" value={subForm.startDate} onChange={(e) => setSubForm({ ...subForm, startDate: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
            </Field>
            <Field label="End Date (optional)">
              <input type="date" value={subForm.endDate} onChange={(e) => setSubForm({ ...subForm, endDate: e.target.value })} className="w-full h-11 px-3 rounded-xl border border-border bg-white" />
            </Field>
          </div>
          <Button onClick={handleCreateSub} loading={submitting} className="w-full" variant="lime"><RefreshCw className="w-4 h-4" /> Create Subscription</Button>
        </div>
      </Modal>
    </DashboardLayout>
  );
};

// ====================== PLACEHOLDER PAGE ======================
const Placeholder: React.FC<{ role: string; title: string }> = ({ role, title }) => (
  <DashboardLayout role={role}>
    <h1 className="font-display font-bold text-2xl text-foreground">{title}</h1>
    <p className="text-foreground-secondary text-sm">This section is connected to the backend. Implement custom features here.</p>
    <div className="mt-6"><Empty text="No data yet — features coming soon." /></div>
  </DashboardLayout>
);

// ====================== EXPORTS ======================
export const FarmerPages = {
  Farm: FarmerFarmPage,
  Produce: FarmerProducePage,
  Orders: FarmerOrdersPage,
  Logistics: () => <DashboardLayout role="farmer"><FarmerLogisticsPage /></DashboardLayout>,
  AIIntelligence: () => <DashboardLayout role="farmer"><FarmerAIIntelligencePage /></DashboardLayout>,
  Payments: FarmerPaymentsPage,
  Traceability: FarmerTraceabilityPage,
  Marketplace: FarmerMarketplacePage,
  AIInsights: FarmerAIInsightsPage,
  Demand: FarmerAIInsightsPage,
  Price: FarmerLiveMandiPage,
  Quality: CropQualityPage,
  Schemes: () => <SchemesPage role="FARMER" />,
  Assistant: () => <AssistantPage role="FARMER" />,
  Analytics: FarmerAnalyticsPage,
  Profile: FarmerFarmPage,
  Settings: () => <SettingsPage role="farmer" />,
  Blockchain: () => <BlockchainVerifyPage role="farmer" />,
};

// ====================== FPO & BUYER WRAPPERS ======================
const FpoMarketplaceWrapper: React.FC = () => <DashboardLayout role="fpo"><FpoMarketplace /></DashboardLayout>;
const FpoInventoryWrapper: React.FC = () => <DashboardLayout role="fpo"><FpoInventory /></DashboardLayout>;
const FpoQualityWrapper: React.FC = () => <DashboardLayout role="fpo"><FpoQuality /></DashboardLayout>;
const FpoPaymentsWrapper: React.FC = () => <DashboardLayout role="fpo"><FpoPayments /></DashboardLayout>;
const FpoAiInsightsWrapper: React.FC = () => <DashboardLayout role="fpo"><FpoAiInsights /></DashboardLayout>;
const FpoFarmersWrapper: React.FC = () => <DashboardLayout role="fpo"><FpoFarmers /></DashboardLayout>;
const FpoDashboardWrapper: React.FC = () => <DashboardLayout role="fpo"><FpoDashboard /></DashboardLayout>;

// The store-backed marketplace (BuyerMarketplacePage) is the routed one: it
// lists live produce from the shared store and places real orders through
// data-service, so purchases flow straight to the FPO / farmer order queues.
// BuyerMarketplacePage already contains its own <DashboardLayout role="buyer">.
const BuyerMarketplaceWrapper: React.FC = () => <BuyerMarketplacePage />;
const BuyerRequirementsWrapper: React.FC = () => <DashboardLayout role="buyer"><BuyerRequirements /></DashboardLayout>;
const BuyerOrdersWrapper: React.FC = () => <DashboardLayout role="buyer"><BuyerOrders /></DashboardLayout>;
const BuyerPaymentsWrapper: React.FC = () => <DashboardLayout role="buyer"><BuyerPayments /></DashboardLayout>;
const BuyerQualityWrapper: React.FC = () => <DashboardLayout role="buyer"><BuyerQuality /></DashboardLayout>;
const BuyerSuppliersWrapper: React.FC = () => <DashboardLayout role="buyer"><BuyerSuppliers /></DashboardLayout>;
const BuyerTraceabilityWrapper: React.FC = () => <DashboardLayout role="buyer"><BuyerTraceability /></DashboardLayout>;
const BuyerAiInsightsWrapper: React.FC = () => <DashboardLayout role="buyer"><BuyerAiInsights /></DashboardLayout>;
const BuyerDashboardWrapper: React.FC = () => <DashboardLayout role="buyer"><BuyerDashboard /></DashboardLayout>;


export const FpoPages = {
  Dashboard: FpoDashboardWrapper,
  Farmers: FpoFarmersWrapper,
  Produce: FpoProducePage,
  Aggregation: FpoAggregationPage,
  Inventory: FpoInventoryWrapper,
  Orders: FpoOrdersPage,
  Buyers: FpoBuyersPage,
  Procurement: FpoProcurementPage,
  Logistics: FpoLogisticsPage,
  Settlements: FpoSettlementsPage,
  Analytics: FpoAnalyticsPage,
  Marketplace: FpoMarketplaceWrapper,
  Quality: FpoQualityWrapper,
  Payments: FpoPaymentsWrapper,
  AiInsights: FpoAiInsightsWrapper,
  Schemes: () => <SchemesPage role="FPO" />,
  Assistant: () => <AssistantPage role="FPO" />,
  Settings: () => <SettingsPage role="fpo" />,
  Blockchain: () => <BlockchainVerifyPage role="fpo" />,
};

export const BuyerPages = {
  Dashboard: BuyerDashboardWrapper,
  Marketplace: BuyerMarketplaceWrapper,
  Suppliers: BuyerSuppliersWrapper,
  Orders: BuyerOrdersWrapper,
  Procurement: BuyerProcurementPage,
  Requirements: BuyerRequirementsWrapper,
  Quality: BuyerQualityWrapper,
  Payments: BuyerPaymentsWrapper,
  Traceability: BuyerTraceabilityWrapper,
  AiInsights: BuyerAiInsightsWrapper,
  Schemes: () => <SchemesPage role="BUYER" />,
  Assistant: () => <AssistantPage role="BUYER" />,
  Analytics: BuyerAnalyticsPage,
  MarketPrices: BuyerLiveMandiPage,
  Settings: () => <SettingsPage role="buyer" />,
  Blockchain: () => <BlockchainVerifyPage role="buyer" />,
};

export const AdminPages = {
  Dashboard: AdminDashboardPage,
  Users: AdminUsersPage,
  Farmers: AdminFarmersPage,
  Fpos: AdminFposPage,
  Buyers: AdminBuyersPage,
  Produce: AdminProducePage,
  Orders: AdminOrdersPage,
  Payments: AdminPaymentsPage,
  Settlements: AdminSettlementsPage,
  Verification: AdminVerificationPage,
  Reports: AdminReportsPage,
  Schemes: () => <SchemesPage role="ADMIN" />,
  Analytics: AdminAnalyticsPage,
  MarketPrices: AdminLiveMandiPage,
  Settings: () => <SettingsPage role="admin" />,
  Blockchain: () => <BlockchainVerifyPage role="admin" />,
};
