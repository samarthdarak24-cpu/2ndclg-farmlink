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

// Crop options for the Add-Produce form (kept in sync with marketplace listings).
const CROPS = ['Tomato', 'Onion', 'Wheat', 'Pomegranate', 'Potato', 'Chili', 'Cotton', 'Sugarcane', 'Gram', 'Turmeric'] as const;
import { db } from '../system/store';
import * as api from '../system/api';
import type { ProduceListing, Order, OrderStatus, Inventory, AggregationBatch } from '../system/types';

const tooltipStyle = { background: '#fff', border: '1px solid rgba(30,50,30,0.12)', borderRadius: 12, fontSize: 12 } as const;

function useRefresh() {
  const { version } = useSystem();
  return version;
}

// The farmer / FPO / buyer dashboards that used to live here were a second,
// fixture-driven copy of the real screens in DashboardPages.tsx. They were
// unreachable (no route pointed at them) and still carried hardcoded actor
// ids, so they were removed. Only AdminDashboard is routed from here.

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
