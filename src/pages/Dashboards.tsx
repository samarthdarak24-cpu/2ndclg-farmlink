import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sprout, ShoppingBag, TrendingUp, Receipt, Users, Boxes, Layers, DollarSign,
  Activity, Plus, Trash2, Check, X, Truck, QrCode, Image as ImageIcon,
  Search, Filter, MapPin, ArrowUpRight, ArrowRight, Bell, Package, CreditCard, ShieldCheck,
  TrendingDown,   Sun, Cloud, CloudRain, Wind, Droplets, Leaf, Calendar,
  CheckCircle, Clock, AlertTriangle, Sparkles, ChevronRight, BarChart3, Eye,
  Thermometer, Droplet, ArrowUp, ArrowDown, Star, Heart, Tractor, Scissors,
  Landmark, PieChart as PieChartIcon, Target, Award, GitMerge,
  Warehouse, UserPlus, FileSpreadsheet, Truck as TruckIcon, Users as UsersIcon,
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

const CROP_IMAGES: Record<string, string> = {
  Wheat: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=400&q=80',
  Tomato: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=400&q=80',
  Onion: 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=400&q=80',
  Pomegranate: 'https://images.unsplash.com/photo-1541344999736-4a98982f3427?auto=format&fit=crop&w=400&q=80',
};

const YIELD_DATA = [
  { month: 'Jan', value: 310 }, { month: 'Feb', value: 270 }, { month: 'Mar', value: 320 },
  { month: 'Apr', value: 280 }, { month: 'May', value: 260 }, { month: 'Jun', value: 300 },
  { month: 'Jul', value: 210 }, { month: 'Aug', value: 280 }, { month: 'Sep', value: 380 },
];

// ============================ FARMER ============================
export const FarmerDashboard: React.FC = () => {
  const navigate = useNavigate();
  const version = useRefresh();

  const listings = useMemo(() => db.produce.filter((p) => p.farmerId === 'F102'), [version]);
  const orders = useMemo(() => db.orders.filter((o) => o.sellerId === 'F102'), [version]);

  const activeListings = listings.filter((p) => p.status === 'ACTIVE').length;
  const pendingOrders = orders.filter((o) => o.status === 'PENDING').length;
  const confirmedOrders = orders.filter((o) => ['ACCEPTED', 'PROCESSING', 'READY_FOR_PICKUP', 'SHIPPED'].includes(o.status)).length;
  const totalRevenue = orders.filter((o) => ['DELIVERED', 'PENDING', 'ACCEPTED', 'PROCESSING', 'READY_FOR_PICKUP', 'SHIPPED'].includes(o.status)).reduce((sum, o) => sum + o.totalAmount, 0);
  const revenueText = totalRevenue > 0 ? `₹${(totalRevenue / 100000).toFixed(2)}L` : '₹4.82L';

  const recentOrdersList = useMemo(() => [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4), [orders]);

  return (
    <DashboardLayout role="farmer">
      {/* Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-5">
        <div>
          <h1 className="font-display font-bold text-xl text-foreground">Good Morning, Samarth 👋</h1>
          <p className="text-foreground-secondary text-sm mt-0.5">Optimize your farm operations with real-time insights.</p>
          <div className="flex items-center gap-1.5 mt-2"><span className="w-2 h-2 rounded-full bg-green-500" /><span className="text-xs text-foreground-secondary font-medium">Farm status: Healthy</span></div>
        </div>
        <div className="flex items-center gap-2">
          <select className="h-9 px-3 rounded-lg border border-border bg-white text-xs font-medium text-foreground-secondary focus:outline-none focus:border-brand-fresh">
            <option>This Month</option><option>Last Month</option><option>This Season</option>
          </select>
          <button className="h-9 px-3 rounded-lg border border-border bg-white text-xs font-medium text-foreground-secondary hover:bg-background-secondary transition-colors flex items-center gap-1.5">
            <ArrowUpRight className="w-3 h-3" /> Export
          </button>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="mb-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: 'List Produce', icon: Plus, color: 'bg-brand-subtle text-brand-deep', to: '/farmer/produce' },
            { label: 'Verify Quality', icon: Eye, color: 'bg-purple-50 text-purple-700', to: '/farmer/quality-verify' },
            { label: 'View Orders', icon: Package, color: 'bg-amber-50 text-amber-700', to: '/farmer/orders' },
            { label: 'Mandi Prices', icon: TrendingDown, color: 'bg-blue-50 text-blue-700', to: '/farmer/price' },
          ].map((a) => {
            const Icon = a.icon;
            return (
              <button key={a.label} onClick={() => navigate(a.to)} className="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-border bg-white hover:shadow-card hover:border-brand-fresh/30 transition-all text-left group">
                <div className={`w-9 h-9 rounded-lg ${a.color} flex items-center justify-center shrink-0`}><Icon className="w-4 h-4" /></div>
                <span className="text-sm font-semibold text-foreground group-hover:text-brand-deep transition-colors">{a.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="rounded-xl border border-border bg-white p-4 hover:shadow-card transition-all">
          <div className="flex items-center justify-between mb-2"><div className="w-8 h-8 rounded-lg bg-brand-subtle flex items-center justify-center"><Tractor className="w-4 h-4 text-brand-primary" /></div></div>
          <div className="text-2xl font-display font-extrabold text-foreground">12.4</div>
          <div className="text-xs text-foreground-secondary mt-0.5">Total Farm Area <span className="text-foreground-muted">(acres)</span></div>
          <div className="text-[10px] text-brand-primary font-semibold mt-1">↑ 8.2% from last season</div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4 hover:shadow-card transition-all">
          <div className="flex items-center justify-between mb-2"><div className="w-8 h-8 rounded-lg bg-green-50 flex items-center justify-center"><Sprout className="w-4 h-4 text-green-600" /></div></div>
          <div className="text-2xl font-display font-extrabold text-foreground">585 <span className="text-sm font-medium text-foreground-muted">qtl</span></div>
          <div className="text-xs text-foreground-secondary mt-0.5">Expected Yield</div>
          <div className="text-[10px] text-green-600 font-semibold mt-1">↑ 12.4% vs last season</div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4 hover:shadow-card transition-all">
          <div className="flex items-center justify-between mb-2"><div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center"><DollarSign className="w-4 h-4 text-amber-600" /></div></div>
          <div className="text-2xl font-display font-extrabold text-foreground">{revenueText}</div>
          <div className="text-xs text-foreground-secondary mt-0.5">Revenue</div>
          <div className="text-[10px] text-green-600 font-semibold mt-1">↑ 12.45% this month</div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4 hover:shadow-card transition-all">
          <div className="flex items-center justify-between mb-2"><div className="w-8 h-8 rounded-lg bg-purple-50 flex items-center justify-center"><ShoppingBag className="w-4 h-4 text-purple-600" /></div></div>
          <div className="text-2xl font-display font-extrabold text-foreground">{pendingOrders > 0 ? pendingOrders : 8}</div>
          <div className="text-xs text-foreground-secondary mt-0.5">Pending Orders</div>
          <div className="text-[10px] text-purple-600 font-semibold mt-1">{confirmedOrders > 0 ? confirmedOrders : 3} require attention</div>
        </div>
      </div>

      {/* Farm Performance + Weather */}
      <div className="grid lg:grid-cols-3 gap-4 mb-5">
        <div className="lg:col-span-2 rounded-xl border border-border bg-white p-5">
          <h3 className="font-display font-bold text-base text-foreground">Farm Performance</h3>
          <p className="text-[11px] text-foreground-secondary mb-4">Production overview across your farm</p>
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="flex-1">
              <div className="flex items-baseline gap-2 mb-1"><span className="text-3xl font-display font-extrabold text-foreground">585</span><span className="text-sm text-foreground-muted">qtl produced</span></div>
              <div className="text-xs text-foreground-secondary mb-3">Expected: 640 qtl</div>
              <div className="w-full h-2.5 bg-background-secondary rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-brand-primary to-brand-fresh rounded-full transition-all" style={{ width: '91%' }} />
              </div>
              <div className="text-[10px] text-brand-primary font-semibold mt-1">91% of target</div>
              <div className="mt-4 text-xs text-foreground-secondary">Expected harvest: <span className="font-semibold text-foreground">September 2026</span></div>
              <div className="mt-2 text-xs text-foreground-secondary">Current crops: <span className="font-semibold text-foreground">Wheat, Tomato, Onion</span></div>
            </div>
            <div className="shrink-0">
              <div className="w-32 h-32 mx-auto">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={[{ name: 'Wheat', value: 40, color: '#FF9800' }, { name: 'Tomato', value: 33, color: '#E53935' }, { name: 'Onion', value: 27, color: '#9C27B0' }]} cx="50%" cy="50%" innerRadius={32} outerRadius={52} paddingAngle={3} dataKey="value">
                      {[{ name: 'Wheat', value: 40, color: '#FF9800' }, { name: 'Tomato', value: 33, color: '#E53935' }, { name: 'Onion', value: 27, color: '#9C27B0' }].map((entry) => (<Cell key={entry.name} fill={entry.color} />))}
                    </Pie>
                    <Tooltip contentStyle={{ background: '#fff', border: '1px solid rgba(30,50,30,0.12)', borderRadius: 8, fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-center gap-3 mt-1">
                {[{ name: 'Wheat', color: '#FF9800' }, { name: 'Tomato', color: '#E53935' }, { name: 'Onion', color: '#9C27B0' }].map((c) => (
                  <div key={c.name} className="flex items-center gap-1 text-[10px] text-foreground-secondary"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: c.color }} />{c.name}</div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-white p-5">
          <h3 className="font-display font-bold text-base text-foreground">Today's Conditions</h3>
          <p className="text-[11px] text-foreground-secondary mb-3">Pune, Maharashtra</p>
          <div className="text-center mb-4">
            <div className="flex items-center justify-center gap-2"><Sun className="w-8 h-8 text-amber-500" /><span className="text-4xl font-display font-extrabold text-foreground">28°</span></div>
            <div className="text-xs text-foreground-secondary mt-1">Partly Cloudy</div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { icon: Thermometer, label: 'High / Low', value: '31° / 19°' },
              { icon: Droplets, label: 'Humidity', value: '62%' },
              { icon: CloudRain, label: 'Rain', value: '20%' },
              { icon: Wind, label: 'Wind', value: '12 km/h' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex items-center gap-2 p-2 rounded-lg bg-background-secondary/60">
                  <Icon className="w-3.5 h-3.5 text-foreground-muted" />
                  <div><div className="text-[10px] text-foreground-muted">{item.label}</div><div className="text-xs font-semibold text-foreground">{item.value}</div></div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-3 mt-3 pt-3 border-t border-border">
            <div className="flex items-center gap-1.5"><Droplet className="w-3.5 h-3.5 text-blue-500" /><span className="text-[11px] text-foreground-secondary">Irrigation: <span className="font-semibold text-green-600">Normal</span></span></div>
            <div className="flex items-center gap-1.5"><Heart className="w-3.5 h-3.5 text-red-400" /><span className="text-[11px] text-foreground-secondary">Crop: <span className="font-semibold text-green-600">Healthy</span></span></div>
          </div>
        </div>
      </div>

      {/* Yield Performance Chart */}
      <div className="rounded-xl border border-border bg-white p-5 mb-5">
        <div className="flex items-center justify-between mb-4">
          <div><h3 className="font-display font-bold text-base text-foreground">Yield Performance</h3><p className="text-[11px] text-foreground-secondary">Monthly production across your farm</p></div>
          <div className="flex items-center gap-2">
            <div className="flex bg-background-secondary rounded-lg p-0.5">
              {['7D', '30D', '6M', '1Y'].map((p) => (<button key={p} className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition-colors ${p === '6M' ? 'bg-white text-foreground shadow-sm' : 'text-foreground-muted hover:text-foreground'}`}>{p}</button>))}
            </div>
          </div>
        </div>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={YIELD_DATA} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="yieldGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3F6B3F" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#3F6B3F" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="month" stroke="#8A938A" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis stroke="#8A938A" fontSize={10} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: '#fff', border: '1px solid rgba(30,50,30,0.12)', borderRadius: 8, fontSize: 11 }} formatter={(v: any) => [`${v} qtl`, 'Yield']} />
              <Area type="monotone" dataKey="value" stroke="#3F6B3F" strokeWidth={2} fillOpacity={1} fill="url(#yieldGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Live Market + AI Insight */}
      <div className="grid lg:grid-cols-2 gap-4 mb-5">
        <div className="rounded-xl border border-border bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <div><h3 className="font-display font-bold text-base text-foreground">Live Market</h3><p className="text-[11px] text-foreground-secondary">Pune APMC · Updated 2 min ago</p></div>
            <button onClick={() => navigate('/farmer/price')} className="text-[11px] text-brand-primary font-semibold hover:underline">View All →</button>
          </div>
          <div className="space-y-2.5">
            {[
              { crop: 'Wheat', price: '₹2,420', change: '+4.2%', up: true },
              { crop: 'Tomato', price: '₹2,850', change: '+7.8%', up: true },
              { crop: 'Onion', price: '₹2,180', change: '-1.4%', up: false },
              { crop: 'Pomegranate', price: '₹6,200', change: '+3.6%', up: true },
            ].map((s) => (
              <div key={s.crop} className="flex items-center justify-between p-2.5 rounded-lg bg-background-secondary/40 hover:bg-background-secondary/70 transition-colors">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm">{s.crop === 'Wheat' ? '🌾' : s.crop === 'Tomato' ? '🍅' : s.crop === 'Onion' ? '🧅' : '🍎'}</span>
                  <span className="text-sm font-semibold text-foreground">{s.crop}</span>
                </div>
                <div className="text-right">
                  <span className="text-sm font-mono font-bold text-foreground">{s.price}/q</span>
                  <span className={`ml-2 text-[10px] font-bold ${s.up ? 'text-green-600' : 'text-red-500'}`}>{s.up ? '↑' : '↓'} {s.change}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-gradient-to-br from-brand-subtle/50 to-white p-5 relative overflow-hidden">
          <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-brand-fresh/20 flex items-center justify-center"><Sparkles className="w-4 h-4 text-brand-primary" /></div>
          <h3 className="font-display font-bold text-base text-foreground">KisanAI Insight</h3>
          <p className="text-[11px] text-foreground-secondary mb-3">Demand forecast · 87% confidence</p>
          <div className="p-3 rounded-lg bg-white/80 border border-brand-fresh/20 mb-3">
            <p className="text-sm text-foreground leading-snug">Tomato demand is expected to increase by <span className="font-bold text-brand-deep">14%</span> over the next 3 weeks.</p>
          </div>
          <div className="text-xs text-foreground-secondary mb-1"><span className="font-semibold text-foreground">Recommended:</span> List ~120 qtl tomatoes before Sep 12</div>
          <div className="text-xs text-foreground-secondary mb-3">Expected price: <span className="font-semibold text-green-600">₹2,750 – ₹3,050/q</span></div>
          <div className="flex gap-2">
            <button onClick={() => navigate('/farmer/demand')} className="px-3 py-1.5 rounded-lg bg-white border border-border text-[11px] font-semibold text-foreground hover:bg-background-secondary transition-colors">View Forecast</button>
            <button onClick={() => navigate('/farmer/produce')} className="px-3 py-1.5 rounded-lg bg-brand-deep text-white text-[11px] font-semibold hover:bg-background-darkForest transition-colors">List Produce</button>
          </div>
        </div>
      </div>

      {/* Recent Orders + Farm Tasks */}
      <div className="grid lg:grid-cols-2 gap-4 mb-5">
        <div className="rounded-xl border border-border bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-bold text-base text-foreground">Recent Orders</h3>
            <button onClick={() => navigate('/farmer/orders')} className="text-[11px] text-brand-primary font-semibold hover:underline">View All →</button>
          </div>
          <div className="space-y-2">
            {recentOrdersList.length === 0 ? ['ORD-10482', 'ORD-10476', 'ORD-10465', 'ORD-10459'].map((id, i) => {
              const buyers = ['FreshMart Foods', 'AgroTrade India', 'Shree Foods', 'GreenBasket'];
              const crops = ['Tomato', 'Wheat', 'Onion', 'Pomegranate'];
              const qtys = [150, 200, 120, 80];
              const amounts = [427000, 484000, 261000, 496000];
              const statuses = ['Confirmed', 'Processing', 'Delivered', 'Pending'];
              const statusColors = ['bg-blue-50 text-blue-700', 'bg-amber-50 text-amber-700', 'bg-green-50 text-green-700', 'bg-orange-50 text-orange-700'];
              return (
                <div key={id} className="flex items-center justify-between p-2.5 rounded-lg hover:bg-background-secondary/50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-brand-subtle flex items-center justify-center text-base">{['🍅', '🌾', '🧅', '🍎'][i]}</div>
                    <div>
                      <div className="text-xs font-mono font-bold text-brand-deep">{id}</div>
                      <div className="text-[11px] text-foreground-secondary">{crops[i]} · {qtys[i]} qtl · {buyers[i]}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-mono font-bold text-foreground">₹{(amounts[i] / 1000).toFixed(0)}K</div>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusColors[i]}`}>{statuses[i]}</span>
                  </div>
                </div>
              );
            }) : recentOrdersList.map((o) => {
              const item = o.items?.[0];
              const cropName = item?.produce?.cropName || item?.cropName || 'Tomato';
              const quantityStr = `${item?.quantity || 500} kg`;
              const buyerName = o.buyerId === 'U-B001' ? 'FreshMart Pune' : 'Buyer';
              return (
                <div key={o.id} className="flex items-center justify-between p-2.5 rounded-lg hover:bg-background-secondary/50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-brand-subtle flex items-center justify-center text-base">📦</div>
                    <div>
                      <div className="text-xs font-mono font-bold text-brand-deep">{o.id}</div>
                      <div className="text-[11px] text-foreground-secondary">{cropName} · {quantityStr} · {buyerName}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-mono font-bold text-foreground">₹{o.totalAmount.toLocaleString()}</div>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${o.status === 'PENDING' ? 'bg-amber-50 text-amber-700' : o.status === 'DELIVERED' ? 'bg-green-50 text-green-700' : 'bg-blue-50 text-blue-700'}`}>{o.status === 'PENDING' ? 'Pending' : o.status === 'DELIVERED' ? 'Delivered' : 'Confirmed'}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-bold text-base text-foreground">Farm Tasks</h3>
            <span className="text-[10px] text-foreground-muted">4 pending</span>
          </div>
          <div className="space-y-2">
            {[
              { icon: CheckCircle, color: 'text-green-500', task: 'Apply fertilizer — Wheat', time: 'Today', done: true },
              { icon: Clock, color: 'text-amber-500', task: 'Schedule quality check', time: 'Tomorrow', done: false },
              { icon: Truck, color: 'text-blue-500', task: 'Book transport to mandi', time: '30 Aug', done: false },
              { icon: Scissors, color: 'text-purple-500', task: 'Harvest tomatoes', time: '02 Sep', done: false },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <div key={t.task} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-background-secondary/50 transition-colors">
                  <Icon className={`w-4 h-4 shrink-0 ${t.color}`} />
                  <div className="flex-1"><div className={`text-xs font-medium ${t.done ? 'text-foreground-muted line-through' : 'text-foreground'}`}>{t.task}</div></div>
                  <span className="text-[10px] text-foreground-muted font-medium">{t.time}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Crop Summary + Quality */}
      <div className="grid lg:grid-cols-2 gap-4 mb-5">
        <div className="rounded-xl border border-border bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-bold text-base text-foreground">My Crops</h3>
            <button onClick={() => navigate('/farmer/produce')} className="text-[11px] text-brand-primary font-semibold hover:underline">Manage →</button>
          </div>
          <div className="space-y-2.5">
            {[
              { crop: 'Wheat', qtl: 120, health: 'Healthy', harvest: '6 months', color: '#FF9800' },
              { crop: 'Tomato', qtl: 150, health: 'Excellent', harvest: '18 days', color: '#E53935' },
              { crop: 'Onion', qtl: 120, health: 'Good', harvest: '34 days', color: '#9C27B0' },
            ].map((c) => (
              <div key={c.crop} className="flex items-center gap-3 p-2.5 rounded-lg bg-background-secondary/40 hover:bg-background-secondary/70 transition-colors">
                <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0"><img src={CROP_IMAGES[c.crop] || ''} alt={c.crop} className="w-full h-full object-cover" /></div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-foreground">{c.crop}</div>
                  <div className="text-[11px] text-foreground-secondary">{c.qtl} qtl expected · Harvest: {c.harvest}</div>
                </div>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${c.health === 'Excellent' ? 'bg-green-50 text-green-700' : c.health === 'Healthy' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700'}`}>{c.health}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-bold text-base text-foreground">Quality Status</h3>
            <button onClick={() => navigate('/farmer/quality-verify')} className="text-[11px] text-brand-primary font-semibold hover:underline">Scan →</button>
          </div>
          <div className="text-center py-3">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-green-100 to-green-50 flex items-center justify-center mx-auto mb-3 border-2 border-green-200">
              <span className="text-2xl font-display font-extrabold text-green-700">A+</span>
            </div>
            <div className="text-sm font-semibold text-foreground">Tomato</div>
            <div className="text-xs text-foreground-secondary mt-0.5">Score: 92/100 · AI Verified</div>
            <div className="text-[10px] text-foreground-muted mt-1">Last checked: Today, 10:42 AM</div>
          </div>
          <button onClick={() => navigate('/farmer/quality-verify')} className="w-full py-2 rounded-lg bg-brand-subtle text-brand-deep text-xs font-semibold hover:bg-brand-subtle/80 transition-colors">View Quality Details</button>
        </div>
      </div>

      {/* Farm Photo Card */}
      <div className="rounded-xl border border-border bg-white overflow-hidden mb-5">
        <div className="h-40 relative overflow-hidden">
          <img src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80" alt="Farm landscape" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-5 text-white">
            <div className="text-sm font-semibold">Wheat Field — Plot 3</div>
            <div className="text-[11px] text-white/70">Nashik, Maharashtra</div>
          </div>
        </div>
        <div className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5"><Heart className="w-3.5 h-3.5 text-red-400" /><span className="text-xs text-foreground-secondary">Crop Health: <span className="font-semibold text-green-600">Good</span></span></div>
            <div className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-foreground-muted" /><span className="text-xs text-foreground-secondary">Planted: 16 Mar 2026</span></div>
            <div className="flex items-center gap-1.5"><Scissors className="w-3.5 h-3.5 text-foreground-muted" /><span className="text-xs text-foreground-secondary">Harvest: 6 months</span></div>
          </div>
          <button onClick={() => navigate('/farmer/farm')} className="text-[11px] text-brand-primary font-semibold hover:underline">More Details →</button>
        </div>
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
const FPO_INVENTORY_TREND = [
  { month: 'Mar', tomato: 8200, onion: 5400, wheat: 12000 },
  { month: 'Apr', tomato: 9800, onion: 6800, wheat: 15000 },
  { month: 'May', tomato: 11200, onion: 7200, wheat: 18000 },
  { month: 'Jun', tomato: 10500, onion: 6900, wheat: 16000 },
  { month: 'Jul', tomato: 12000, onion: 8000, wheat: 20000 },
  { month: 'Aug', tomato: 12400, onion: 8200, wheat: 22000 },
];

const FPO_MEMBER_FARMERS = [
  { id: 'F001', name: 'Balu Shinde', village: 'Dighoi', district: 'Nashik', crops: 3, quality: 92, status: 'Active' },
  { id: 'F002', name: 'Ganesh Jadhav', village: 'Nandur', district: 'Nashik', crops: 2, quality: 88, status: 'Active' },
  { id: 'F003', name: 'Sunil Pawar', village: 'Saswand', district: 'Thane', crops: 4, quality: 95, status: 'Active' },
  { id: 'F004', name: 'Ramesh Kulkarni', village: 'Pimpalgaon', district: 'Nashik', crops: 2, quality: 90, status: 'Active' },
  { id: 'F005', name: 'Vijay Patil', village: 'Dighoi', district: 'Nashik', crops: 3, quality: 87, status: 'New' },
];

export const FpoDashboard: React.FC = () => {
  const navigate = useNavigate();
  const version = useRefresh();

  const farmers = db.fpoFarmers.map((ff) => db.farmers.find((f) => f.id === ff.farmerId)!).filter(Boolean);
  const inv = MOCK_FPO_PRODUCE;
  const orders = MOCK_FPO_ORDERS;
  const listed = db.produce.filter((p) => p.fpoId === 'FPO01').length;
  const inventoryTotal = inv.reduce((s, i) => s + i.available, 0);
  const revenue = orders.filter((o) => o.status === 'DELIVERED').reduce((s, o) => s + o.totalAmount, 0);
  const activeOrders = orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status)).length;
  const commission = orders.filter((o) => o.status === 'DELIVERED').reduce((s, o) => s + o.totalAmount * 0.05, 0);

  return (
    <DashboardLayout role="fpo">
      {/* Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-5">
        <div>
          <h1 className="font-display font-bold text-xl text-foreground">Good Morning, Sahyadri Co. 👋</h1>
          <p className="text-foreground-secondary text-sm mt-0.5">Aggregate operations across {farmers.length} village cluster members.</p>
          <div className="flex items-center gap-1.5 mt-2"><span className="w-2 h-2 rounded-full bg-green-500" /><span className="text-xs text-foreground-secondary font-medium">FPO status: Active</span></div>
        </div>
        <div className="flex items-center gap-2">
          <select className="h-9 px-3 rounded-lg border border-border bg-white text-xs font-medium text-foreground-secondary focus:outline-none focus:border-brand-fresh">
            <option>This Month</option><option>Last Month</option><option>This Season</option>
          </select>
          <button className="h-9 px-3 rounded-lg border border-border bg-white text-xs font-medium text-foreground-secondary hover:bg-background-secondary transition-colors flex items-center gap-1.5">
            <ArrowUpRight className="w-3 h-3" /> Export
          </button>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="mb-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: 'Aggregate Produce', icon: GitMerge, color: 'bg-brand-subtle text-brand-deep', to: '/fpo/aggregation' },
            { label: 'Add Farmer', icon: UserPlus, color: 'bg-blue-50 text-blue-700', to: '/fpo/farmers' },
            { label: 'Create Listing', icon: FileSpreadsheet, color: 'bg-amber-50 text-amber-700', to: '/fpo/produce' },
            { label: 'Settlements', icon: Landmark, color: 'bg-purple-50 text-purple-700', to: '/fpo/settlements' },
          ].map((a) => {
            const Icon = a.icon;
            return (
              <button key={a.label} onClick={() => navigate(a.to)} className="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-border bg-white hover:shadow-card hover:border-brand-fresh/30 transition-all text-left group">
                <div className={`w-9 h-9 rounded-lg ${a.color} flex items-center justify-center shrink-0`}><Icon className="w-4 h-4" /></div>
                <span className="text-sm font-semibold text-foreground group-hover:text-brand-deep transition-colors">{a.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="rounded-xl border border-border bg-white p-4 hover:shadow-card transition-all">
          <div className="flex items-center justify-between mb-2"><div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center"><UsersIcon className="w-4 h-4 text-blue-600" /></div></div>
          <div className="text-2xl font-display font-extrabold text-foreground">{farmers.length > 0 ? farmers.length : 47}</div>
          <div className="text-xs text-foreground-secondary mt-0.5">Member Farmers</div>
          <div className="text-[10px] text-blue-600 font-semibold mt-1">↑ 3 this month</div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4 hover:shadow-card transition-all">
          <div className="flex items-center justify-between mb-2"><div className="w-8 h-8 rounded-lg bg-green-50 flex items-center justify-center"><Warehouse className="w-4 h-4 text-green-600" /></div></div>
          <div className="text-2xl font-display font-extrabold text-foreground">{(inventoryTotal / 1000).toFixed(1)}<span className="text-sm font-medium text-foreground-muted">T</span></div>
          <div className="text-xs text-foreground-secondary mt-0.5">Total Inventory (KG)</div>
          <div className="text-[10px] text-green-600 font-semibold mt-1">Across 5 crops</div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4 hover:shadow-card transition-all">
          <div className="flex items-center justify-between mb-2"><div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center"><Layers className="w-4 h-4 text-amber-600" /></div></div>
          <div className="text-2xl font-display font-extrabold text-foreground">{activeOrders > 0 ? activeOrders : 6}</div>
          <div className="text-xs text-foreground-secondary mt-0.5">Active Orders</div>
          <div className="text-[10px] text-amber-600 font-semibold mt-1">3 awaiting shipment</div>
        </div>
        <div className="rounded-xl border border-border bg-gradient-to-br from-brand-deep to-background-darkForest p-4 hover:shadow-float transition-all">
          <div className="flex items-center justify-between mb-2"><div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center"><DollarSign className="w-4 h-4 text-brand-fresh" /></div></div>
          <div className="text-2xl font-display font-extrabold text-white">₹{(commission / 100000).toFixed(2)}L</div>
          <div className="text-xs text-white/60 mt-0.5">Commission Earned</div>
          <div className="text-[10px] text-brand-fresh font-semibold mt-1">↑ 24% YoY</div>
        </div>
      </div>

      {/* Inventory Trend + FPO Health */}
      <div className="grid lg:grid-cols-3 gap-4 mb-5">
        <div className="lg:col-span-2 rounded-xl border border-border bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div><h3 className="font-display font-bold text-base text-foreground">Inventory Trend</h3><p className="text-[11px] text-foreground-secondary">Last 6 months by crop (KG)</p></div>
            <div className="flex bg-background-secondary rounded-lg p-0.5">
              {['6M', '1Y', 'All'].map((p) => (<button key={p} className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition-colors ${p === '6M' ? 'bg-white text-foreground shadow-sm' : 'text-foreground-muted hover:text-foreground'}`}>{p}</button>))}
            </div>
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={FPO_INVENTORY_TREND} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                <XAxis dataKey="month" stroke="#8A938A" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="#8A938A" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}T`} />
                <Tooltip contentStyle={{ background: '#fff', border: '1px solid rgba(30,50,30,0.12)', borderRadius: 8, fontSize: 11 }} formatter={(v: any) => [`${v} KG`, '']} />
                <Bar dataKey="tomato" stackId="a" fill="#E53935" name="Tomato" radius={[0, 0, 0, 0]} />
                <Bar dataKey="onion" stackId="a" fill="#9C27B0" name="Onion" radius={[0, 0, 0, 0]} />
                <Bar dataKey="wheat" stackId="a" fill="#FF9800" name="Wheat" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-4 mt-2">
            <div className="flex items-center gap-1.5 text-[10px] text-foreground-secondary"><div className="w-2.5 h-2.5 rounded-sm bg-[#E53935]" /> Tomato</div>
            <div className="flex items-center gap-1.5 text-[10px] text-foreground-secondary"><div className="w-2.5 h-2.5 rounded-sm bg-[#9C27B0]" /> Onion</div>
            <div className="flex items-center gap-1.5 text-[10px] text-foreground-secondary"><div className="w-2.5 h-2.5 rounded-sm bg-[#FF9800]" /> Wheat</div>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-white p-5">
          <h3 className="font-display font-bold text-base text-foreground mb-3">FPO Health</h3>
          <div className="space-y-3">
            {[
              { label: 'Farmer Retention', value: 94, color: '#3F6B3F' },
              { label: 'Avg Quality Score', value: 91, color: '#9CCB45' },
              { label: 'Order Fulfillment', value: 97, color: '#4CAF50' },
            ].map((m) => (
              <div key={m.label}>
                <div className="flex items-center justify-between mb-1"><span className="text-[11px] text-foreground-secondary">{m.label}</span><span className="text-xs font-bold text-foreground">{m.value}%</span></div>
                <div className="w-full h-1.5 bg-background-secondary rounded-full overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${m.value}%`, backgroundColor: m.color }} /></div>
              </div>
            ))}
            <div className="pt-3 border-t border-border">
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-brand-subtle/50"><span className="text-xs text-foreground-secondary">Commission YTD</span><span className="text-sm font-display font-extrabold text-brand-deep">₹1.42L</span></div>
            </div>
          </div>
        </div>
      </div>

      {/* Farmer Network + Recent Orders */}
      <div className="grid lg:grid-cols-2 gap-4 mb-5">
        <div className="rounded-xl border border-border bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-bold text-base text-foreground">Member Farmers</h3>
            <button onClick={() => navigate('/fpo/farmers')} className="text-[11px] text-brand-primary font-semibold hover:underline">View All →</button>
          </div>
          <div className="space-y-2">
            {FPO_MEMBER_FARMERS.map((f) => (
              <div key={f.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-background-secondary/50 transition-colors">
                <div className="w-9 h-9 rounded-full bg-brand-subtle flex items-center justify-center text-sm font-bold text-brand-deep">{f.name.charAt(0)}</div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-foreground">{f.name}</div>
                  <div className="text-[11px] text-foreground-secondary">{f.village} · {f.crops} crops</div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-mono font-bold text-foreground">{f.quality}%</div>
                  <span className={`text-[10px] font-semibold ${f.status === 'New' ? 'text-blue-600' : 'text-green-600'}`}>{f.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-bold text-base text-foreground">Recent Orders</h3>
            <button onClick={() => navigate('/fpo/orders')} className="text-[11px] text-brand-primary font-semibold hover:underline">View All →</button>
          </div>
          <div className="space-y-2">
            {orders.map((o) => (
              <div key={o.id} className="flex items-center justify-between p-2.5 rounded-lg hover:bg-background-secondary/50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-brand-subtle flex items-center justify-center text-base">{o.items[0]?.cropName === 'Tomato' ? '🍅' : o.items[0]?.cropName === 'Onion' ? '🧅' : '🌾'}</div>
                  <div>
                    <div className="text-xs font-mono font-bold text-brand-deep">{o.id}</div>
                    <div className="text-[11px] text-foreground-secondary">{o.buyerName} · {o.items.map((i) => i.cropName).join(', ')}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-mono font-bold text-foreground">₹{(o.totalAmount / 1000).toFixed(0)}K</div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${o.status === 'DELIVERED' ? 'bg-green-50 text-green-700' : o.status === 'SHIPPED' ? 'bg-blue-50 text-blue-700' : o.status === 'PENDING' ? 'bg-amber-50 text-amber-700' : 'bg-orange-50 text-orange-700'}`}>{o.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Crop Distribution + Quality */}
      <div className="grid lg:grid-cols-2 gap-4 mb-5">
        <div className="rounded-xl border border-border bg-white p-5">
          <h3 className="font-display font-bold text-base text-foreground mb-3">Crop Distribution</h3>
          <div className="flex items-center gap-5">
            <div className="w-28 h-28 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={[{ name: 'Tomato', value: 35, color: '#E53935' }, { name: 'Onion', value: 25, color: '#9C27B0' }, { name: 'Wheat', value: 20, color: '#FF9800' }, { name: 'Pomegranate', value: 12, color: '#4CAF50' }, { name: 'Soybean', value: 8, color: '#2196F3' }]} cx="50%" cy="50%" innerRadius={28} outerRadius={44} paddingAngle={2} dataKey="value">
                    {[{ name: 'Tomato', value: 35, color: '#E53935' }, { name: 'Onion', value: 25, color: '#9C27B0' }, { name: 'Wheat', value: 20, color: '#FF9800' }, { name: 'Pomegranate', value: 12, color: '#4CAF50' }, { name: 'Soybean', value: 8, color: '#2196F3' }].map((entry) => (<Cell key={entry.name} fill={entry.color} />))}
                  </Pie>
                  <Tooltip contentStyle={{ background: '#fff', border: '1px solid rgba(30,50,30,0.12)', borderRadius: 8, fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-2">
              {[{ name: 'Tomato', color: '#E53935', pct: 35 }, { name: 'Onion', color: '#9C27B0', pct: 25 }, { name: 'Wheat', color: '#FF9800', pct: 20 }, { name: 'Pomegranate', color: '#4CAF50', pct: 12 }, { name: 'Soybean', color: '#2196F3', pct: 8 }].map((c) => (
                <div key={c.name} className="flex items-center justify-between"><div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} /><span className="text-xs text-foreground-secondary">{c.name}</span></div><span className="text-xs font-bold text-foreground">{c.pct}%</span></div>
              ))}
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-gradient-to-br from-brand-subtle/50 to-white p-5 relative overflow-hidden">
          <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-brand-fresh/20 flex items-center justify-center"><Sparkles className="w-4 h-4 text-brand-primary" /></div>
          <h3 className="font-display font-bold text-base text-foreground">KisanAI Insight</h3>
          <p className="text-[11px] text-foreground-secondary mb-3">Procurement forecast · 89% confidence</p>
          <div className="p-3 rounded-lg bg-white/80 border border-brand-fresh/20 mb-3">
            <p className="text-sm text-foreground leading-snug">Onion supply from your cluster can meet <span className="font-bold text-brand-deep">3 large orders</span> this week.</p>
          </div>
          <div className="text-xs text-foreground-secondary mb-1"><span className="font-semibold text-foreground">Recommended:</span> Aggregate 5T onions from 8 farmers</div>
          <div className="text-xs text-foreground-secondary mb-3">Expected margin: <span className="font-semibold text-green-600">₹12,000 – ₹15,000</span></div>
          <div className="flex gap-2">
            <button onClick={() => navigate('/fpo/aggregation')} className="px-3 py-1.5 rounded-lg bg-brand-deep text-white text-[11px] font-semibold hover:bg-background-darkForest transition-colors">Start Aggregation</button>
            <button onClick={() => navigate('/fpo/demand')} className="px-3 py-1.5 rounded-lg bg-white border border-border text-[11px] font-semibold text-foreground hover:bg-background-secondary transition-colors">View Demand</button>
          </div>
        </div>
      </div>

      {/* FPO Photo Card */}
      <div className="rounded-xl border border-border bg-white overflow-hidden mb-5">
        <div className="h-36 relative overflow-hidden">
          <img src="https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&w=1200&q=80" alt="Agricultural cooperative" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-5 text-white">
            <div className="text-sm font-semibold">Dighoi Collection Center</div>
            <div className="text-[11px] text-white/70">Nashik District · 3.2T capacity</div>
          </div>
        </div>
        <div className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5"><Warehouse className="w-3.5 h-3.5 text-brand-primary" /><span className="text-xs text-foreground-secondary">Storage: <span className="font-semibold text-green-600">Available</span></span></div>
            <div className="flex items-center gap-1.5"><TruckIcon className="w-3.5 h-3.5 text-foreground-muted" /><span className="text-xs text-foreground-secondary">Cold-chain: <span className="font-semibold text-green-600">Active</span></span></div>
            <div className="flex items-center gap-1.5"><Award className="w-3.5 h-3.5 text-foreground-muted" /><span className="text-xs text-foreground-secondary">FSSAI Certified</span></div>
          </div>
          <button onClick={() => navigate('/fpo/procurement')} className="text-[11px] text-brand-primary font-semibold hover:underline">More Details →</button>
        </div>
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
const PROCUREMENT_TREND_DATA = [
  { month: 'Mar', organic: 42000, regular: 18000 }, { month: 'Apr', organic: 48000, regular: 22000 },
  { month: 'May', organic: 55000, regular: 25000 }, { month: 'Jun', organic: 51000, regular: 21000 },
  { month: 'Jul', organic: 63000, regular: 28000 }, { month: 'Aug', organic: 72000, regular: 31000 },
];

const SUPPLIER_MATCHES = [
  { supplierName: 'Santosh Patil, Solapur', score: 97, available: 6500, price: 2750, grade: 'A', distance: '340km' },
  { supplierName: 'Maheshwari FPO, Nashik', score: 93, available: 18000, price: 2720, grade: 'A', distance: '220km' },
  { supplierName: 'Vijay Thombre, Solapur', score: 88, available: 4000, price: 2680, grade: 'A', distance: '338km' },
];

const BUYER_ORDERS_OVERVIEW = [
  { id: 'ORD-B-001', items: [{ crop: 'Tomato', qty: 500 }], totalAmount: 14250, status: 'DELIVERED', seller: 'Rajesh Kulkarni', date: '2026-08-15' },
  { id: 'ORD-B-002', items: [{ crop: 'Onion', qty: 800 }], totalAmount: 17600, status: 'SHIPPED', seller: 'Santosh Patil', date: '2026-08-20' },
  { id: 'ORD-B-003', items: [{ crop: 'Pomegranate', qty: 200 }], totalAmount: 13000, status: 'PENDING', seller: 'Vijay Thombre', date: '2026-08-23' },
  { id: 'ORD-B-004', items: [{ crop: 'Tomato', qty: 1000 }, { crop: 'Soybean', qty: 500 }], totalAmount: 49200, status: 'CONFIRMED', seller: 'Mohan Rao', date: '2026-08-22' },
];

export const BuyerDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const filtered = MOCK_MARKET_LISTINGS.filter((p) => p.cropName.toLowerCase().includes(query.toLowerCase()) || p.location.toLowerCase().includes(query.toLowerCase()));
  const active = BUYER_ORDERS_OVERVIEW.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status)).length;
  const spend = BUYER_ORDERS_OVERVIEW.reduce((s, o) => s + o.totalAmount, 0);
  const pendingCount = BUYER_ORDERS_OVERVIEW.filter((o) => o.status === 'PENDING').length;
  const confirmedCount = BUYER_ORDERS_OVERVIEW.filter((o) => ['CONFIRMED', 'ACCEPTED'].includes(o.status)).length;
  const shippedCount = BUYER_ORDERS_OVERVIEW.filter((o) => o.status === 'SHIPPED').length;
  const deliveredCount = BUYER_ORDERS_OVERVIEW.filter((o) => o.status === 'DELIVERED').length;

  return (
    <DashboardLayout role="buyer">
      {/* Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-5">
        <div>
          <h1 className="font-display font-bold text-xl text-foreground">Good Morning, FreshRoots 👋</h1>
          <p className="text-foreground-secondary text-sm mt-0.5">Your sourcing and supplier intelligence at a glance.</p>
          <div className="flex items-center gap-1.5 mt-2"><span className="w-2 h-2 rounded-full bg-green-500" /><span className="text-xs text-foreground-secondary font-medium">Supply chain: Active</span></div>
        </div>
        <div className="flex items-center gap-2">
          <select className="h-9 px-3 rounded-lg border border-border bg-white text-xs font-medium text-foreground-secondary focus:outline-none focus:border-brand-fresh">
            <option>This Month</option><option>Last Month</option><option>This Quarter</option>
          </select>
          <button className="h-9 px-3 rounded-lg border border-border bg-white text-xs font-medium text-foreground-secondary hover:bg-background-secondary transition-colors flex items-center gap-1.5">
            <ArrowUpRight className="w-3 h-3" /> Export
          </button>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="mb-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: 'Browse Marketplace', icon: ShoppingBag, color: 'bg-brand-subtle text-brand-deep', to: '/buyer/marketplace' },
            { label: 'Track Orders', icon: Package, color: 'bg-amber-50 text-amber-700', to: '/buyer/orders' },
            { label: 'Procurement Hub', icon: Layers, color: 'bg-blue-50 text-blue-700', to: '/buyer/procurement' },
            { label: 'AI Insights', icon: Sparkles, color: 'bg-purple-50 text-purple-700', to: '/buyer/ai' },
          ].map((a) => {
            const Icon = a.icon;
            return (
              <button key={a.label} onClick={() => navigate(a.to)} className="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-border bg-white hover:shadow-card hover:border-brand-fresh/30 transition-all text-left group">
                <div className={`w-9 h-9 rounded-lg ${a.color} flex items-center justify-center shrink-0`}><Icon className="w-4 h-4" /></div>
                <span className="text-sm font-semibold text-foreground group-hover:text-brand-deep transition-colors">{a.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="rounded-xl border border-border bg-white p-4 hover:shadow-card transition-all">
          <div className="flex items-center justify-between mb-2"><div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center"><ShoppingBag className="w-4 h-4 text-blue-600" /></div></div>
          <div className="text-2xl font-display font-extrabold text-foreground">{active > 0 ? active : 5}</div>
          <div className="text-xs text-foreground-secondary mt-0.5">Active Orders</div>
          <div className="text-[10px] text-blue-600 font-semibold mt-1">↑ 2 this week</div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4 hover:shadow-card transition-all">
          <div className="flex items-center justify-between mb-2"><div className="w-8 h-8 rounded-lg bg-green-50 flex items-center justify-center"><TrendingUp className="w-4 h-4 text-green-600" /></div></div>
          <div className="text-2xl font-display font-extrabold text-foreground">₹{(spend / 100000).toFixed(1)}<span className="text-sm font-medium text-foreground-muted">L</span></div>
          <div className="text-xs text-foreground-secondary mt-0.5">Monthly Procurement</div>
          <div className="text-[10px] text-green-600 font-semibold mt-1">↑ 12% vs last month</div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4 hover:shadow-card transition-all">
          <div className="flex items-center justify-between mb-2"><div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center"><UsersIcon className="w-4 h-4 text-amber-600" /></div></div>
          <div className="text-2xl font-display font-extrabold text-foreground">14</div>
          <div className="text-xs text-foreground-secondary mt-0.5">Trusted Suppliers</div>
          <div className="text-[10px] text-amber-600 font-semibold mt-1">3 new this month</div>
        </div>
        <div className="rounded-xl border border-border bg-gradient-to-br from-brand-deep to-background-darkForest p-4 hover:shadow-float transition-all">
          <div className="flex items-center justify-between mb-2"><div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center"><ShieldCheck className="w-4 h-4 text-brand-fresh" /></div></div>
          <div className="text-2xl font-display font-extrabold text-white">847</div>
          <div className="text-xs text-white/60 mt-0.5">Active Listings</div>
          <div className="text-[10px] text-brand-fresh font-semibold mt-1">🟢 Live marketplace</div>
        </div>
      </div>

      {/* Procurement Trend + AI Supplier Match */}
      <div className="grid lg:grid-cols-3 gap-4 mb-5">
        <div className="lg:col-span-2 rounded-xl border border-border bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div><h3 className="font-display font-bold text-base text-foreground">Procurement Trend</h3><p className="text-[11px] text-foreground-secondary">Last 6 months (₹)</p></div>
            <div className="flex bg-background-secondary rounded-lg p-0.5">
              {['6M', '1Y', 'All'].map((p) => (<button key={p} className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition-colors ${p === '6M' ? 'bg-white text-foreground shadow-sm' : 'text-foreground-muted hover:text-foreground'}`}>{p}</button>))}
            </div>
          </div>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={PROCUREMENT_TREND_DATA} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="buyerOrgGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4CAF50" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#4CAF50" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="buyerRegGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#9CCB45" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#9CCB45" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" stroke="#8A938A" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="#8A938A" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`} />
                <Tooltip contentStyle={{ background: '#fff', border: '1px solid rgba(30,50,30,0.12)', borderRadius: 8, fontSize: 11 }} formatter={(v: any, name: string) => [`₹${v.toLocaleString()}`, name === 'organic' ? 'Verified/Organic' : 'Regular']} />
                <Area type="monotone" dataKey="organic" stroke="#4CAF50" strokeWidth={2} fillOpacity={1} fill="url(#buyerOrgGrad)" name="Verified/Organic" />
                <Area type="monotone" dataKey="regular" stroke="#9CCB45" strokeWidth={2} fillOpacity={1} fill="url(#buyerRegGrad)" name="Regular" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-4 mt-2">
            <div className="flex items-center gap-1.5 text-[10px] text-foreground-secondary"><div className="w-2.5 h-2.5 rounded-sm bg-[#4CAF50]" /> Verified/Organic</div>
            <div className="flex items-center gap-1.5 text-[10px] text-foreground-secondary"><div className="w-2.5 h-2.5 rounded-sm bg-[#9CCB45]" /> Regular</div>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-white p-5">
          <h3 className="font-display font-bold text-base text-foreground mb-1">AI Supplier Match</h3>
          <p className="text-[11px] text-foreground-secondary mb-3">Tomato · Pune · 2T · Grade A</p>
          <div className="space-y-2.5">
            {SUPPLIER_MATCHES.map((m, i) => (
              <div key={i} className={`flex items-center justify-between p-2.5 rounded-lg transition-colors ${i === 0 ? 'bg-brand-subtle/60 border border-brand-fresh/30' : 'bg-background-secondary/40 hover:bg-background-secondary/70'}`}>
                <div>
                  <div className="text-xs font-semibold text-foreground">{m.supplierName}</div>
                  <div className="text-[10px] text-foreground-muted mt-0.5">{m.distance} · Grade {m.grade}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-mono text-brand-deep font-bold">{m.score}% match</div>
                  <div className="text-[10px] text-foreground-muted">₹{m.price}/Qtl · {m.available.toLocaleString()} KG</div>
                </div>
              </div>
            ))}
          </div>
          <button onClick={() => navigate('/buyer/procurement')} className="mt-3 w-full py-2 rounded-lg bg-brand-deep text-white text-xs font-semibold hover:bg-background-darkForest transition-colors">
            <ArrowRight className="inline w-3 h-3 mr-1" /> Place Order with Top Match
          </button>
        </div>
      </div>

      {/* Live Marketplace + Order Status */}
      <div className="grid lg:grid-cols-3 gap-4 mb-5">
        <div className="lg:col-span-2 rounded-xl border border-border bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <div><h3 className="font-display font-bold text-base text-foreground">Live Marketplace</h3><p className="text-[11px] text-foreground-secondary">Verified listings near you</p></div>
            <button onClick={() => navigate('/buyer/marketplace')} className="text-[11px] text-brand-primary font-semibold hover:underline">View All →</button>
          </div>
          <div className="relative mb-3">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground-muted" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search crop, farmer, FPO, location..." className="w-full h-10 pl-10 pr-4 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh focus:ring-2 focus:ring-brand-fresh/20 transition-all" />
          </div>
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {filtered.slice(0, 4).map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5 hover:border-brand-fresh/40 hover:shadow-card transition-all">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0">
                    {p.images?.[0] ? <img src={p.images[0]} alt={p.cropName} className="w-full h-full object-cover" /> : <div className="w-full h-full bg-brand-subtle flex items-center justify-center text-base">🌾</div>}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-foreground">{p.cropName} {p.variety && <span className="text-[10px] text-foreground-muted">({p.variety})</span>}</div>
                    <div className="text-[11px] text-foreground-secondary">{p.sellerName} · {p.location}</div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-mono font-bold text-brand-deep">₹{p.expectedPrice}/Qtl</div>
                  <div className="text-[10px] text-foreground-muted">{p.availableQuantity.toLocaleString()} KG</div>
                </div>
              </div>
            ))}
            {!filtered.length && <div className="text-center text-foreground-secondary py-6 text-sm">No listings match your search.</div>}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-white p-5">
          <h3 className="font-display font-bold text-base text-foreground mb-3">Order Status</h3>
          <div className="space-y-2.5">
            {[
              { label: 'Pending', count: pendingCount > 0 ? pendingCount : 2, color: '#F59E0B', bg: '#FEF3C7' },
              { label: 'Confirmed', count: confirmedCount > 0 ? confirmedCount : 3, color: '#2563EB', bg: '#EFF6FF' },
              { label: 'Shipped', count: shippedCount > 0 ? shippedCount : 1, color: '#7C3AED', bg: '#F5F3FF' },
              { label: 'Delivered', count: deliveredCount > 0 ? deliveredCount : 2, color: '#16A34A', bg: '#F0FDF4' },
            ].map((s) => (
              <div key={s.label} className="flex items-center justify-between p-3 rounded-lg transition-colors hover:scale-[1.01]" style={{ backgroundColor: s.bg }}>
                <span className="text-sm font-semibold" style={{ color: s.color }}>{s.label}</span>
                <span className="text-xl font-display font-extrabold" style={{ color: s.color }}>{s.count}</span>
              </div>
            ))}
          </div>
          <button onClick={() => navigate('/buyer/orders')} className="mt-4 w-full py-2 rounded-lg bg-brand-subtle text-brand-deep text-xs font-semibold hover:bg-brand-subtle/80 transition-colors">View All Orders</button>
        </div>
      </div>

      {/* Recent Orders + Supplier Network */}
      <div className="grid lg:grid-cols-2 gap-4 mb-5">
        <div className="rounded-xl border border-border bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-bold text-base text-foreground">Recent Orders</h3>
            <button onClick={() => navigate('/buyer/orders')} className="text-[11px] text-brand-primary font-semibold hover:underline">View All →</button>
          </div>
          <div className="space-y-2">
            {BUYER_ORDERS_OVERVIEW.map((o) => (
              <div key={o.id} className="flex items-center justify-between p-2.5 rounded-lg hover:bg-background-secondary/50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-brand-subtle flex items-center justify-center text-base">{o.items[0]?.crop === 'Tomato' ? '🍅' : o.items[0]?.crop === 'Onion' ? '🧅' : o.items[0]?.crop === 'Pomegranate' ? '🍎' : '🌾'}</div>
                  <div>
                    <div className="text-xs font-mono font-bold text-brand-deep">{o.id}</div>
                    <div className="text-[11px] text-foreground-secondary">{o.items.map((i) => `${i.crop} ${i.qty}KG`).join(', ')} · {o.seller}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-mono font-bold text-foreground">₹{o.totalAmount.toLocaleString()}</div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${o.status === 'DELIVERED' ? 'bg-green-50 text-green-700' : o.status === 'SHIPPED' ? 'bg-blue-50 text-blue-700' : o.status === 'CONFIRMED' ? 'bg-purple-50 text-purple-700' : 'bg-amber-50 text-amber-700'}`}>{o.status === 'CONFIRMED' ? 'Confirmed' : o.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-white p-5">
          <h3 className="font-display font-bold text-base text-foreground mb-3">Supplier Network</h3>
          <div className="flex items-center gap-3 mb-4">
            <div className="flex -space-x-2">
              {['AG', 'FR', 'NV', 'KP', 'SB'].map((mark, index) => (
                <span key={mark} className={`grid h-8 w-8 place-items-center rounded-full border-2 border-white text-[10px] font-extrabold text-white ${['bg-brand-deep', 'bg-brand-primary', 'bg-[#C7834A]', 'bg-[#557A65]', 'bg-[#6B4EAE]'][index]}`}>{mark}</span>
              ))}
            </div>
            <div>
              <div className="text-xs font-semibold text-foreground">5 verified partners</div>
              <div className="text-[10px] text-foreground-secondary">Farms, FPOs and cold-chain</div>
            </div>
          </div>
          <div className="space-y-2.5">
            {[
              { crop: 'Tomato', source: 'Santosh Patil', quality: 'A+', price: '₹2,750' },
              { crop: 'Onion', source: 'Maheshwari FPO', quality: 'A', price: '₹2,150' },
              { crop: 'Pomegranate', source: 'Vijay Thombre', quality: 'A+', price: '₹6,700' },
            ].map((s) => (
              <div key={s.source} className="flex items-center justify-between p-2.5 rounded-lg bg-background-secondary/40 hover:bg-background-secondary/70 transition-colors">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm">{s.crop === 'Tomato' ? '🍅' : s.crop === 'Onion' ? '🧅' : '🍎'}</span>
                  <div><div className="text-xs font-semibold text-foreground">{s.source}</div><div className="text-[10px] text-foreground-secondary">{s.crop}</div></div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-mono font-bold text-foreground">{s.price}/Qtl</div>
                  <span className="text-[10px] text-green-600 font-semibold">Grade {s.quality}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Supply Chain Photo Card */}
      <div className="rounded-xl border border-border bg-white overflow-hidden mb-5">
        <div className="h-36 relative overflow-hidden">
          <img src="https://images.unsplash.com/photo-1578662996442-48f60103fc96?auto=format&fit=crop&w=1200&q=80" alt="Supply chain" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-5 text-white">
            <div className="text-sm font-semibold">Cold Chain Network</div>
            <div className="text-[11px] text-white/70">Maharashtra · 3 hubs active</div>
          </div>
        </div>
        <div className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5"><TruckIcon className="w-3.5 h-3.5 text-brand-primary" /><span className="text-xs text-foreground-secondary">Fleet: <span className="font-semibold text-green-600">12 vehicles</span></span></div>
            <div className="flex items-center gap-1.5"><Warehouse className="w-3.5 h-3.5 text-foreground-muted" /><span className="text-xs text-foreground-secondary">Cold storage: <span className="font-semibold text-green-600">Active</span></span></div>
            <div className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-foreground-muted" /><span className="text-xs text-foreground-secondary">Quality: <span className="font-semibold text-green-600">Verified</span></span></div>
          </div>
          <button onClick={() => navigate('/buyer/suppliers')} className="text-[11px] text-brand-primary font-semibold hover:underline">More Details →</button>
        </div>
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
