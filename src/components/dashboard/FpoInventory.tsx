import React, { useState, useMemo } from 'react';
import {
  Search, Filter, Package, AlertTriangle, TrendingUp, TrendingDown,
  ArrowUpDown, MapPin, Calendar, Eye, ChevronRight, X, Layers,
  Warehouse, ThermometerSun,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { useFpoInventory, useFpoInventoryMovement, type InventoryRow } from './fpoLive';

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  'In Stock': { label: 'In Stock', color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
  'Low Stock': { label: 'Low Stock', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
  'Reserved': { label: 'Reserved', color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' },
  'In Transit': { label: 'In Transit', color: 'text-violet-700', bg: 'bg-violet-50 border-violet-200' },
};

const FpoInventory: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedItem, setSelectedItem] = useState<InventoryRow | null>(null);

  // Stock on hand and reserved quantities come from the shared store, so they
  // move the moment a buyer places an order.
  const items = useFpoInventory();
  const movement = useFpoInventoryMovement();

  const filteredInventory = useMemo(() => {
    let result = items;
    if (statusFilter !== 'All') result = result.filter(i => i.status === statusFilter);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(i =>
        i.crop.toLowerCase().includes(q) ||
        i.batchNo.toLowerCase().includes(q) ||
        i.storageLocation.toLowerCase().includes(q)
      );
    }
    return result;
  }, [items, searchQuery, statusFilter]);

  const stats = useMemo(() => ({
    totalStock: items.reduce((s, i) => s + i.totalStock, 0),
    available: items.reduce((s, i) => s + i.available, 0),
    reserved: items.reduce((s, i) => s + i.reserved, 0),
    lowStock: items.filter(i => i.status === 'Low Stock').length,
  }), [items]);

  const cropSummary = useMemo(() => {
    const map = new Map<string, { total: number; available: number }>();
    items.forEach(i => {
      const existing = map.get(i.crop) || { total: 0, available: 0 };
      map.set(i.crop, { total: existing.total + i.totalStock, available: existing.available + i.available });
    });
    return Array.from(map.entries()).map(([crop, data]) => ({ crop, ...data }));
  }, [items]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Inventory Management</h2>
          <p className="text-sm text-foreground-secondary mt-1">Track stock levels, batches, and storage locations</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => alert('Opening add stock form...')} className="px-4 py-2.5 bg-white border border-border rounded-lg text-sm font-medium text-foreground hover:bg-background-secondary transition-colors shadow-sm">
            + Add Stock
          </button>
          <button onClick={() => alert('Generating inventory report...')} className="px-4 py-2.5 bg-brand-deep text-white rounded-lg text-sm font-medium hover:bg-brand-primary transition-colors shadow-sm">
            Export Report
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl p-4 border border-border/70 shadow-card">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-foreground-secondary">Total Stock</span>
            <Package className="w-4 h-4 text-brand-deep" />
          </div>
          <div className="text-xl font-bold text-foreground">{(stats.totalStock / 1000).toFixed(1)} T</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-emerald-200 shadow-card">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-emerald-600">Available</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold text-emerald-700">{(stats.available / 1000).toFixed(1)} T</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-blue-200 shadow-card">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-blue-600">Reserved</span>
            <Layers className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-xl font-bold text-blue-700">{(stats.reserved / 1000).toFixed(1)} T</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-amber-200 shadow-card">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-amber-600">Low Stock Alerts</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-amber-700">{stats.lowStock}</div>
        </div>
      </div>

      {/* Low Stock Alerts */}
      {items.filter(i => i.status === 'Low Stock').length > 0 && (
        <div className="space-y-2">
          {items.filter(i => i.status === 'Low Stock').map(item => (
            <div key={item.id} className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 flex items-center gap-3 text-sm">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="text-foreground"><strong>{item.crop}</strong> ({item.batchNo}) — Only {(item.available / 1000).toFixed(1)} T available</span>
              <button onClick={() => setSelectedItem(item)} className="ml-auto text-xs text-brand-deep font-medium hover:underline flex items-center gap-1">
                View <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Inventory Movement Chart */}
      <div className="bg-white rounded-2xl p-5 border border-border/70 shadow-card">
        <h3 className="font-bold text-foreground mb-4">Inventory Movement (Last 10 Days)</h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={movement} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, fontSize: 12 }} />
              <Bar dataKey="incoming" fill="#3F6B3F" radius={[4, 4, 0, 0]} name="Incoming (KG)" />
              <Bar dataKey="outgoing" fill="#9CCB45" radius={[4, 4, 0, 0]} name="Outgoing (KG)" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground-muted" />
          <input
            type="text"
            placeholder="Search by crop, batch, or location..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh"
        >
          <option value="All">All Status</option>
          <option value="In Stock">In Stock</option>
          <option value="Low Stock">Low Stock</option>
          <option value="Reserved">Reserved</option>
          <option value="In Transit">In Transit</option>
        </select>
        <button onClick={() => alert('Sort options')} className="h-10 px-4 rounded-xl border border-border bg-white text-sm font-medium text-foreground flex items-center gap-2 hover:border-brand-fresh">
          <ArrowUpDown className="w-4 h-4" /> Sort
        </button>
      </div>

      {/* Inventory Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredInventory.length === 0 ? (
          <div className="col-span-full text-center py-12 text-sm text-foreground-muted">
            <Package className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p>No inventory items found.</p>
          </div>
        ) : filteredInventory.map((item) => (
          <div key={item.id} className="bg-white rounded-2xl border border-border/70 shadow-card p-5 hover:shadow-lg transition-shadow">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="font-semibold text-foreground">{item.crop}</h3>
                <p className="text-xs text-foreground-secondary">{item.variety} · {item.batchNo}</p>
              </div>
              <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${STATUS_CONFIG[item.status].bg} ${STATUS_CONFIG[item.status].color}`}>
                {item.status}
              </span>
            </div>

            {/* Stock Bar */}
            <div className="mb-3">
              <div className="flex justify-between text-xs text-foreground-secondary mb-1">
                <span>Available: {(item.available / 1000).toFixed(1)} T</span>
                <span>Total: {(item.totalStock / 1000).toFixed(1)} T</span>
              </div>
              <div className="h-2 bg-[#EEF3E8] rounded-full overflow-hidden">
                <div className="h-full bg-brand-deep rounded-full" style={{ width: `${(item.available / item.totalStock) * 100}%` }} />
              </div>
            </div>

            {/* Details */}
            <div className="space-y-2 mb-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-foreground-secondary flex items-center gap-1"><Warehouse className="w-3.5 h-3.5" /> Storage</span>
                <span className="font-medium text-foreground">{item.storageLocation}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-foreground-secondary flex items-center gap-1"><ThermometerSun className="w-3.5 h-3.5" /> Type</span>
                <span className="font-medium text-foreground">{item.storageType}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-foreground-secondary flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Expiry</span>
                <span className="font-medium text-foreground">{item.expiryDate}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-foreground-secondary flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> Quality</span>
                <span className="font-medium text-brand-deep">{item.quality}</span>
              </div>
            </div>

            <button onClick={() => setSelectedItem(item)} className="w-full h-9 rounded-lg border border-border text-sm font-medium text-foreground hover:border-brand-fresh flex items-center justify-center gap-1">
              View Details <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>

      {/* Crop-wise Summary */}
      <div className="bg-white rounded-2xl p-5 border border-border/70 shadow-card">
        <h3 className="font-bold text-foreground mb-4">Crop-wise Stock Summary</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {cropSummary.map((c) => (
            <div key={c.crop} className="p-3 rounded-xl bg-[#F5F6EF] border border-border/40">
              <div className="text-sm font-medium text-foreground mb-1">{c.crop}</div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-foreground-secondary">Available</span>
                <span className="text-xs font-mono font-medium text-brand-deep">{(c.available / 1000).toFixed(1)} T</span>
              </div>
              <div className="h-1.5 bg-[#EEF3E8] rounded-full overflow-hidden mt-1">
                <div className="h-full bg-brand-deep rounded-full" style={{ width: `${(c.available / c.total) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Detail Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={() => setSelectedItem(null)}>
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-border flex justify-between items-center">
              <div>
                <h3 className="text-lg font-semibold text-foreground">{selectedItem.crop}</h3>
                <p className="text-sm text-foreground-secondary">{selectedItem.variety} · {selectedItem.batchNo}</p>
              </div>
              <button onClick={() => setSelectedItem(null)} className="w-8 h-8 rounded-full bg-[#F5F6EF] flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-2">
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${STATUS_CONFIG[selectedItem.status].bg} ${STATUS_CONFIG[selectedItem.status].color}`}>
                  {selectedItem.status}
                </span>
                <span className="text-xs text-foreground-secondary">Quality: {selectedItem.quality}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Total Stock</span><span className="font-medium text-foreground">{(selectedItem.totalStock / 1000).toFixed(1)} T</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Available</span><span className="font-medium text-emerald-600">{(selectedItem.available / 1000).toFixed(1)} T</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Reserved</span><span className="font-medium text-blue-600">{(selectedItem.reserved / 1000).toFixed(1)} T</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Storage</span><span className="font-medium text-foreground">{selectedItem.storageLocation}</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Intake Date</span><span className="font-medium text-foreground">{selectedItem.intakeDate}</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Expiry Date</span><span className="font-medium text-foreground">{selectedItem.expiryDate}</span></div>
              </div>
              <div>
                <div className="h-3 bg-[#EEF3E8] rounded-full overflow-hidden">
                  <div className="h-full bg-brand-deep rounded-full" style={{ width: `${(selectedItem.available / selectedItem.totalStock) * 100}%` }} />
                </div>
                <div className="flex justify-between mt-1 text-xs text-foreground-secondary">
                  <span>{Math.round((selectedItem.available / selectedItem.totalStock) * 100)}% available</span>
                  <span>{Math.round((selectedItem.reserved / selectedItem.totalStock) * 100)}% reserved</span>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => { alert('Reserve stock form opened'); setSelectedItem(null); }} className="flex-1 h-10 rounded-xl border border-border text-sm font-medium text-foreground hover:border-brand-fresh">Reserve Stock</button>
                <button onClick={() => { alert('Creating listing...'); setSelectedItem(null); }} className="flex-1 h-10 rounded-xl bg-brand-deep text-white text-sm font-medium hover:bg-brand-primary">Create Listing</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FpoInventory;
