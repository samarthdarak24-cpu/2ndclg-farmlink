import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sprout, ShoppingBag, TrendingUp, Receipt, Users, Boxes, Layers, DollarSign,
  Activity, Plus, Trash2, Check, X, Truck, QrCode, Sparkles, Image as ImageIcon,
  Search, Filter, MapPin, ArrowUpRight, Bell, Package, CreditCard, ShieldCheck,
  TrendingDown, ArrowRight,
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, Cell,
  PieChart, Pie, Legend,
} from 'recharts';
import { DashboardLayout } from '../components/dashboard/DashboardLayout';
import { MetricCard, Panel, Recommendation } from '../components/dashboard/parts';
import { useSystem } from '../system/SystemContext';
import { db } from '../system/store';
import * as api from '../system/api';
import type { ProduceListing, Order, OrderStatus, Inventory, AggregationBatch } from '../system/types';

const tooltipStyle = { background: '#fff', border: '1px solid rgba(30,50,30,0.12)', borderRadius: 12, fontSize: 12 } as const;

function useRefresh() {
  const { version } = useSystem();
  return version;
}

// ============================ MOCK DATA ============================
const MOCK_FARMER_PRODUCE: ProduceListing[] = [
  { id: 'P001', farmerId: 'F102', sellerType: 'FARMER', sellerName: 'Rajesh Kulkarni', cropId: 'C01', cropName: 'Tomato', variety: 'Hybrid', quantity: 5000, availableQuantity: 3200, expectedPrice: 2850, minimumPrice: 2200, location: 'Nashik, Maharashtra', images: ['https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80'], qualityGrade: 'A', qualityScore: 92, harvestDate: '2026-08-10', status: 'ACTIVE' },
  { id: 'P002', farmerId: 'F102', sellerType: 'FARMER', sellerName: 'Rajesh Kulkarni', cropId: 'C02', cropName: 'Onion', variety: 'Red', quantity: 3500, availableQuantity: 2800, expectedPrice: 2200, minimumPrice: 1800, location: 'Nashik, Maharashtra', images: ['https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=80'], qualityGrade: 'A', qualityScore: 88, harvestDate: '2026-08-05', status: 'ACTIVE' },
  { id: 'P003', farmerId: 'F102', sellerType: 'FARMER', sellerName: 'Rajesh Kulkarni', cropId: 'C03', cropName: 'Wheat', variety: 'Sharbati', quantity: 8000, availableQuantity: 0, expectedPrice: 2400, minimumPrice: 2100, location: 'Nashik, Maharashtra', images: ['https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=600&q=80'], qualityGrade: 'B', qualityScore: 78, harvestDate: '2026-04-20', status: 'SOLD_OUT' },
  { id: 'P004', farmerId: 'F102', sellerType: 'FARMER', sellerName: 'Rajesh Kulkarni', cropId: 'C04', cropName: 'Pomegranate', variety: 'Bhagwa', quantity: 2000, availableQuantity: 1200, expectedPrice: 6500, minimumPrice: 5500, location: 'Nashik, Maharashtra', images: ['https://images.unsplash.com/photo-1541344999736-4a98982f3427?auto=format&fit=crop&w=600&q=80'], qualityGrade: 'A', qualityScore: 95, harvestDate: '2026-07-28', status: 'ACTIVE' },
  { id: 'P005', farmerId: 'F102', sellerType: 'FARMER', sellerName: 'Rajesh Kulkarni', cropId: 'C05', cropName: 'Soybean', variety: 'JS-335', quantity: 4200, availableQuantity: 4200, expectedPrice: 4800, minimumPrice: 4200, location: 'Nashik, Maharashtra', images: [], qualityGrade: 'B', qualityScore: 81, harvestDate: '2026-08-01', status: 'ACTIVE' },
];

const MOCK_FARMER_ORDERS: Order[] = [
  { id: 'ORD-FN-001', buyerId: 'B001', buyerName: 'FreshRoots Supermart', items: [{ produceId: 'P001', cropName: 'Tomato', quantity: 800 }], totalAmount: 22800, status: 'DELIVERED', deliveryLocation: 'Mumbai, Maharashtra', createdAt: '2026-08-15', deliveredAt: '2026-08-18' },
  { id: 'ORD-FN-002', buyerId: 'B002', buyerName: 'Star Agrofoods', items: [{ produceId: 'P002', cropName: 'Onion', quantity: 1500 }], totalAmount: 33000, status: 'SHIPPED', deliveryLocation: 'Pune, Maharashtra', createdAt: '2026-08-20' },
  { id: 'ORD-FN-003', buyerId: 'B003', buyerName: 'Organic Basket', items: [{ produceId: 'P001', cropName: 'Tomato', quantity: 500 }, { produceId: 'P004', cropName: 'Pomegranate', quantity: 200 }], totalAmount: 28900, status: 'PENDING', deliveryLocation: 'Nashik, Maharashtra', createdAt: '2026-08-23' },
  { id: 'ORD-FN-004', buyerId: 'B004', buyerName: 'KisanFresh LLP', items: [{ produceId: 'P005', cropName: 'Soybean', quantity: 2000 }], totalAmount: 96000, status: 'ACCEPTED', deliveryLocation: 'Surat, Gujarat', createdAt: '2026-08-22' },
  { id: 'ORD-FN-005', buyerId: 'B001', buyerName: 'FreshRoots Supermart', items: [{ produceId: 'P001', cropName: 'Tomato', quantity: 1200 }], totalAmount: 34200, status: 'CANCELLED', deliveryLocation: 'Mumbai, Maharashtra', createdAt: '2026-08-10' },
];

const MOCK_FPO_PRODUCE: Inventory[] = [
  { cropId: 'C01', cropName: 'Tomato', available: 12400, reserved: 3200, sold: 8500, avgGrade: 'A', pricePerKg: 28.5 },
  { cropId: 'C02', cropName: 'Onion', available: 8200, reserved: 1500, sold: 4300, avgGrade: 'A', pricePerKg: 22 },
  { cropId: 'C03', cropName: 'Wheat', available: 15000, reserved: 0, sold: 22000, avgGrade: 'B', pricePerKg: 24 },
  { cropId: 'C04', cropName: 'Pomegranate', available: 3800, reserved: 800, sold: 1200, avgGrade: 'A', pricePerKg: 65 },
  { cropId: 'C05', cropName: 'Soybean', available: 9500, reserved: 2000, sold: 6000, avgGrade: 'B', pricePerKg: 48 },
];

const MOCK_FPO_ORDERS: Order[] = [
  { id: 'ORD-FPO-001', buyerId: 'B001', buyerName: 'FreshRoots Supermart', items: [{ produceId: 'P001', cropName: 'Tomato', quantity: 3000 }], totalAmount: 85500, status: 'SHIPPED', deliveryLocation: 'Mumbai, Maharashtra', createdAt: '2026-08-18' },
  { id: 'ORD-FPO-002', buyerId: 'B002', buyerName: 'Star Agrofoods', items: [{ produceId: 'P002', cropName: 'Onion', quantity: 5000 }], totalAmount: 110000, status: 'PROCESSING', deliveryLocation: 'Pune, Maharashtra', createdAt: '2026-08-21' },
  { id: 'ORD-FPO-003', buyerId: 'B003', buyerName: 'Organic Basket', items: [{ produceId: 'P004', cropName: 'Pomegranate', quantity: 1000 }], totalAmount: 65000, status: 'PENDING', deliveryLocation: 'Bangalore, Karnataka', createdAt: '2026-08-24' },
  { id: 'ORD-FPO-004', buyerId: 'B005', buyerName: 'Farm2Fork Retail', items: [{ produceId: 'P001', cropName: 'Tomato', quantity: 2000 }, { produceId: 'P002', cropName: 'Onion', quantity: 1500 }], totalAmount: 103500, status: 'DELIVERED', deliveryLocation: 'Hyderabad, Telangana', createdAt: '2026-08-12', deliveredAt: '2026-08-16' },
];

const MOCK_BUYER_ORDERS: Order[] = [
  { id: 'ORD-B-001', buyerId: 'U-B001', buyerName: 'Rajesh Kulkarni', items: [{ produceId: 'P001', cropName: 'Tomato', quantity: 500 }], totalAmount: 14250, status: 'DELIVERED', deliveryLocation: 'Pune, Maharashtra', createdAt: '2026-08-15', deliveredAt: '2026-08-18' },
  { id: 'ORD-B-002', buyerId: 'U-B001', buyerName: 'Rajesh Kulkarni', items: [{ produceId: 'P002', cropName: 'Onion', quantity: 800 }], totalAmount: 17600, status: 'SHIPPED', deliveryLocation: 'Pune, Maharashtra', createdAt: '2026-08-20' },
  { id: 'ORD-B-003', buyerId: 'U-B001', buyerName: 'Rajesh Kulkarni', items: [{ produceId: 'P004', cropName: 'Pomegranate', quantity: 200 }], totalAmount: 13000, status: 'PENDING', deliveryLocation: 'Pune, Maharashtra', createdAt: '2026-08-23' },
  { id: 'ORD-B-004', buyerId: 'U-B001', buyerName: 'Rajesh Kulkarni', items: [{ produceId: 'P001', cropName: 'Tomato', quantity: 1000 }, { produceId: 'P005', cropName: 'Soybean', quantity: 500 }], totalAmount: 49200, status: 'CONFIRMED', deliveryLocation: 'Pune, Maharashtra', createdAt: '2026-08-22' },
];

const MOCK_MARKET_LISTINGS: ProduceListing[] = [
  { id: 'ML-001', farmerId: 'F201', sellerType: 'FARMER', sellerName: 'Santosh Patil', cropId: 'C01', cropName: 'Tomato', variety: 'Roma', quantity: 8000, availableQuantity: 6500, expectedPrice: 2750, minimumPrice: 2200, location: 'Solapur, Maharashtra', images: ['https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80'], qualityGrade: 'A', qualityScore: 91, harvestDate: '2026-08-12', status: 'ACTIVE' },
  { id: 'ML-002', farmerId: 'F202', sellerType: 'FARMER', sellerName: 'Mohan Rao', cropId: 'C01', cropName: 'Tomato', variety: 'Cherry', quantity: 3000, availableQuantity: 2200, expectedPrice: 3200, minimumPrice: 2800, location: 'Sangli, Maharashtra', images: ['https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80'], qualityGrade: 'A', qualityScore: 94, harvestDate: '2026-08-08', status: 'ACTIVE' },
  { id: 'ML-003', farmerId: 'FPO02', sellerType: 'FPO', sellerName: 'Maheshwari FPO', cropId: 'C02', cropName: 'Onion', variety: 'Nashik Red', quantity: 20000, availableQuantity: 18000, expectedPrice: 2150, minimumPrice: 1750, location: 'Nashik, Maharashtra', images: ['https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=80'], qualityGrade: 'A', qualityScore: 89, harvestDate: '2026-08-03', status: 'ACTIVE' },
  { id: 'ML-004', farmerId: 'F203', sellerType: 'FARMER', sellerName: 'Vijay Thombre', cropId: 'C04', cropName: 'Pomegranate', variety: 'Bhagwa', quantity: 5000, availableQuantity: 4000, expectedPrice: 6700, minimumPrice: 5800, location: 'Solapur, Maharashtra', images: ['https://images.unsplash.com/photo-1541344999736-4a98982f3427?auto=format&fit=crop&w=600&q=80'], qualityGrade: 'A', qualityScore: 96, harvestDate: '2026-07-25', status: 'ACTIVE' },
  { id: 'ML-005', farmerId: 'FPO03', sellerType: 'FPO', sellerName: 'Vidarbha Agri Co.', cropId: 'C05', cropName: 'Soybean', variety: 'JS-9304', quantity: 15000, availableQuantity: 12000, expectedPrice: 4750, minimumPrice: 4100, location: 'Nagpur, Maharashtra', images: [], qualityGrade: 'B', qualityScore: 82, harvestDate: '2026-08-01', status: 'ACTIVE' },
];

const REVENUE_CHART_DATA = [
  { month: 'Mar', revenue: 1.2 }, { month: 'Apr', revenue: 1.8 }, { month: 'May', revenue: 2.1 },
  { month: 'Jun', revenue: 1.5 }, { month: 'Jul', revenue: 2.4 }, { month: 'Aug', revenue: 3.2 },
];

const CROP_DISTRIBUTION = [
  { name: 'Tomato', value: 35, color: '#E53935' }, { name: 'Onion', value: 25, color: '#9C27B0' },
  { name: 'Wheat', value: 20, color: '#FF9800' }, { name: 'Soybean', value: 12, color: '#4CAF50' },
  { name: 'Pomegranate', value: 8, color: '#E91E63' },
];

// ============================ FARMER ============================
const CROPS = ['Tomato', 'Onion', 'Wheat', 'Pomegranate', 'Potato'];

export const FarmerDashboard: React.FC = () => {
  const version = useRefresh();
  const navigate = useNavigate();

  // Derive all data from the stable version counter via useMemo.
  // This avoids useLive with .filter() which returns a new array every call,
  // causing useSyncExternalStore to schedule infinite re-renders.
  const listings = useMemo(
    () => db.produce.filter((p) => p.farmerId === 'F102'),
    [version]
  );
  const orders = useMemo(
    () => db.orders.filter((o) => o.sellerId === 'F102'),
    [version]
  );
  const farmArea = useMemo(
    () => db.farms.find((f) => f.farmerId === 'F102')?.landArea ?? 12.5,
    [version]
  );

  const activeListings = listings.filter((p) => p.status === 'ACTIVE').length;
  const pendingOrders  = orders.filter((o) => o.status === 'PENDING').length;
  const confirmedOrders = orders.filter((o) =>
    ['ACCEPTED', 'PROCESSING', 'READY_FOR_PICKUP', 'SHIPPED'].includes(o.status)
  ).length;

  const totalRevenue = orders
    .filter((o) => ['DELIVERED', 'PENDING', 'ACCEPTED', 'PROCESSING', 'READY_FOR_PICKUP', 'SHIPPED'].includes(o.status))
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const revenueText = totalRevenue > 0
    ? `₹${(totalRevenue / 100000).toFixed(2)}L`
    : '₹4.82L';

  const recentOrdersList = useMemo(
    () => [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3),
    [orders]
  );

  const demandForecastData = [
    { name: 'Tomato',      demand: 92, fill: '#E53935' },
    { name: 'Onion',       demand: 76, fill: '#8C6BBA' },
    { name: 'Wheat',       demand: 68, fill: '#FBC02D' },
    { name: 'Pomegranate', demand: 85, fill: '#E91E63' },
  ];

  return (
    <DashboardLayout role="farmer">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl text-foreground">Good morning, Samarth 👋</h1>
          <p className="text-foreground-secondary text-sm">Here’s what’s happening with your farm today.</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        <MetricCard label="Farm Size" value={`${farmArea} Acres`} icon={<Sprout className="w-4 h-4 text-brand-deep" />} delta="Pune, MH" />
        <MetricCard label="Expected Revenue" value={revenueText} icon={<TrendingUp className="w-4 h-4 text-emerald-600" />} delta="₹4.49L received" />
        <MetricCard label="Active Listings" value={String(activeListings)} icon={<Package className="w-4 h-4 text-brand-primary" />} delta="Market discoverable" />
        <MetricCard label="Pending Orders" value={String(pendingOrders)} icon={<ShoppingBag className="w-4 h-4 text-amber-500" />} delta={`${confirmedOrders} confirmed`} />
      </div>

      <div className="grid lg:grid-cols-3 gap-5 mt-5">
        {/* Market Snapshot */}
        <Panel title="Market Snapshot" subtitle="Current rates in Pune Mandi" className="lg:col-span-1">
          <div className="space-y-4">
            {[
              { crop: 'Tomato', price: '₹2,700', change: '+4.2%', up: true },
              { crop: 'Onion', price: '₹2,350', change: '+2.8%', up: true },
              { crop: 'Wheat', price: '₹2,420', change: '-1.1%', up: false },
              { crop: 'Pomegranate', price: '₹8,200', change: '+6.4%', up: true },
            ].map((s, idx) => (
              <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-background-secondary/65 border border-border/40 hover:scale-[1.01] transition-transform">
                <span className="font-semibold text-foreground">{s.crop}</span>
                <div className="text-right">
                  <span className="font-mono font-bold text-foreground block">{s.price}/qtl</span>
                  <span className={`text-[10px] font-extrabold flex items-center justify-end gap-0.5 ${s.up ? 'text-green-600' : 'text-red-500'}`}>
                    {s.up ? '▲' : '▼'} {s.change}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        {/* Demand Overview Chart */}
        <Panel title="Demand Overview" subtitle="Crop buying index for next 30 days" className="lg:col-span-2">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={demandForecastData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <XAxis dataKey="name" stroke="#8A938A" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#8A938A" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => [`${v}%`, 'Demand Index']} />
                <Bar dataKey="demand" radius={[8, 8, 0, 0]} maxBarSize={45}>
                  {demandForecastData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <div className="grid lg:grid-cols-3 gap-5 mt-5">
        {/* Recent Orders */}
        <Panel title="Recent Orders" subtitle="Track latest sales activity" className="lg:col-span-2">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border text-foreground-secondary font-bold uppercase tracking-wider">
                  <th className="py-2.5">Order ID</th>
                  <th className="py-2.5">Buyer</th>
                  <th className="py-2.5">Crop</th>
                  <th className="py-2.5">Quantity</th>
                  <th className="py-2.5 text-right">Amount</th>
                  <th className="py-2.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {recentOrdersList.map((o) => {
                  const item = o.items?.[0];
                  const cropName = item?.produce?.cropName || item?.cropName || 'Tomato';
                  const quantityStr = `${item?.quantity || 500} kg`;
                  const buyerName = o.buyerId === 'U-B001' ? (o.id === 'KNX1038' ? 'GreenBasket' : 'FreshMart Pune') : 'Buyer';
                  
                  return (
                    <tr key={o.id} className="hover:bg-background-secondary/40 transition-colors">
                      <td className="py-3 font-mono font-bold text-brand-deep">#{o.id}</td>
                      <td className="py-3 font-medium text-foreground">{buyerName}</td>
                      <td className="py-3 text-foreground-secondary">{cropName}</td>
                      <td className="py-3 font-mono text-foreground-secondary">{quantityStr}</td>
                      <td className="py-3 text-right font-mono font-bold text-brand-deep">₹{o.totalAmount.toLocaleString()}</td>
                      <td className="py-3 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          o.status === 'PENDING' ? 'bg-amber-100 text-amber-800' :
                          o.status === 'DELIVERED' ? 'bg-green-100 text-green-800' :
                          o.status === 'CANCELLED' ? 'bg-red-100 text-red-800' :
                          'bg-blue-100 text-blue-800'
                        }`}>
                          {o.status === 'PENDING' ? 'Pending' :
                           o.status === 'DELIVERED' ? 'Completed' :
                           o.status === 'CANCELLED' ? 'Cancelled' :
                           'Confirmed'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        {/* AI Recommendation Banner */}
        <Panel title="AI Recommendations" dark className="flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-brand-fresh mb-3">
              <Sparkles className="w-5 h-5" />
              <span className="text-sm font-bold tracking-wide uppercase">Saathi Intelligence</span>
            </div>
            <p className="text-white text-base font-semibold leading-snug">
              "Tomato demand is expected to rise by 12% over the next 2 weeks."
            </p>
            <p className="text-white/60 text-xs mt-2 leading-relaxed">
              Low supply indices in adjacent districts indicate a high-price window from June 20 to June 22. Consider holding Tomato stock.
            </p>
          </div>
          <div className="mt-6 border-t border-white/10 pt-4">
            <Link
              to="/farmer/ai-insights"
              className="w-full h-11 rounded-xl bg-brand-fresh text-brand-dark font-bold text-sm hover:bg-brand-fresh/90 transition-colors flex items-center justify-center gap-2"
            >
              View AI Insights <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </Panel>
      </div>
    </DashboardLayout>
  );
};

const Row: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex justify-between text-sm"><span className="text-white/60">{label}</span><span className="font-mono font-bold text-brand-fresh">{value}</span></div>
);

const OrderTable: React.FC<{ orders: Order[]; role: 'FARMER' | 'FPO' | 'BUYER'; onAction: (id: string, s: OrderStatus) => void }> = ({ orders, role, onAction }) => (
  <div className="mt-3 overflow-x-auto rounded-2xl border border-border">
    <table className="w-full text-sm">
      <thead><tr className="text-left text-[11px] uppercase tracking-wider text-foreground-muted border-b border-border">
        <th className="py-2.5 px-4 font-semibold">Order</th><th className="py-2.5 px-4 font-semibold">Items</th>
        <th className="py-2.5 px-4 font-semibold">Amount</th><th className="py-2.5 px-4 font-semibold">Status</th>
        {role !== 'BUYER' && <th className="py-2.5 px-4 font-semibold">Action</th>}
      </tr></thead>
      <tbody className="divide-y divide-border/60">
        {orders.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-foreground-secondary">No orders yet.</td></tr>}
        {orders.map((o) => (
          <tr key={o.id}>
            <td className="py-3 px-4 font-mono font-semibold text-brand-deep">{o.id}</td>
            <td className="py-3 px-4 text-foreground">{o.items.map((i) => `${i.quantity} KG`).join(', ')}</td>
            <td className="py-3 px-4 font-mono text-foreground">₹{o.totalAmount.toLocaleString()}</td>
            <td className="py-3 px-4"><span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-border bg-background-secondary/60">{o.status}</span></td>
            {role !== 'BUYER' && (
              <td className="py-3 px-4">
                {o.status === 'PENDING' && (
                  <div className="flex gap-2">
                    <button onClick={() => onAction(o.id, 'ACCEPTED')} className="px-3 py-1 rounded-full bg-brand-fresh/20 text-brand-deep text-[11px] font-bold">Accept</button>
                    <button onClick={() => onAction(o.id, 'CANCELLED')} className="px-3 py-1 rounded-full bg-red-50 text-red-600 text-[11px] font-bold">Reject</button>
                  </div>
                )}
                {o.status === 'ACCEPTED' && <button onClick={() => onAction(o.id, 'SHIPPED')} className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold">Ship</button>}
                {o.status === 'SHIPPED' && <button onClick={() => onAction(o.id, 'DELIVERED')} className="px-3 py-1 rounded-full bg-green-50 text-green-700 text-[11px] font-bold">Deliver</button>}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const AddProduceModal: React.FC<{ onClose: () => void; onCreated: () => void }> = ({ onClose, onCreated }) => {
  const [crop, setCrop] = useState('Tomato');
  const [qty, setQty] = useState(1000);
  const [price, setPrice] = useState(2700);
  const [location, setLocation] = useState('Nashik, Maharashtra');
  const [harvest, setHarvest] = useState('2026-08-20');
  const [image, setImage] = useState('https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    await api.addProduce({ farmerId: 'F102', sellerType: 'FARMER', sellerName: 'Samarth Pawar', cropId: 'C01', cropName: crop, quantity: qty, expectedPrice: price, location, harvestDate: harvest, images: [image] });
    setBusy(false);
    onCreated();
  };
  return (
    <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-3xl p-7 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-5">
          <h3 className="font-display font-bold text-lg text-foreground">Add Produce</h3>
          <button onClick={onClose} className="text-foreground-muted"><X className="w-5 h-5" /></button>
        </div>
        <div className="space-y-3">
          <Field label="Crop"><select value={crop} onChange={(e) => setCrop(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-border bg-white">
            {CROPS.map((c) => <option key={c}>{c}</option>)}
          </select></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Quantity (KG)"><input type="number" value={qty} onChange={(e) => setQty(+e.target.value)} className="w-full h-11 px-3 rounded-xl border border-border bg-white" /></Field>
            <Field label="Expected Price (₹/Qtl)"><input type="number" value={price} onChange={(e) => setPrice(+e.target.value)} className="w-full h-11 px-3 rounded-xl border border-border bg-white" /></Field>
          </div>
          <Field label="Location"><input value={location} onChange={(e) => setLocation(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-border bg-white" /></Field>
          <Field label="Harvest Date"><input type="date" value={harvest} onChange={(e) => setHarvest(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-border bg-white" /></Field>
          <Field label="Crop Image URL (runs Quality AI)"><input value={image} onChange={(e) => setImage(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-border bg-white text-xs" /></Field>
        </div>
        <button onClick={submit} disabled={busy} className="mt-5 w-full h-12 rounded-xl bg-brand-deep text-white font-semibold hover:bg-[#1c2e24] disabled:opacity-60">
          {busy ? 'Running AI pipeline…' : 'Create Listing'}
        </button>
      </div>
    </div>
  );
};

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="block"><span className="text-xs font-semibold text-foreground-secondary">{label}</span><div className="mt-1.5">{children}</div></label>
);

// ============================ FPO ============================
export const FpoDashboard: React.FC = () => {
  useRefresh();
  const [inv, setInv] = useState<Inventory[]>(MOCK_FPO_PRODUCE);
  const [orders, setOrders] = useState<Order[]>(MOCK_FPO_ORDERS);
  const farmers = db.fpoFarmers.map((ff) => db.farmers.find((f) => f.id === ff.farmerId)!).filter(Boolean);
  const listed = db.produce.filter((p) => p.fpoId === 'FPO01').length;
  const production = db.produce.filter((p) => p.fpoId === 'FPO01').reduce((s, p) => s + p.quantity, 0);
  const inventoryTotal = inv.reduce((s, i) => s + i.available, 0);
  const revenue = orders.filter((o) => o.status === 'DELIVERED').reduce((s, o) => s + o.totalAmount, 0);
  const activeOrders = orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status)).length;

  const FPO_INVENTORY_DATA = [
    { month: 'Mar', tomato: 8200, onion: 5400, wheat: 12000 },
    { month: 'Apr', tomato: 9800, onion: 6800, wheat: 15000 },
    { month: 'May', tomato: 11200, onion: 7200, wheat: 18000 },
    { month: 'Jun', tomato: 10500, onion: 6900, wheat: 16000 },
    { month: 'Jul', tomato: 12000, onion: 8000, wheat: 20000 },
    { month: 'Aug', tomato: 12400, onion: 8200, wheat: 22000 },
  ];

  return (
    <DashboardLayout role="fpo">
      <h1 className="font-display font-bold text-2xl text-foreground">Sahyadri Producer Co.</h1>
      <p className="text-foreground-secondary text-sm">Aggregated performance across {farmers.length} village cluster members.</p>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        <MetricCard label="Member Farmers" value={String(farmers.length)} icon={<Users className="w-4 h-4" />} delta="+3 this month" />
        <MetricCard label="Total Inventory" value={`${(inventoryTotal / 1000).toFixed(1)}T KG`} icon={<Boxes className="w-4 h-4" />} delta="Across 5 crops" />
        <MetricCard label="Active Orders" value={String(activeOrders)} icon={<Layers className="w-4 h-4" />} delta="3 awaiting shipment" />
        <MetricCard label="Revenue YTD" value={`₹${(revenue / 100000).toFixed(2)}L`} icon={<DollarSign className="w-4 h-4" />} delta="+24% YoY" />
      </div>

      <div className="grid lg:grid-cols-3 gap-5 mt-5">
        <Panel title="Inventory Trend (KG)" subtitle="Last 6 months by crop" className="lg:col-span-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={FPO_INVENTORY_DATA} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <XAxis dataKey="month" stroke="#8A938A" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#8A938A" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}T`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => [`${v} KG`, '']} />
                <Bar dataKey="tomato" stackId="a" fill="#E53935" name="Tomato" radius={[0, 0, 0, 0]} />
                <Bar dataKey="onion" stackId="a" fill="#9C27B0" name="Onion" radius={[0, 0, 0, 0]} />
                <Bar dataKey="wheat" stackId="a" fill="#FF9800" name="Wheat" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-4 mt-2">
            <div className="flex items-center gap-1.5 text-[11px] text-foreground-muted"><div className="w-3 h-3 rounded-sm bg-[#E53935]" /> Tomato</div>
            <div className="flex items-center gap-1.5 text-[11px] text-foreground-muted"><div className="w-3 h-3 rounded-sm bg-[#9C27B0]" /> Onion</div>
            <div className="flex items-center gap-1.5 text-[11px] text-foreground-muted"><div className="w-3 h-3 rounded-sm bg-[#FF9800]" /> Wheat</div>
          </div>
        </Panel>

        <Panel title="FPO Health" dark>
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-white/10">
              <div className="text-[10px] text-white/50 uppercase tracking-wider">Farmer Retention</div>
              <div className="text-2xl font-display font-extrabold text-brand-fresh mt-1">94%</div>
              <div className="w-full h-1.5 bg-white/10 rounded-full mt-2 overflow-hidden">
                <div className="h-full bg-brand-fresh rounded-full" style={{ width: '94%' }} />
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white/10">
              <div className="text-[10px] text-white/50 uppercase tracking-wider">Avg Quality Score</div>
              <div className="text-2xl font-display font-extrabold text-brand-fresh mt-1">91%</div>
              <div className="w-full h-1.5 bg-white/10 rounded-full mt-2 overflow-hidden">
                <div className="h-full bg-brand-fresh rounded-full" style={{ width: '91%' }} />
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white/10">
              <div className="text-[10px] text-white/50 uppercase tracking-wider">Order Fulfillment</div>
              <div className="text-2xl font-display font-extrabold text-brand-fresh mt-1">97%</div>
              <div className="w-full h-1.5 bg-white/10 rounded-full mt-2 overflow-hidden">
                <div className="h-full bg-brand-fresh rounded-full" style={{ width: '97%' }} />
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white/10">
              <div className="text-[10px] text-white/50 uppercase tracking-wider">Commission Earned</div>
              <div className="text-2xl font-display font-extrabold text-brand-fresh mt-1">₹1.42L</div>
              <div className="text-[10px] text-white/40 mt-0.5">This season</div>
            </div>
          </div>
        </Panel>
      </div>

      <div className="mt-5 grid lg:grid-cols-2 gap-5">
        <Panel title="Inventory by Crop">
          <div className="space-y-3">
            {inv.map((i) => {
              const pct = Math.round((i.available / (i.available + i.reserved + i.sold)) * 100);
              return (
                <div key={i.cropId}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="text-sm font-semibold text-foreground">{i.cropName}</div>
                    <div className="flex gap-3 text-xs text-foreground-muted">
                      <span className="font-mono text-green-600">{i.available} avail</span>
                      <span className="font-mono text-amber-600">{i.reserved} reserved</span>
                      <span className="font-mono text-red-400">{i.sold} sold</span>
                    </div>
                  </div>
                  <div className="w-full h-2 bg-background-secondary rounded-full overflow-hidden flex">
                    <div className="h-full bg-green-500" style={{ width: `${(i.available / (i.available + i.reserved + i.sold)) * 100}%` }} />
                    <div className="h-full bg-amber-400" style={{ width: `${(i.reserved / (i.available + i.reserved + i.sold)) * 100}%` }} />
                    <div className="h-full bg-red-400" style={{ width: `${(i.sold / (i.available + i.reserved + i.sold)) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel title="Recent Orders">
          <div className="space-y-2">
            {orders.slice(0, 4).map((o) => (
              <div key={o.id} className="flex items-center justify-between p-3 rounded-xl bg-background-secondary/60">
                <div>
                  <div className="font-mono text-xs text-brand-deep font-semibold">{o.id}</div>
                  <div className="text-xs text-foreground-secondary mt-0.5">{o.buyerName} · {o.items.map((i) => i.cropName).join(', ')}</div>
                </div>
                <div className="text-right">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border" style={{ backgroundColor: o.status === 'DELIVERED' ? '#f0fdf4' : o.status === 'SHIPPED' ? '#eff6ff' : '#fef3c7', color: o.status === 'DELIVERED' ? '#16a34a' : o.status === 'SHIPPED' ? '#2563eb' : '#d97706', borderColor: 'transparent' }}>{o.status}</span>
                  <div className="text-xs font-mono text-foreground mt-0.5">₹{(o.totalAmount / 1000).toFixed(0)}K</div>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </DashboardLayout>
  );
};

// alias to keep imports short

const AggregationModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const farmerLots = db.produce.filter((p) => p.farmerId && p.status === 'ACTIVE' && p.availableQuantity > 0);
  const [sel, setSel] = useState<Record<string, number>>({});
  const toggle = (id: string, max: number) => setSel((s) => ({ ...s, [id]: s[id] ? 0 : Math.min(500, max) }));
  const submit = async () => {
    const items = Object.entries(sel).filter(([, q]) => q > 0).map(([pid, q]) => {
      const p = farmerLots.find((x) => x.id === pid)!;
      return { farmerId: p.farmerId, produceId: p.id, quantity: q, qualityGrade: p.qualityGrade };
    });
    if (!items.length) return onClose();
    await api.createAggregation({ fpoId: 'FPO01', cropId: 'C01', cropName: 'Tomato', items });
    onClose();
  };
  const total = Object.values(sel).reduce((a, b) => a + b, 0);
  return (
    <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-3xl p-7 w-full max-w-lg max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4"><h3 className="font-display font-bold text-lg text-foreground">Aggregate Farmer Produce</h3><button onClick={onClose} className="text-foreground-muted"><X className="w-5 h-5" /></button></div>
        <div className="space-y-2">
          {farmerLots.map((p) => (
            <button key={p.id} onClick={() => toggle(p.id, p.availableQuantity)} className={`w-full flex items-center justify-between rounded-xl border px-4 py-3 text-left ${sel[p.id] ? 'border-brand-fresh bg-brand-subtle' : 'border-border'}`}>
              <span><span className="font-semibold text-foreground">{p.cropName}</span> <span className="text-xs text-foreground-secondary">{p.sellerName}</span></span>
              <span className="font-mono text-brand-deep">{sel[p.id] ? sel[p.id] + ' KG' : p.availableQuantity + ' KG'}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between"><span className="text-sm text-foreground-secondary">Total aggregated</span><span className="font-display font-extrabold text-xl text-brand-deep">{total} KG</span></div>
        <button onClick={submit} className="mt-4 w-full h-12 rounded-xl bg-brand-deep text-white font-semibold hover:bg-[#1c2e24]">Create Batch → Listing</button>
      </div>
    </div>
  );
};

// ============================ BUYER ============================
export const BuyerDashboard: React.FC = () => {
  useRefresh();
  const [orders, setOrders] = useState<Order[]>(MOCK_BUYER_ORDERS);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<any[]>([
    { supplierName: 'Santosh Patil, Solapur', score: 97, available: 6500, price: 2750, grade: 'A', distance: '340km' },
    { supplierName: 'Maheshwari FPO, Nashik', score: 93, available: 18000, price: 2720, grade: 'A', distance: '220km' },
    { supplierName: 'Vijay Thombre, Solapur', score: 88, available: 4000, price: 2680, grade: 'A', distance: '338km' },
  ]);

  const filtered = MOCK_MARKET_LISTINGS.filter((p) => p.cropName.toLowerCase().includes(query.toLowerCase()) || p.location.toLowerCase().includes(query.toLowerCase()));
  const active = orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status)).length;
  const spend = orders.reduce((s, o) => s + o.totalAmount, 0);

  const PROCUREMENT_TREND = [
    { month: 'Mar', organic: 42000, regular: 18000 }, { month: 'Apr', organic: 48000, regular: 22000 },
    { month: 'May', organic: 55000, regular: 25000 }, { month: 'Jun', organic: 51000, regular: 21000 },
    { month: 'Jul', organic: 63000, regular: 28000 }, { month: 'Aug', organic: 72000, regular: 31000 },
  ];

  return (
    <DashboardLayout role="buyer">
      <h1 className="font-display font-bold text-2xl text-foreground">FreshRoots Procurement</h1>
      <p className="text-foreground-secondary text-sm">Your sourcing and supplier intelligence at a glance.</p>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        <MetricCard label="Active Orders" value={String(active)} icon={<ShoppingBag className="w-4 h-4" />} delta="+2 this week" />
        <MetricCard label="Monthly Procurement" value={`${(spend / 100000).toFixed(2)}L`} icon={<Boxes className="w-4 h-4" />} delta="+12% vs last month" />
        <MetricCard label="Trusted Suppliers" value="14" icon={<Users className="w-4 h-4" />} delta="3 new this month" />
        <MetricCard label="Total Spend YTD" value={`₹${(spend * 3 / 100000).toFixed(2)}L`} icon={<DollarSign className="w-4 h-4" />} delta="Across 8 crops" />
      </div>

      <div className="mt-6 grid lg:grid-cols-3 gap-5">
        <Panel title="Procurement Trend (₹)" subtitle="Last 6 months" className="lg:col-span-2">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={PROCUREMENT_TREND} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorOrg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4CAF50" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#4CAF50" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorReg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#9CCB45" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#9CCB45" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" stroke="#8A938A" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#8A938A" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: any, name: string) => [`₹${v.toLocaleString()}`, name === 'organic' ? 'Verified/Organic' : 'Regular']} />
                <Area type="monotone" dataKey="organic" stroke="#4CAF50" strokeWidth={2.5} fillOpacity={1} fill="url(#colorOrg)" name="Verified/Organic" />
                <Area type="monotone" dataKey="regular" stroke="#9CCB45" strokeWidth={2.5} fillOpacity={1} fill="url(#colorReg)" name="Regular" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-4 mt-1">
            <div className="flex items-center gap-1.5 text-[11px] text-foreground-muted"><div className="w-3 h-3 rounded-sm bg-[#4CAF50]" /> Verified/Organic</div>
            <div className="flex items-center gap-1.5 text-[11px] text-foreground-muted"><div className="w-3 h-3 rounded-sm bg-[#9CCB45]" /> Regular</div>
          </div>
        </Panel>

        <Panel title="AI Supplier Match" dark subtitle="Tomato · Pune · 2T · Grade A">
          <div className="space-y-2.5">
            {matches.map((m, i) => (
              <div key={i} className={`flex items-center justify-between p-2.5 rounded-xl ${i === 0 ? 'bg-brand-fresh/20 border border-brand-fresh/40' : 'bg-white/10'}`}>
                <div>
                  <div className="text-xs font-semibold text-white">{m.supplierName}</div>
                  <div className="text-[10px] text-white/50 mt-0.5">{m.distance} · Grade {m.grade}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-mono text-brand-fresh font-bold">{m.score}% match</div>
                  <div className="text-[10px] text-white/50">₹{m.price}/Qtl · {m.available.toLocaleString()} KG</div>
                </div>
              </div>
            ))}
          </div>
          <button className="mt-3 w-full py-2 rounded-full bg-brand-fresh text-brand-dark text-xs font-bold hover:bg-white transition-colors">
            <ArrowRight className="inline w-3 h-3 mr-1" /> Place Order with Top Match
          </button>
        </Panel>
      </div>

      <div className="mt-5 grid lg:grid-cols-3 gap-5">
        <Panel title="Live Marketplace" subtitle="Verified listings near you" className="lg:col-span-2">
          <div className="relative mb-3">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground-muted" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search crop, farmer, FPO, location..." className="w-full h-10 pl-10 pr-4 rounded-full border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh" />
          </div>
          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {filtered.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-2xl border border-border px-4 py-3 hover:border-brand-fresh/40 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-brand-light overflow-hidden shrink-0">
                    {p.images?.[0] && <img src={p.images[0]} alt={p.cropName} className="w-full h-full object-cover" />}
                  </div>
                  <div>
                    <div className="font-semibold text-foreground text-sm">{p.cropName} {p.variety && <span className="text-[10px] text-foreground-muted">({p.variety})</span>}</div>
                    <div className="text-[11px] text-foreground-secondary">{p.sellerName} · {p.location} · Grade {p.qualityGrade}</div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <div className="flex items-center gap-0.5">
                        {[1,2,3,4,5].map((s) => <div key={s} className={`w-2 h-2 rounded-full ${s <= Math.round(p.qualityScore / 20) ? 'bg-brand-fresh' : 'bg-border'}`} />)}
                      </div>
                      <span className="text-[10px] text-foreground-muted">{p.qualityScore}% quality</span>
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0 ml-2">
                  <div className="font-mono font-bold text-brand-deep text-sm">₹{p.expectedPrice}/Qtl</div>
                  <div className="text-[10px] text-foreground-muted">{p.availableQuantity.toLocaleString()} KG avail</div>
                  <button className="mt-1 px-3 py-1 rounded-full bg-brand-deep text-white text-[10px] font-semibold hover:bg-[#1c2e24]">Order</button>
                </div>
              </div>
            ))}
            {!filtered.length && <div className="text-center text-foreground-secondary py-6 text-sm">No listings match your search.</div>}
          </div>
        </Panel>

        <Panel title="Order Status">
          <div className="space-y-3">
            {[
              { label: 'Pending', count: orders.filter((o) => o.status === 'PENDING').length, color: '#F59E0B', bg: '#FEF3C7' },
              { label: 'Confirmed', count: orders.filter((o) => o.status === 'CONFIRMED').length, color: '#2563EB', bg: '#EFF6FF' },
              { label: 'Shipped', count: orders.filter((o) => o.status === 'SHIPPED').length, color: '#7C3AED', bg: '#F5F3FF' },
              { label: 'Delivered', count: orders.filter((o) => o.status === 'DELIVERED').length, color: '#16A34A', bg: '#F0FDF4' },
            ].map((s) => (
              <div key={s.label} className="flex items-center justify-between p-3 rounded-xl" style={{ backgroundColor: s.bg }}>
                <span className="text-sm font-semibold" style={{ color: s.color }}>{s.label}</span>
                <span className="text-xl font-display font-extrabold" style={{ color: s.color }}>{s.count}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-white/60 px-4 py-3">
        <div className="flex -space-x-2" aria-label="Verified partner network">
          {['AG', 'FR', 'NV', 'KP', 'SB'].map((mark, index) => (
            <span key={mark} className={`grid h-8 w-8 place-items-center rounded-full border-2 border-white text-[10px] font-extrabold text-white ${['bg-brand-deep', 'bg-brand-primary', 'bg-[#C7834A]', 'bg-[#557A65]', 'bg-[#6B4EAE]'][index]}`}>
              {mark}
            </span>
          ))}
        </div>
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-foreground"><ShieldCheck className="h-3.5 w-3.5 text-brand-primary" /> Trusted supply network</div>
          <div className="text-[11px] text-foreground-secondary">Verified farms, FPOs and cold-chain partners across Maharashtra</div>
        </div>
        <span className="ml-auto text-[10px] font-mono uppercase tracking-wider text-green-600 font-semibold">🟢 Live · 847 active suppliers</span>
      </div>
    </DashboardLayout>
  );
};

export const AdminDashboard: React.FC = () => {
  useRefresh();
  return (
    <DashboardLayout role="admin">
      <h1 className="font-display font-bold text-2xl text-foreground">Platform Overview</h1>
      <p className="text-foreground-secondary text-sm">Real-time operational health across the network.</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        <MetricCard label="Users" value={String(db.users.length)} icon={<Users className="w-4 h-4" />} />
        <MetricCard label="Listings" value={String(db.produce.length)} icon={<Package className="w-4 h-4" />} />
        <MetricCard label="Orders" value={String(db.orders.length)} icon={<ShoppingBag className="w-4 h-4" />} />
        <MetricCard label="Trace Batches" value={String(db.traceBatches.length)} icon={<QrCode className="w-4 h-4" />} />
      </div>
      <div className="mt-5"><Panel title="All Orders"><OrderTable orders={db.orders} role="BUYER" onAction={async () => {}} /></Panel></div>
    </DashboardLayout>
  );
};
