import React, { useState, useMemo } from 'react';
import {
  Search, Filter, ChevronRight, X, Package, Truck, CheckCircle,
  Clock, AlertCircle, MapPin, IndianRupee, Calendar, Eye,
} from 'lucide-react';
import { FPO_ORDERS, type FpoOrder } from './fpoData';

type OrderTab = 'All' | 'New' | 'Confirmed' | 'Processing' | 'Ready' | 'In Transit' | 'Delivered' | 'Cancelled';

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  New: { label: 'New', color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' },
  Confirmed: { label: 'Confirmed', color: 'text-sky-700', bg: 'bg-sky-50 border-sky-200' },
  Processing: { label: 'Processing', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
  Ready: { label: 'Ready', color: 'text-violet-700', bg: 'bg-violet-50 border-violet-200' },
  'In Transit': { label: 'In Transit', color: 'text-indigo-700', bg: 'bg-indigo-50 border-indigo-200' },
  Delivered: { label: 'Delivered', color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
  Cancelled: { label: 'Cancelled', color: 'text-red-700', bg: 'bg-red-50 border-red-200' },
};

const FpoOrders: React.FC = () => {
  const [activeTab, setActiveTab] = useState<OrderTab>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<FpoOrder | null>(null);

  const filteredOrders = useMemo(() => {
    let result = FPO_ORDERS;
    if (activeTab !== 'All') result = result.filter(o => o.status === activeTab);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(o =>
        o.id.toLowerCase().includes(q) ||
        o.buyer.toLowerCase().includes(q) ||
        o.crop.toLowerCase().includes(q)
      );
    }
    return result;
  }, [activeTab, searchQuery]);

  const stats = useMemo(() => ({
    total: FPO_ORDERS.length,
    new: FPO_ORDERS.filter(o => o.status === 'New').length,
    processing: FPO_ORDERS.filter(o => ['Confirmed', 'Processing', 'Ready'].includes(o.status)).length,
    inTransit: FPO_ORDERS.filter(o => o.status === 'In Transit').length,
    delivered: FPO_ORDERS.filter(o => o.status === 'Delivered').length,
    totalValue: FPO_ORDERS.reduce((s, o) => s + o.amount, 0),
  }), []);

  const tabs: OrderTab[] = ['All', 'New', 'Confirmed', 'Processing', 'Ready', 'In Transit', 'Delivered', 'Cancelled'];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Order Management</h2>
          <p className="text-sm text-foreground-secondary mt-1">Track and manage all buyer orders</p>
        </div>
        <button onClick={() => alert('Creating new order...')} className="px-4 py-2.5 bg-brand-deep text-white rounded-lg text-sm font-medium hover:bg-brand-primary transition-colors shadow-sm">
          + New Order
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white rounded-xl p-4 border border-border/70 shadow-card">
          <div className="text-xs text-foreground-secondary mb-1">Total Orders</div>
          <div className="text-xl font-bold text-foreground">{stats.total}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-blue-200 shadow-card">
          <div className="text-xs text-blue-600 mb-1">New</div>
          <div className="text-xl font-bold text-blue-700">{stats.new}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-amber-200 shadow-card">
          <div className="text-xs text-amber-600 mb-1">Processing</div>
          <div className="text-xl font-bold text-amber-700">{stats.processing}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-indigo-200 shadow-card">
          <div className="text-xs text-indigo-600 mb-1">In Transit</div>
          <div className="text-xl font-bold text-indigo-700">{stats.inTransit}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-emerald-200 shadow-card">
          <div className="text-xs text-emerald-600 mb-1">Delivered</div>
          <div className="text-xl font-bold text-emerald-700">{stats.delivered}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-border/70 shadow-card">
          <div className="text-xs text-foreground-secondary mb-1">Total Value</div>
          <div className="text-xl font-bold text-foreground">₹{(stats.totalValue / 100000).toFixed(1)}L</div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground-muted" />
          <input
            type="text"
            placeholder="Search by order ID, buyer, or crop..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh"
          />
        </div>
        <button onClick={() => alert('Advanced filters')} className="h-10 px-4 rounded-xl border border-border bg-white text-sm font-medium text-foreground flex items-center gap-2 hover:border-brand-fresh">
          <Filter className="w-4 h-4" /> Filters
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => {
          const count = tab === 'All' ? FPO_ORDERS.length : FPO_ORDERS.filter(o => o.status === tab).length;
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
                activeTab === tab
                  ? 'bg-brand-deep text-white border-brand-deep'
                  : 'bg-white text-foreground-secondary border-border hover:border-brand-fresh'
              }`}
            >
              {tab} ({count})
            </button>
          );
        })}
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-2xl border border-border/70 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-background-secondary text-foreground-secondary text-xs uppercase tracking-wider border-b border-border/60">
                <th className="p-4 font-medium whitespace-nowrap">Order ID</th>
                <th className="p-4 font-medium whitespace-nowrap">Buyer</th>
                <th className="p-4 font-medium whitespace-nowrap">Crop</th>
                <th className="p-4 font-medium whitespace-nowrap">Quantity</th>
                <th className="p-4 font-medium whitespace-nowrap">Amount</th>
                <th className="p-4 font-medium whitespace-nowrap">Date</th>
                <th className="p-4 font-medium whitespace-nowrap">Status</th>
                <th className="p-4 font-medium whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-foreground-secondary">
              {filteredOrders.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-sm">No orders found.</td></tr>
              ) : filteredOrders.map((order) => (
                <tr key={order.id} className="hover:bg-background-secondary/50 transition-colors">
                  <td className="p-4 font-medium text-foreground whitespace-nowrap">{order.id}</td>
                  <td className="p-4 whitespace-nowrap">
                    <div>
                      <span className="text-sm text-foreground">{order.buyer}</span>
                      <span className="text-xs text-foreground-muted block">{order.buyerLocation}</span>
                    </div>
                  </td>
                  <td className="p-4 whitespace-nowrap">
                    <span className="text-sm text-foreground">{order.crop}</span>
                    <span className="text-xs text-foreground-muted block">{order.variety}</span>
                  </td>
                  <td className="p-4 whitespace-nowrap text-sm">{(order.quantity / 1000).toFixed(1)} T</td>
                  <td className="p-4 whitespace-nowrap text-sm font-mono">₹{(order.amount / 1000).toFixed(1)}K</td>
                  <td className="p-4 whitespace-nowrap text-sm">{order.orderDate}</td>
                  <td className="p-4">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${STATUS_CONFIG[order.status].bg} ${STATUS_CONFIG[order.status].color}`}>
                      {order.status}
                    </span>
                  </td>
                  <td className="p-4">
                    <button onClick={() => setSelectedOrder(order)} className="w-8 h-8 rounded-lg border border-border flex items-center justify-center hover:border-brand-fresh">
                      <Eye className="w-3.5 h-3.5 text-foreground-secondary" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={() => setSelectedOrder(null)}>
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-border flex justify-between items-center">
              <div>
                <h3 className="text-lg font-semibold text-foreground">{selectedOrder.id}</h3>
                <p className="text-sm text-foreground-secondary">{selectedOrder.buyer}</p>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="w-8 h-8 rounded-full bg-[#F5F6EF] flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              {/* Status Badge */}
              <div className="flex items-center gap-2">
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${STATUS_CONFIG[selectedOrder.status].bg} ${STATUS_CONFIG[selectedOrder.status].color}`}>
                  {selectedOrder.status}
                </span>
                <span className="text-xs text-foreground-secondary">Payment: {selectedOrder.paymentStatus}</span>
              </div>

              {/* Order Details */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Crop</span><span className="font-medium text-foreground">{selectedOrder.crop} ({selectedOrder.variety})</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Quantity</span><span className="font-medium text-foreground">{(selectedOrder.quantity / 1000).toFixed(1)} T</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Amount</span><span className="font-medium text-emerald-600">₹{selectedOrder.amount.toLocaleString()}</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Quality</span><span className="font-medium text-foreground">{selectedOrder.quality}</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Order Date</span><span className="font-medium text-foreground">{selectedOrder.orderDate}</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Delivery Date</span><span className="font-medium text-foreground">{selectedOrder.deliveryDate}</span></div>
              </div>

              {/* Timeline */}
              <div>
                <h4 className="text-sm font-semibold text-foreground mb-3">Order Timeline</h4>
                <div className="space-y-3">
                  {[
                    { label: 'Order Placed', date: selectedOrder.orderDate, done: true },
                    { label: 'Confirmed', date: selectedOrder.status !== 'New' ? selectedOrder.orderDate : '—', done: selectedOrder.status !== 'New' },
                    { label: 'Processing', date: ['Processing', 'Ready', 'In Transit', 'Delivered'].includes(selectedOrder.status) ? selectedOrder.orderDate : '—', done: ['Processing', 'Ready', 'In Transit', 'Delivered'].includes(selectedOrder.status) },
                    { label: 'Shipped', date: ['In Transit', 'Delivered'].includes(selectedOrder.status) ? selectedOrder.deliveryDate : '—', done: ['In Transit', 'Delivered'].includes(selectedOrder.status) },
                    { label: 'Delivered', date: selectedOrder.status === 'Delivered' ? selectedOrder.deliveryDate : '—', done: selectedOrder.status === 'Delivered' },
                  ].map((step, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center ${step.done ? 'bg-emerald-500 text-white' : 'bg-[#EEF3E8] text-foreground-muted'}`}>
                        {step.done ? <CheckCircle className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                      </div>
                      <div className="flex-1">
                        <span className={`text-sm ${step.done ? 'text-foreground font-medium' : 'text-foreground-muted'}`}>{step.label}</span>
                      </div>
                      <span className="text-xs text-foreground-secondary">{step.date}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Status Update Actions */}
              <div className="flex gap-2">
                {selectedOrder.status === 'New' && (
                  <button onClick={() => { alert('Order confirmed!'); setSelectedOrder(null); }} className="flex-1 h-10 rounded-xl bg-brand-deep text-white text-sm font-medium hover:bg-brand-primary">Confirm Order</button>
                )}
                {selectedOrder.status === 'Confirmed' && (
                  <button onClick={() => { alert('Order moved to processing!'); setSelectedOrder(null); }} className="flex-1 h-10 rounded-xl bg-brand-deep text-white text-sm font-medium hover:bg-brand-primary">Start Processing</button>
                )}
                {selectedOrder.status === 'Processing' && (
                  <button onClick={() => { alert('Order marked as ready!'); setSelectedOrder(null); }} className="flex-1 h-10 rounded-xl bg-brand-deep text-white text-sm font-medium hover:bg-brand-primary">Mark Ready</button>
                )}
                {selectedOrder.status === 'Ready' && (
                  <button onClick={() => { alert('Order dispatched!'); setSelectedOrder(null); }} className="flex-1 h-10 rounded-xl bg-brand-deep text-white text-sm font-medium hover:bg-brand-primary">Dispatch</button>
                )}
                {selectedOrder.status === 'In Transit' && (
                  <button onClick={() => { alert('Delivery confirmed!'); setSelectedOrder(null); }} className="flex-1 h-10 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700">Confirm Delivery</button>
                )}
                <button onClick={() => setSelectedOrder(null)} className="flex-1 h-10 rounded-xl border border-border text-sm font-medium text-foreground">Close</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FpoOrders;
