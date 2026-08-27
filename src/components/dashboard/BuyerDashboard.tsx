import React, { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  CloudSun, MapPin, ChevronRight, Calendar, ArrowUpRight, Upload,
  TrendingUp, CircleHelp, Plus, Brain, IndianRupee, Award, Users,
  ClipboardList, ShoppingCart, BarChart3, Apple, Carrot, Bean,
  Activity, CheckCircle, Package, Truck, Star, Bell,
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
} from 'recharts';
import {
  BUYER_PROFILE, MARKET_SNAPSHOT, MONTHLY_SPEND, AI_INSIGHTS,
  ORDERS, SUPPLIERS, PROCUREMENT_CATEGORIES, NOTIFICATIONS,
} from './buyerData';

const ST = {
  pending: 'bg-amber-100 text-amber-800',
  progress: 'bg-blue-100 text-blue-800',
  done: 'bg-emerald-100 text-emerald-700',
  shipped: 'bg-violet-100 text-violet-700',
  confirmed: 'bg-sky-100 text-sky-700',
  in_transit: 'bg-indigo-100 text-indigo-700',
  packed: 'bg-teal-100 text-teal-700',
  cancelled: 'bg-red-100 text-red-700',
};

const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Processing',
  PACKED: 'Packed',
  DISPATCHED: 'Dispatched',
  IN_TRANSIT: 'In Transit',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

const BuyerDashboard: React.FC = () => {
  const rootRef = useRef<HTMLDivElement>(null);
  const imgCardRef = useRef<HTMLDivElement>(null);
  const [showNotifications, setShowNotifications] = useState(false);

  useLayoutEffect(() => {
    const ctx = rootRef.current;
    if (!ctx) return;
    const tween = gsap.context(() => {
      gsap.fromTo('.an-fade',
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0, duration: 0.7, stagger: 0.08, ease: 'power2.out' }
      );
      const img = imgCardRef.current;
      if (img) {
        const imgEl = img.querySelector('img');
        if (imgEl) {
          gsap.fromTo(imgEl, { scale: 1.18 }, { scale: 1, duration: 1.6, ease: 'power3.out' });
          gsap.to(imgEl, { scale: 1.06, duration: 7, yoyo: true, repeat: -1, ease: 'sine.inOut' });
        }
        const onMove = (e: MouseEvent) => {
          const r = img.getBoundingClientRect();
          const rx = (e.clientX - r.left) / r.width - 0.5;
          const ry = (e.clientY - r.top) / r.height - 0.5;
          gsap.to(img, { rotateY: rx * 6, rotateX: -ry * 6, transformPerspective: 700, duration: 0.5 });
        };
        const onLeave = () => gsap.to(img, { rotateX: 0, rotateY: 0, duration: 0.6 });
        img.addEventListener('mousemove', onMove);
        img.addEventListener('mouseleave', onLeave);
        return () => {
          img.removeEventListener('mousemove', onMove);
          img.removeEventListener('mouseleave', onLeave);
        };
      }
    }, ctx);
    return () => tween.revert();
  }, []);

  const recentOrders = ORDERS.slice(0, 5);
  const recommendedSuppliers = SUPPLIERS.filter(s => s.favorite).slice(0, 4);
  const aiInsight = AI_INSIGHTS[0];
  const unreadNotifications = NOTIFICATIONS.filter(n => !n.read).length;

  return (
    <div ref={rootRef} className="[perspective:1000px]">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-6 gap-4">
        <div className="an-fade">
          <h1 className="font-display font-bold text-3xl text-foreground mb-1">Good Morning, FreshRoots Team</h1>
          <p className="text-foreground-secondary text-sm">Source verified produce at the best prices across Maharashtra.</p>
        </div>
        <div className="flex items-center gap-3 an-fade">
          <button className="flex items-center gap-2 px-4 py-2.5 bg-white border border-border rounded-lg text-sm font-medium text-foreground hover:bg-background-secondary transition-colors shadow-sm">
            <Calendar className="w-4 h-4 text-foreground-muted" /> This Month <ChevronRight className="w-3.5 h-3.5 rotate-90" />
          </button>
          <button className="flex items-center gap-2 px-4 py-2.5 bg-brand-deep text-white rounded-lg text-sm font-medium hover:bg-brand-primary transition-colors shadow-sm">
            <Upload className="w-4 h-4" /> Export <ArrowUpRight className="w-3 h-3 opacity-80" />
          </button>
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative w-10 h-10 rounded-full bg-white border border-border grid place-items-center text-foreground-secondary hover:text-brand-deep transition-all"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifications > 0 && (
              <span className="absolute top-1 right-1 w-3 h-3 rounded-full bg-brand-fresh border border-white animate-pulse" />
            )}
          </button>
        </div>
      </div>

      {/* Notifications Dropdown */}
      {showNotifications && (
        <div className="an-fade absolute right-8 top-20 w-96 bg-white border border-border rounded-2xl shadow-xl z-50 overflow-hidden">
          <div className="p-3 border-b border-border flex justify-between items-center bg-background-secondary">
            <span className="text-xs font-bold text-foreground">Notifications ({unreadNotifications})</span>
            <button onClick={() => setShowNotifications(false)} className="text-foreground-secondary hover:text-foreground">
              <span className="text-xs">✕</span>
            </button>
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-border/50">
            {NOTIFICATIONS.map(n => (
              <div key={n.id} className={`p-3 text-xs hover:bg-brand-sage/5 transition-colors cursor-pointer ${!n.read ? 'bg-brand-fresh/5 font-semibold' : ''}`}>
                <div className="flex justify-between items-start gap-1">
                  <p className="text-foreground leading-relaxed">{n.title}: {n.message}</p>
                  {!n.read && <span className="w-1.5 h-1.5 bg-brand-fresh rounded-full shrink-0 mt-1" />}
                </div>
                <span className="text-[9px] text-foreground-muted block mt-1">{n.createdAt}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 flex flex-col gap-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Weather */}
            <div className="an-fade bg-white rounded-2xl p-5 border border-border/40 shadow-card flex flex-col justify-between">
              <div className="flex justify-between items-start mb-5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-brand-deep text-white rounded-full text-xs font-medium">
                  <MapPin className="w-3 h-3" /> {BUYER_PROFILE.location}
                </span>
                <div className="flex gap-1.5 text-foreground-secondary text-xs font-semibold">
                  <span className="px-2 py-1 rounded-full bg-brand-deep text-white">C</span>
                  <span className="px-2 py-1 rounded-full bg-background-secondary">F</span>
                </div>
              </div>
              <div className="flex justify-between items-end">
                <div>
                  <h3 className="text-xl font-bold text-foreground">Thursday</h3>
                  <p className="text-foreground-secondary text-sm mb-3">27 Aug, 2026</p>
                  <div className="flex items-baseline gap-1">
                    <span className="text-5xl font-bold text-foreground">29°</span>
                    <span className="text-2xl font-bold text-foreground">C</span>
                  </div>
                  <p className="text-foreground-secondary text-xs mt-1">High: 32° Low: 21°</p>
                </div>
                <div className="text-center">
                  <CloudSun className="w-14 h-14 text-orange-400 mb-1" />
                  <p className="font-semibold text-foreground">Humid & Clear</p>
                  <p className="text-foreground-secondary text-xs">Feels Like 31°</p>
                </div>
              </div>
            </div>

            {/* Gauge / Procurement Overview */}
            <div className="an-fade bg-white rounded-2xl p-5 border border-border/70 shadow-card">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-bold text-foreground">Procurement Overview</h3>
                <button className="text-xs font-medium text-foreground-secondary bg-background-secondary px-2 py-1 rounded border border-border flex items-center gap-1">
                  Yearly <ChevronRight className="w-3 h-3 rotate-90" />
                </button>
              </div>
              <div className="relative h-32 mb-3 overflow-hidden">
                {PROCUREMENT_CATEGORIES.map((s, i) => {
                  const rot = -90 + i * 45;
                  return (
                    <div key={s.category} className="gauge-band" style={{ borderTopColor: s.color, borderRightColor: s.color, transform: `rotate(${rot}deg)` }} />
                  );
                })}
                <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-16 h-16 rounded-full bg-white shadow-card grid place-items-center text-center z-10 border border-border">
                  <div>
                    <div className="text-sm font-bold text-foreground leading-none">62 T</div>
                    <div className="text-[9px] text-foreground-secondary font-medium text-center px-1">Total Purchased</div>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs font-medium text-foreground-secondary">
                {PROCUREMENT_CATEGORIES.map((s) => (
                  <span key={s.category} className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full" style={{ background: s.color }} /> {s.category} {s.percentage}%
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Chart */}
          <div className="an-fade bg-white rounded-2xl p-5 border border-border/70 shadow-card">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-foreground">Monthly Purchase Analysis</h3>
              <div className="flex gap-2">
                <button className="text-xs font-medium text-foreground-secondary bg-background-secondary px-3 py-1.5 rounded-lg border border-border flex items-center gap-2">
                  Purchased <ChevronRight className="w-3 h-3 opacity-70 rotate-90" />
                </button>
                <button className="text-xs font-medium text-foreground-secondary bg-background-secondary px-3 py-1.5 rounded-lg border border-border flex items-center gap-2">
                  2026 <ChevronRight className="w-3 h-3 opacity-70 rotate-90" />
                </button>
              </div>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={MONTHLY_SPEND} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="buyerGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#9CCB45" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#9CCB45" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} />
                  <Tooltip contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, fontSize: 12 }}
                    formatter={(v: any) => [`₹${(v / 100000).toFixed(1)}L`, 'Spend']} />
                  <Area type="monotone" dataKey="amount" stroke="#3F6B3F" strokeWidth={2.5} fill="url(#buyerGrad)" strokeLinejoin="round" strokeLinecap="round" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          {/* KPIs */}
          {[
            { label: 'Active RFQs', value: '12', delta: '+3', up: true, icon: <ClipboardList className="w-5 h-5" />, iconBg: 'bg-sky-100 text-sky-600' },
            { label: 'Spend This Month', value: '₹22.4L', delta: '+15.2%', up: true, icon: <IndianRupee className="w-5 h-5" />, iconBg: 'bg-purple-100 text-purple-600' },
          ].map((k) => (
            <div key={k.label} className="an-fade bg-white rounded-2xl p-5 border border-border/70 shadow-card flex justify-between items-center">
              <div>
                <h4 className="text-foreground-secondary text-sm font-medium mb-1 flex items-center gap-1">
                  {k.label} <CircleHelp className="w-3.5 h-3.5 opacity-70" />
                </h4>
                <p className="text-2xl font-bold text-foreground mb-1">{k.value}</p>
                <p className={`text-xs font-medium ${k.up ? 'text-emerald-600' : 'text-rose-600'} inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50`}>
                  <TrendingUp className="w-3.5 h-3.5" /> {k.delta} <span className="text-foreground-muted font-normal">from last month</span>
                </p>
              </div>
              <div className={`w-12 h-12 rounded-full grid place-items-center text-xl shrink-0 ${k.iconBg}`}>{k.icon}</div>
            </div>
          ))}

          {/* Animated highlight image card */}
          <div ref={imgCardRef} className="an-fade bg-white rounded-2xl overflow-hidden relative min-h-[320px] flex-1 border border-border/70 shadow-card" style={{ transformStyle: 'preserve-3d' }}>
            <img src="https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=900&q=80" alt="Nashik Tomato Belt" className="absolute inset-0 w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
            <div className="absolute inset-x-3 bottom-3 bg-white/95 backdrop-blur rounded-xl p-4 shadow-lg">
              <div className="flex justify-between items-center mb-3">
                <button className="font-bold text-foreground flex items-center gap-2 hover:underline">
                  Nashik Tomato Belt <ChevronRight className="w-4 h-4 opacity-70" />
                </button>
                <button className="text-xs font-medium text-brand-deep bg-background-secondary px-2.5 py-1 rounded-md hover:bg-brand-deep hover:text-white transition-colors">
                  More Details <ChevronRight className="w-3 h-3 inline ml-0.5" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Avg Price', value: '₹2,750/q' },
                  { label: 'Supply', value: 'High' },
                  { label: 'Distance', value: '185 km' },
                ].map((s) => (
                  <div key={s.label} className="bg-background-secondary p-2 rounded-lg border border-border/40">
                    <p className="text-[10px] text-foreground-secondary mb-0.5">{s.label}</p>
                    <p className="text-sm font-semibold text-foreground">{s.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions + Market Snapshot + AI Insight */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Quick Actions */}
        <div className="an-fade bg-white rounded-2xl p-5 border border-border/70 shadow-card">
          <h3 className="font-bold text-foreground mb-3">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Create Requirement', icon: <Plus className="w-4 h-4" />, action: () => alert('Opening requirement form...') },
              { label: 'Browse Produce', icon: <ShoppingCart className="w-4 h-4" />, action: () => alert('Navigating to marketplace...') },
              { label: 'Track Orders', icon: <Truck className="w-4 h-4" />, action: () => alert('Navigating to orders...') },
              { label: 'Make Payment', icon: <IndianRupee className="w-4 h-4" />, action: () => alert('Navigating to payments...') },
            ].map((a) => (
              <button key={a.label} onClick={a.action}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-border/60 hover:border-[#3F6B3F] hover:bg-[#EEF3E8] transition-colors">
                <div className="w-9 h-9 rounded-lg bg-[#EEF3E8] flex items-center justify-center text-[#3F6B3F]">{a.icon}</div>
                <span className="text-sm font-medium text-[#18221C]">{a.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Market Snapshot */}
        <div className="an-fade bg-white rounded-2xl p-5 border border-border/70 shadow-card">
          <h3 className="font-bold text-foreground mb-3">Market Snapshot</h3>
          <div className="space-y-2.5">
            {MARKET_SNAPSHOT.map((m) => (
              <div key={m.crop} className="flex items-center justify-between p-2.5 rounded-lg bg-[#F5F6EF]">
                <span className="text-sm font-medium text-[#18221C]">{m.crop}</span>
                <div className="text-right">
                  <span className="text-sm font-mono font-medium text-[#18221C]">₹{m.price.toLocaleString()}/{m.unit}</span>
                  <span className={`ml-2 text-xs font-medium ${m.change >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                    {m.change >= 0 ? '+' : ''}{m.change}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Insight */}
        <div className="an-fade bg-gradient-to-br from-violet-50 to-white rounded-2xl p-5 border border-violet-200 shadow-card">
          <div className="flex items-center gap-2 mb-3">
            <Brain className="w-4 h-4 text-violet-600" />
            <h3 className="font-bold text-foreground">AI Insight</h3>
          </div>
          <p className="text-sm text-[#18221C] mb-3">{aiInsight.message}</p>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700">
            {aiInsight.title}
          </span>
        </div>
      </div>

      {/* Recent Orders + Recommended FPOs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Recent Orders */}
        <div className="an-fade bg-white rounded-2xl p-5 border border-border/70 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-foreground">Recent Orders</h3>
            <button className="text-xs text-[#3F6B3F] font-medium hover:underline" onClick={() => alert('Navigating to all orders...')}>View All</button>
          </div>
          <div className="space-y-2">
            {recentOrders.map((o) => (
              <div key={o.id} className="flex items-center justify-between p-2.5 rounded-lg bg-[#F5F6EF]">
                <div>
                  <span className="text-sm font-medium text-[#18221C]">{o.id}</span>
                  <span className="text-xs text-[#687268] ml-2">{o.crop} · {o.quantity}kg · {o.fpoName}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-mono text-[#18221C]">₹{(o.totalAmount / 100000).toFixed(1)}L</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${ST[o.status.toLowerCase() as keyof typeof ST] || ST.pending}`}>
                    {ORDER_STATUS_LABELS[o.status]}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recommended FPOs */}
        <div className="an-fade bg-white rounded-2xl p-5 border border-border/70 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-foreground">Recommended FPOs</h3>
            <button className="text-xs text-[#3F6B3F] font-medium hover:underline" onClick={() => alert('Navigating to suppliers...')}>View All</button>
          </div>
          <div className="space-y-2">
            {recommendedSuppliers.map((s) => (
              <div key={s.id} className="flex items-center justify-between p-2.5 rounded-lg bg-[#F5F6EF]">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-[#EEF3E8] grid place-items-center text-[#3F6B3F] text-xs font-bold">
                    {s.name.charAt(0)}
                  </div>
                  <div>
                    <span className="text-sm font-medium text-[#18221C]">{s.name}</span>
                    <span className="text-xs text-[#687268] ml-2">{s.location}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  <span className="text-xs font-mono text-[#18221C]">{s.qualityScore}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Procurement Pipeline Table */}
        <div className="an-fade lg:col-span-2 bg-white rounded-2xl p-6 shadow-card border border-border/70 overflow-hidden">
          <div className="flex justify-between items-center mb-5 gap-3 flex-wrap">
            <h3 className="font-display font-bold text-lg text-foreground">Procurement Pipeline</h3>
            <div className="flex gap-2">
              <button onClick={() => alert('Opening new requirement form...')} className="bg-brand-deep text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-background-darkForest transition-colors inline-flex items-center gap-1.5 shadow-sm">
                Add New <Plus className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => alert('Navigating to full pipeline...')} className="text-sm font-medium text-foreground-secondary bg-background-secondary px-3 py-1.5 rounded-lg border border-border hover:border-brand-primary transition-colors inline-flex items-center gap-1.5">
                View All <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-background-secondary text-foreground-secondary text-xs uppercase tracking-wider border-b border-border/60">
                  {['Order', 'Supplier', 'ETA', 'Status'].map((col) => (
                    <th key={col} className="p-4 font-medium whitespace-nowrap first:rounded-tl-lg last:rounded-tr-lg">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground-secondary">
                {ORDERS.slice(0, 5).map((row) => (
                  <tr key={row.id} className="hover:bg-background-secondary/50 transition-colors">
                    <td className="p-4 font-medium text-foreground whitespace-nowrap">{row.id} · {row.crop} {row.quantity / 1000}T</td>
                    <td className="p-4 whitespace-nowrap">{row.fpoName}</td>
                    <td className="p-4 whitespace-nowrap">{row.deliveryDate}</td>
                    <td className="p-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${ST[row.status.toLowerCase() as keyof typeof ST] || ST.pending}`}>
                        {ORDER_STATUS_LABELS[row.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Procurement Basket Summary */}
        <div className="an-fade bg-white rounded-2xl p-6 shadow-card border border-border/70">
          <h3 className="font-display font-bold text-lg text-foreground mb-5">Procurement Basket</h3>
          <ul className="space-y-3">
            {[
              { icon: <Apple className="w-5 h-5" />, label: 'Tomatoes', value: '8.2 T', iconBg: 'bg-red-100 text-red-500' },
              { icon: <Carrot className="w-5 h-5" />, label: 'Onions', value: '6.5 T', iconBg: 'bg-orange-100 text-orange-500' },
              { icon: <Bean className="w-5 h-5" />, label: 'Potatoes', value: '4.8 T', iconBg: 'bg-lime-100 text-lime-700' },
            ].map((item) => (
              <li key={item.label} className="flex items-center justify-between p-3 rounded-xl border border-transparent hover:bg-background-secondary transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-full grid place-items-center shrink-0 ${item.iconBg}`}>
                    {item.icon}
                  </div>
                  <span className="font-semibold text-foreground text-sm truncate">{item.label}</span>
                </div>
                <span className="text-sm font-medium text-foreground-secondary shrink-0 ml-2">{item.value}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Activity Feed */}
      <div className="an-fade bg-white rounded-2xl p-5 border border-border/70 shadow-card mb-6">
        <h3 className="font-bold text-foreground mb-3 flex items-center gap-2"><Activity className="w-4 h-4 text-[#3F6B3F]" /> Recent Activity</h3>
        <div className="space-y-2">
          {[
            { action: 'Offer Received', detail: 'Kulkarni Farms bid ₹2,750/q for Tomato RFQ (5T)', time: '2 hours ago', type: 'offer' },
            { action: 'Order Dispatched', detail: 'ORD-BR-201 (Tomato 5T) dispatched from Nashik', time: '5 hours ago', type: 'order' },
            { action: 'Quality Verified', detail: 'Batch BATCH-NK-2026-0891 — Grade A, Score 92/100', time: '1 day ago', type: 'quality' },
            { action: 'Payment Released', detail: '₹30.24L to Nashik Agro Mart for ORD-BR-195', time: '1 day ago', type: 'payment' },
            { action: 'New Supplier', detail: 'Solapur Organic FPO joined the platform', time: '2 days ago', type: 'system' },
          ].map((a, i) => (
            <div key={i} className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-[#F5F6EF]">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                a.type === 'offer' ? 'bg-violet-100 text-violet-600' :
                a.type === 'order' ? 'bg-blue-100 text-blue-600' :
                a.type === 'quality' ? 'bg-emerald-100 text-emerald-600' :
                a.type === 'payment' ? 'bg-amber-100 text-amber-600' :
                'bg-gray-100 text-gray-600'
              }`}>
                {a.type === 'offer' ? <ClipboardList className="w-3.5 h-3.5" /> :
                 a.type === 'order' ? <Package className="w-3.5 h-3.5" /> :
                 a.type === 'quality' ? <CheckCircle className="w-3.5 h-3.5" /> :
                 a.type === 'payment' ? <IndianRupee className="w-3.5 h-3.5" /> :
                 <Bell className="w-3.5 h-3.5" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-[#18221C]"><strong>{a.action}</strong> — {a.detail}</p>
              </div>
              <span className="text-[10px] text-[#8A938A] whitespace-nowrap">{a.time}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default BuyerDashboard;
