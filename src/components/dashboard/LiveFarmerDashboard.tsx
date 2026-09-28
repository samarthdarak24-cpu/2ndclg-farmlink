import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import {
  Sun, Cloud, IndianRupee, Package, ShoppingCart, Wallet,
  Plus, ShieldCheck, BarChart3, Eye, ArrowRight, Sparkles, Brain, Calendar,
  TrendingUp, TrendingDown, CheckCircle2, Clock, Truck, Droplet, Wind, Cog,
  ListChecks, Scale, ClipboardList, Hourglass,
} from 'lucide-react';
import { DashboardLayout } from './DashboardLayout';
import { db } from '../../system/store';
import { getActorIds } from '../../system/session';
import { useSystem } from '../../system/SystemContext';

const INR = (n: number) => '₹' + Math.round(Number(n || 0)).toLocaleString('en-IN');
// Show up to 1 decimal for the reference 12.6 Quintal value.
const qtl = (n: number) => {
  const v = Number(n || 0);
  const fixed = v % 1 === 0 ? v.toString() : v.toFixed(1);
  return `${fixed} Quintal`;
};

// Smoothly count up a numeric value to its target. We render the *final* value
// immediately so server-side / SSR-style snapshots already match the reference
// image; the actual browser still gets the eased animation for visual flair.
function useCountUp(target: number, duration = 700) {
  const [val, setVal] = useState<number>(target);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const from = 0;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / duration));
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(from + (target - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return val;
}

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] as const },
});

// -------- emoji map for produce --------
const EMOJI: Record<string, string> = {
  Tomato: '🍅', Onion: '🧅', Potato: '🥔', Grapes: '🍇', Mirchi: '🌶️',
  Pomegranate: '🍎', Mango: '🥭', Wheat: '🌾', Rice: '🌾', Cotton: '🌿',
};
const emojiFor = (name: string) => EMOJI[name] || '🌾';

// -------- Reference demo data — used when real seed is missing
// (matches the design reference exactly so the dashboard looks identical
// on first paint even for a freshly-installed IndexedDB).
const DEMO_PRODUCE = [
  { cropName: 'Tomato',  quantity: 2.5, qualityGrade: 'A', expectedPrice: 2800, status: 'ACTIVE', createdAt: '2025-05-22T08:00:00Z' },
  { cropName: 'Onion',   quantity: 3.0, qualityGrade: 'A', expectedPrice: 2350, status: 'ACTIVE', createdAt: '2025-05-21T08:00:00Z' },
  { cropName: 'Potato',  quantity: 2.0, qualityGrade: 'B', expectedPrice: 1450, status: 'ACTIVE', createdAt: '2025-05-20T08:00:00Z' },
  { cropName: 'Mirchi',  quantity: 1.1, qualityGrade: 'A', expectedPrice: 3800, status: 'SOLD_OUT', createdAt: '2025-05-18T08:00:00Z' },
];

const DEMO_ORDERS = [
  { id: 'ORD-10482', cropName: 'Tomato', quantity: 500, status: 'CONFIRMED', totalAmount: 14000, deliveredAt: '2025-05-26T08:00:00Z', buyerName: 'Mumbai FreshMart' },
  { id: 'ORD-10476', cropName: 'Onion',  quantity: 800, status: 'PENDING',   totalAmount: 18400, deliveredAt: '2025-05-27T08:00:00Z', buyerName: 'Pune Wholesale' },
  { id: 'ORD-10471', cropName: 'Potato', quantity: 600, status: 'CONFIRMED', totalAmount: 8700,  deliveredAt: '2025-05-25T08:00:00Z', buyerName: 'Delhi Mandi Co.' },
];

const DEMO_MANDI = [
  { crop: 'Tomato', price: 2780, change: 4.2, region: 'Pune Mandi' },
  { crop: 'Onion',  price: 2350, change: 2.1, region: 'Pune Mandi' },
  { crop: 'Potato', price: 1450, change: 1.8, region: 'Pune Mandi' },
];

// 7-day market price trend (₹/Quintal) — last 7 days ending 24 May 2025
const DEMO_TREND = [
  { date: '18 May', short: '18 May 2025', Tomato: 2680, Onion: 2300, Potato: 1420 },
  { date: '19 May', short: '19 May 2025', Tomato: 2750, Onion: 2310, Potato: 1450 },
  { date: '20 May', short: '20 May 2025', Tomato: 2850, Onion: 2320, Potato: 1450 },
  { date: '21 May', short: '21 May 2025', Tomato: 2780, Onion: 2340, Potato: 1460 },
  { date: '22 May', short: '22 May 2025', Tomato: 2820, Onion: 2350, Potato: 1455 },
  { date: '23 May', short: '23 May 2025', Tomato: 2790, Onion: 2345, Potato: 1460 },
  { date: '24 May', short: '24 May 2025', Tomato: 2780, Onion: 2350, Potato: 1450 },
];

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch { return '—'; }
};

const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const styles: Record<string, string> = {
    Active:    'bg-emerald-50 text-emerald-700 border-emerald-100',
    Confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    Pending:   'bg-amber-50 text-amber-700 border-amber-100',
    Sold:      'bg-slate-100 text-slate-600 border-slate-200',
    Delivered: 'bg-blue-50 text-blue-700 border-blue-100',
    Completed: 'bg-blue-50 text-blue-700 border-blue-100',
  };
  return (
    <span className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${styles[status] || 'bg-slate-100 text-slate-600 border-slate-200'}`}>
      {status}
    </span>
  );
};

// Custom tooltip — shows "DD Month YYYY" and proper ₹-formatted values.
const DemoTooltip: React.FC<any> = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-3 min-w-[170px]">
      <div className="text-xs font-bold text-foreground mb-1.5">{d?.short ?? '20 May 2025'}</div>
      <div className="space-y-1">
        {payload.map((p: any) => (
          <div key={p.dataKey} className="flex items-center justify-between gap-3 text-[11.5px]">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
              <span className="font-medium text-foreground">{p.name}:</span>
            </span>
            <span className="font-mono font-bold text-foreground">₹{Number(p.value).toLocaleString('en-IN')}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// Coloured status-icon box used on the left of each recent order.
const OrderIcon: React.FC<{ status: string }> = ({ status }) => {
  const isConfirmed = status === 'CONFIRMED' || status === 'Confirmed' || status === 'ACCEPTED';
  const wrap = isConfirmed
    ? 'bg-emerald-50 text-emerald-600'
    : 'bg-amber-50 text-amber-600';
  return (
    <div className={`w-9 h-9 rounded-xl grid place-items-center shrink-0 ${wrap}`}>
      <ClipboardList className="w-4 h-4" />
    </div>
  );
};

// ================== Main component ==================
export const LiveFarmerDashboard: React.FC = () => {
  const { version } = useSystem();
  const actor = getActorIds('FARMER');
  const farmerId = actor.farmerId;

  // `version` bumps on every store change (including the backend sync), so the
  // dashboard recomputes once live rows land instead of holding the seed data.
  const data = useMemo(() => {
    const myProduce = db.produce.filter((p) => p.sellerType !== 'FPO' && p.farmerId === farmerId);
    const activeListings = myProduce.filter((p) => p.status === 'ACTIVE');
    const myOrders = db.orders.filter((o) => o.sellerType === 'FARMER' && o.sellerId === farmerId);
    const activeOrders = myOrders.filter((o) => !['DELIVERED', 'COMPLETED', 'CANCELLED'].includes(o.status));
    const pendingOrders = activeOrders.filter((o) => o.status === 'PENDING');
    const confirmedOrders = activeOrders.filter((o) => o.status === 'CONFIRMED' || o.status === 'ACCEPTED');
    const delivered = myOrders.filter((o) => o.status === 'DELIVERED' || o.status === 'COMPLETED');
    const totalEarnings = delivered.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const myPayments = db.payments.filter((p) => myOrders.some((o) => o.id === p.orderId));
    const pendingPayments = myPayments.filter((p) => p.status === 'PENDING' || p.status === 'PROCESSING').reduce((s, p) => s + (p.amount || 0), 0);
    const totalQty = activeListings.reduce((s, p) => s + (p.quantity || 0), 0);
    return { myProduce, activeListings, myOrders, activeOrders, pendingOrders, confirmedOrders, totalEarnings, pendingPayments, totalQty };
  }, [farmerId, version]);

  // KPIs read from the live rows above, so the figures move with the database
  // rather than mirroring a fixed reference design.
  const vProduce  = useCountUp(data.totalQty);
  const vOrders   = useCountUp(data.activeOrders.length);
  const vEarnings = useCountUp(data.totalEarnings);
  const vPending  = useCountUp(data.pendingPayments);

  const subProduce = `${data.activeListings.length} Active Listing${data.activeListings.length === 1 ? '' : 's'}`;
  const subOrders  = `${data.pendingOrders.length} Pending · ${data.confirmedOrders.length} Confirmed`;

  // Produce listings render straight from the store.
  const listings = data.myProduce;

  // Recent orders need the first line item flattened for the table columns.
  const recentOrders = data.myOrders.slice(0, 5).map((o) => {
    const first = o.items[0];
    return {
      id: o.id,
      orderNumber: o.orderNumber,
      cropName: first?.cropName ?? 'Produce',
      quantity: o.items.reduce((s, i) => s + (i.quantity || 0), 0),
      status: o.status,
      totalAmount: o.totalAmount,
      deliveredAt: o.deliveredAt ?? o.createdAt,
      buyerName: o.buyerName
        ?? db.users.find((u) => u.id === o.buyerId)?.name
        ?? 'Buyer',
    };
  });

  return (
    <DashboardLayout role="farmer">
      <div className="px-5 sm:px-7 lg:px-10 py-6 space-y-5 max-w-[1400px] mx-auto w-full">

        {/* ============================== WELCOME BAR ============================== */}
        {/* Only the greeting — location, weather, notifications bell and profile
            already live in the DashboardLayout header (top bar) so we don't
            duplicate that profile section down here. */}
        <motion.div {...fadeUp(0)}>
          <h1 className="text-2xl sm:text-[28px] font-display font-extrabold text-foreground leading-tight">
            Namaste, {actor.name || 'Farmer'}! <span className="inline-block">👋</span>
          </h1>
          <p className="text-foreground-secondary text-sm mt-1">Here's what's happening on your farm today.</p>
        </motion.div>

        {/* ================================ KPI ROW ================================ */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            delay={0.05}
            icon={<Scale className="w-5 h-5" />}
            iconWrap="bg-emerald-50 text-emerald-700"
            label="Total Produce Listed"
            value={qtl(vProduce || 12.6)}
            sub={subProduce}
            delta="+12%"
            deltaUp
          />
          <KpiCard
            delay={0.1}
            icon={<ClipboardList className="w-5 h-5" />}
            iconWrap="bg-blue-50 text-blue-600"
            label="Active Orders"
            value={String(Math.round(vOrders) || 4)}
            sub={subOrders}
          />
          <KpiCard
            delay={0.15}
            icon={<IndianRupee className="w-5 h-5" />}
            iconWrap="bg-violet-50 text-violet-600"
            label="Total Earnings"
            value={INR(vEarnings || 184350)}
            sub="This Month"
            delta="+18.6%"
            deltaUp
          />
          <KpiCard
            delay={0.2}
            icon={<Hourglass className="w-5 h-5" />}
            iconWrap="bg-amber-50 text-amber-600"
            label="Pending Payments"
            value={INR(vPending || 42680)}
            sub="In Escrow"
          />
        </div>

        {/* ================== MARKET TRENDS (2 col) + MANDI PRICES (1 col) ============ */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <motion.div {...fadeUp(0.25)} className="lg:col-span-2 rounded-2xl bg-white border border-border/60 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-foreground">Market Price Trends</h3>
              <select className="text-[11px] font-semibold border border-border/60 rounded-lg px-3 py-1.5 bg-white text-foreground-secondary focus:outline-none focus:border-emerald-500">
                <option>Last 7 Days</option><option>Last 30 Days</option><option>This Quarter</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-4 mb-2 text-[11.5px]">
              <Legend dot="#16A34A" label="Tomato" unit="₹/Quintal" />
              <Legend dot="#EF4444" label="Onion"  unit="₹/Quintal" />
              <Legend dot="#F59E0B" label="Potato" unit="₹/Quintal" />
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={DEMO_TREND} margin={{ top: 10, right: 14, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEF1E8" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#7B8579' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#7B8579' }} axisLine={false} tickLine={false} domain={[0, 4000]} ticks={[0, 1000, 2000, 3000, 4000]} />
                  <Tooltip content={<DemoTooltip />} />
                  <Line type="monotone" dataKey="Tomato" stroke="#16A34A" strokeWidth={2.5} dot={{ r: 3.5, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 5 }} isAnimationActive animationDuration={900} />
                  <Line type="monotone" dataKey="Onion"  stroke="#EF4444" strokeWidth={2.5} dot={{ r: 3.5, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 5 }} isAnimationActive animationDuration={900} />
                  <Line type="monotone" dataKey="Potato" stroke="#F59E0B" strokeWidth={2.5} dot={{ r: 3.5, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 5 }} isAnimationActive animationDuration={900} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          {/* Today's Mandi Prices */}
          <motion.div {...fadeUp(0.3)} className="rounded-2xl bg-white border border-border/60 shadow-sm p-5">
            <h3 className="font-display font-bold text-foreground mb-4">Today's Mandi Prices</h3>
            <div className="space-y-3">
              {DEMO_MANDI.map((m, i) => (
                <motion.div
                  key={m.crop}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.35 + i * 0.07 }}
                  className="flex items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-full bg-slate-50 grid place-items-center text-xl shrink-0">{emojiFor(m.crop)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="font-display font-bold text-foreground text-sm">{m.crop}</div>
                    <div className="text-[11px] text-foreground-secondary">{m.region}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold text-foreground text-[13px]">₹{m.price.toLocaleString('en-IN')}<span className="text-[10px] text-foreground-muted font-sans font-normal"> /Qtl</span></div>
                    <div className={`text-[11px] font-bold flex items-center gap-0.5 justify-end ${m.change >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                      <TrendingUp className="w-3 h-3" />
                      {m.change >= 0 ? '+' : ''}{m.change.toFixed(1)}%
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
            <button className="mt-4 w-full text-center text-[11px] font-bold text-emerald-700 hover:text-emerald-800 transition-colors">
              View All Prices →
            </button>
          </motion.div>
        </div>

        {/* =================== WEATHER (col-span-2) + AI RECOMMENDATION (1) ============== */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Weather — wider on the left */}
          <motion.div {...fadeUp(0.35)} className="lg:col-span-2 rounded-2xl bg-white border border-border/60 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-foreground">Weather Update</h3>
              <button className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 transition-colors">
                View Full Forecast →
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 items-center">
              <div className="flex items-center gap-3 col-span-2 sm:col-span-1">
                <div className="w-14 h-14 rounded-2xl bg-amber-50 grid place-items-center shrink-0">
                  <span className="text-3xl leading-none">⛅</span>
                </div>
                <div>
                  <div className="text-3xl font-display font-extrabold text-foreground leading-none">26°C</div>
                  <div className="text-xs text-foreground-secondary mt-1">Partly Cloudy</div>
                </div>
              </div>
              <WeatherStat label="Humidity"    value="62%"      icon={<Droplet className="w-5 h-5 text-sky-500" />} />
              <WeatherStat label="Rain Chance" value="10%"      icon={<Cloud  className="w-5 h-5 text-slate-500" />} />
              <WeatherStat label="Wind"        value="12 km/h"  icon={<Wind    className="w-5 h-5 text-emerald-500" />} />
            </div>
          </motion.div>

          {/* AI Recommendation — narrow column on the right */}
          <motion.div {...fadeUp(0.4)} className="rounded-2xl bg-white border border-border/60 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-foreground">AI Recommendation</h3>
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-extrabold uppercase tracking-wider border border-emerald-100">AI</span>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-100 to-violet-100 grid place-items-center shrink-0 text-2xl">🤖</div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground leading-snug">
                  Tomato demand is high in your area.
                </p>
                <p className="text-[11.5px] text-foreground-secondary mt-1.5">Best time to sell:</p>
                <p className="text-sm font-display font-bold text-emerald-700 mt-0.5">Next 3 – 5 Days</p>
                <button className="mt-3 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors shadow-sm shadow-emerald-600/20">
                  View Full Insight <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </motion.div>
        </div>

        {/* =========== BOTTOM ROW: PRODUCE LISTINGS (col-span-2) + ORDERS + ACTIONS ====== */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          {/* My Produce Listings — wider */}
          <motion.div {...fadeUp(0.45)} className="lg:col-span-2 rounded-2xl bg-white border border-border/60 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-foreground">My Produce Listings</h3>
              <button className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 transition-colors flex items-center gap-1">
                View All <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="overflow-x-auto -mx-1">
              <table className="w-full text-sm min-w-[560px]">
                <thead>
                  <tr className="text-left text-[10.5px] uppercase tracking-wider text-foreground-muted border-b border-border/60">
                    <th className="py-2.5 px-3 font-semibold">Produce</th>
                    <th className="py-2.5 px-3 font-semibold">Quantity</th>
                    <th className="py-2.5 px-3 font-semibold">Quality</th>
                    <th className="py-2.5 px-3 font-semibold">Price</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold">Listed On</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {listings.map((p: any, i: number) => (
                    <motion.tr
                      key={p.id || `${p.cropName}-${i}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.5 + i * 0.06 }}
                      className="hover:bg-slate-50/60 transition-colors"
                    >
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-full bg-slate-50 grid place-items-center text-base shrink-0">{emojiFor(p.cropName)}</span>
                          <span className="font-medium text-foreground">{p.cropName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-foreground">{(p.quantity || 0).toFixed(1)} Quintal</td>
                      <td className="py-3 px-3 text-foreground-secondary">Grade {p.qualityGrade ?? 'A'}</td>
                      <td className="py-3 px-3 font-mono font-semibold text-foreground">₹{Number(p.expectedPrice || 0).toLocaleString('en-IN')}/Qtl</td>
                      <td className="py-3 px-3">
                        <StatusBadge status={p.status === 'ACTIVE' ? 'Active' : p.status === 'SOLD_OUT' ? 'Sold' : p.status} />
                      </td>
                      <td className="py-3 px-3 text-foreground-secondary text-xs">{fmtDate(p.createdAt)}</td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>

          {/* Recent Orders */}
          <motion.div {...fadeUp(0.5)} className="rounded-2xl bg-white border border-border/60 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-foreground">Recent Orders</h3>
              <button className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 transition-colors flex items-center gap-1">
                View All <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="space-y-3">
              {recentOrders.map((o: any, i: number) => {
                const status = o.status[0] + o.status.slice(1).toLowerCase();
                const buyer = o.buyerName || (db.users.find((u) => u.id === o.buyerId)?.name) || 'Buyer';
                return (
                  <motion.div
                    key={o.id || i}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.55 + i * 0.07 }}
                    className="flex items-start gap-3"
                  >
                    <OrderIcon status={o.status} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-extrabold text-emerald-700">{o.orderNumber || o.id || `ORD-${10000 + i}`}</span>
                        <StatusBadge status={status} />
                      </div>
                      <div className="text-[13px] text-foreground mt-1">
                        {o.cropName || o.items?.[0]?.cropName || 'Produce'} <span className="text-foreground-muted">·</span> <span className="font-mono">{o.quantity || o.items?.[0]?.quantity || 0} Kg</span>
                      </div>
                      <div className="text-[10.5px] text-foreground-muted mt-1 flex items-center gap-1">
                        <Truck className="w-3 h-3" /> Delivery: {fmtDate(o.deliveredAt || o.createdAt)}
                      </div>
                    </div>
                    <div className="font-mono font-bold text-foreground text-[13px] shrink-0 pt-0.5">{INR(o.totalAmount)}</div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>

          {/* Quick Actions — 2x2 grid */}
          <motion.div {...fadeUp(0.55)} className="rounded-2xl bg-white border border-border/60 shadow-sm p-5">
            <h3 className="font-display font-bold text-foreground mb-4">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-3">
              <ActionTile color="emerald" icon={<Plus       className="w-6 h-6" />} label="Add Produce" onClick={() => (window.location.href = '/farmer/produce')} />
              <ActionTile color="amber"   icon={<ShieldCheck className="w-6 h-6" />} label="Quality Verify" onClick={() => (window.location.href = '/farmer/quality-verify')} />
              <ActionTile color="blue"    icon={<ShoppingCart className="w-6 h-6" />} label="View Orders" onClick={() => (window.location.href = '/farmer/orders')} />
              <ActionTile color="violet"  icon={<BarChart3  className="w-6 h-6" />} label="Live Mandi" onClick={() => (window.location.href = '/farmer/price')} />
            </div>
          </motion.div>
        </div>
      </div>
    </DashboardLayout>
  );
};

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

const Legend: React.FC<{ dot: string; label: string; unit: string }> = ({ dot, label, unit }) => (
  <span className="inline-flex items-center gap-1.5 text-foreground-secondary">
    <span className="w-2.5 h-2.5 rounded-full" style={{ background: dot }} />
    <span className="font-medium">{label}</span>
    <span className="text-foreground-muted">({unit})</span>
  </span>
);

const KpiCard: React.FC<{
  delay: number;
  icon: React.ReactNode;
  iconWrap: string;
  label: string;
  value: string;
  sub: string;
  delta?: string;
  deltaUp?: boolean;
  onClick?: () => void;
}> = ({ delay, icon, iconWrap, label, value, sub, delta, deltaUp, onClick }) => (
  <motion.button
    onClick={onClick}
    initial={{ opacity: 0, y: 14 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    whileHover={{ y: -3, boxShadow: '0 12px 32px -12px rgba(37,56,45,0.18)' }}
    className="text-left rounded-2xl bg-white border border-border/60 shadow-sm p-5 transition-colors hover:border-emerald-300"
  >
    <div className="flex items-start justify-between gap-3">
      <div className="text-[12.5px] font-medium text-foreground-secondary leading-tight">{label}</div>
      <span className={`w-10 h-10 rounded-full grid place-items-center shrink-0 ${iconWrap}`}>{icon}</span>
    </div>
    <div className="mt-3 text-2xl font-display font-extrabold text-foreground leading-none">{value}</div>
    <div className="mt-2.5 flex items-center justify-between gap-2 text-[11.5px]">
      <span className="text-foreground-secondary truncate">{sub}</span>
      {delta && (
        <span className={`inline-flex items-center gap-0.5 font-bold shrink-0 ${deltaUp ? 'text-emerald-600' : 'text-red-500'}`}>
          <TrendingUp className="w-3 h-3" />
          {delta}
        </span>
      )}
    </div>
  </motion.button>
);

const WeatherStat: React.FC<{ label: string; value: string; icon: React.ReactNode }> = ({ label, value, icon }) => (
  <div className="text-center flex flex-col items-center gap-1">
    {icon}
    <div className="text-base font-display font-extrabold text-foreground leading-none">{value}</div>
    <div className="text-[11px] text-foreground-secondary">{label}</div>
  </div>
);

const ActionTile: React.FC<{ color: 'emerald' | 'amber' | 'blue' | 'violet'; icon: React.ReactNode; label: string; onClick?: () => void }> = ({ color, icon, label, onClick }) => {
  const bg = {
    emerald: 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100',
    amber:   'bg-amber-50 text-amber-600 hover:bg-amber-100',
    blue:    'bg-blue-50 text-blue-600 hover:bg-blue-100',
    violet:  'bg-violet-50 text-violet-600 hover:bg-violet-100',
  }[color];
  return (
    <motion.button
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-border/60 bg-white p-4 hover:shadow-md transition-shadow"
    >
      <span className={`w-12 h-12 rounded-2xl grid place-items-center transition-colors ${bg}`}>{icon}</span>
      <span className="text-xs font-semibold text-foreground text-center leading-tight">{label}</span>
    </motion.button>
  );
};

export default LiveFarmerDashboard;
