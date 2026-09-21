import React, { useState, useMemo } from 'react';
import {
  Search, Filter, Plus, Users, MapPin, Phone, Award, Package,
  ChevronRight, X, Calendar, TrendingUp, Eye, Edit3, Wheat,
  Leaf, CheckCircle, Clock,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { useFpoFarmers, type MemberFarmerRow } from './fpoLive';

const FpoFarmers: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedFarmer, setSelectedFarmer] = useState<MemberFarmerRow | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showRecordCollection, setShowRecordCollection] = useState(false);

  // The member roster comes from the shared store (fpoFarmers -> farmers ->
  // users/farms/produce), so a farmer added or a collection recorded anywhere in
  // the app shows up here immediately.
  const farmers = useFpoFarmers();

  const filteredFarmers = useMemo(() => {
    let result = farmers;
    if (statusFilter !== 'All') result = result.filter(f => f.status === statusFilter);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(f =>
        f.name.toLowerCase().includes(q) ||
        f.village.toLowerCase().includes(q) ||
        f.crops.some(c => c.toLowerCase().includes(q))
      );
    }
    return result;
  }, [farmers, searchQuery, statusFilter]);

  const stats = useMemo(() => ({
    total: farmers.length,
    active: farmers.filter(f => f.status === 'Active').length,
    pending: farmers.filter(f => f.status === 'Pending').length,
    totalQuantity: farmers.reduce((s, f) => s + f.totalQuantity, 0),
  }), [farmers]);

  const topFarmers = [...farmers].sort((a, b) => b.totalQuantity - a.totalQuantity).slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Member Farmers</h2>
          <p className="text-sm text-foreground-secondary mt-1">Manage farmer profiles, collections, and contributions</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowRecordCollection(true)} className="px-4 py-2.5 bg-white border border-border rounded-lg text-sm font-medium text-foreground hover:bg-background-secondary transition-colors shadow-sm">
            Record Collection
          </button>
          <button onClick={() => setShowAddForm(true)} className="px-4 py-2.5 bg-brand-deep text-white rounded-lg text-sm font-medium hover:bg-brand-primary transition-colors shadow-sm flex items-center gap-2">
            <Plus className="w-4 h-4" /> Add Farmer
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl p-4 border border-border/70 shadow-card">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-foreground-secondary">Total Members</span>
            <Users className="w-4 h-4 text-brand-deep" />
          </div>
          <div className="text-xl font-bold text-foreground">{stats.total}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-emerald-200 shadow-card">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-emerald-600">Active</span>
            <CheckCircle className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold text-emerald-700">{stats.active}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-amber-200 shadow-card">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-amber-600">Pending</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-amber-700">{stats.pending}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-border/70 shadow-card">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-foreground-secondary">Total Collection</span>
            <Package className="w-4 h-4 text-foreground-muted" />
          </div>
          <div className="text-xl font-bold text-foreground">{(stats.totalQuantity / 1000).toFixed(1)} T</div>
        </div>
      </div>

      {/* Top Contributing Farmers Chart */}
      <div className="bg-white rounded-2xl p-5 border border-border/70 shadow-card">
        <h3 className="font-bold text-foreground mb-4">Top Contributing Farmers</h3>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={topFarmers.map(f => ({ name: f.name.split(' ')[0], quantity: f.totalQuantity / 1000 }))} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}T`} />
              <Tooltip contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, fontSize: 12 }}
                formatter={(v: any) => [`${v} T`, 'Quantity']} />
              <Bar dataKey="quantity" fill="#3F6B3F" radius={[6, 6, 0, 0]} />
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
            placeholder="Search by name, village, or crop..."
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
          <option value="Active">Active</option>
          <option value="Pending">Pending</option>
          <option value="Inactive">Inactive</option>
        </select>
        <button onClick={() => alert('Advanced filters')} className="h-10 px-4 rounded-xl border border-border bg-white text-sm font-medium text-foreground flex items-center gap-2 hover:border-brand-fresh">
          <Filter className="w-4 h-4" /> Filters
        </button>
      </div>

      {/* Farmers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredFarmers.length === 0 ? (
          <div className="col-span-full text-center py-12 text-sm text-foreground-muted">
            <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p>No farmers found.</p>
          </div>
        ) : filteredFarmers.map((farmer) => (
          <div key={farmer.id} className="bg-white rounded-2xl border border-border/70 shadow-card p-5 hover:shadow-lg transition-shadow">
            {/* Header */}
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-brand-fresh/20 grid place-items-center text-brand-deep font-bold text-sm">
                  {farmer.name.charAt(0)}
                </div>
                <div>
                  <h3 className="font-semibold text-foreground">{farmer.name}</h3>
                  <p className="text-xs text-foreground-secondary">{farmer.id}</p>
                </div>
              </div>
              <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                farmer.status === 'Active' ? 'bg-emerald-50 text-emerald-700' :
                farmer.status === 'Pending' ? 'bg-amber-50 text-amber-700' :
                'bg-gray-50 text-gray-600'
              }`}>
                {farmer.status}
              </span>
            </div>

            {/* Details */}
            <div className="space-y-2 mb-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-foreground-secondary flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> Village</span>
                <span className="font-medium text-foreground">{farmer.village}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-foreground-secondary flex items-center gap-1"><Package className="w-3.5 h-3.5" /> Quantity</span>
                <span className="font-medium text-brand-deep">{(farmer.totalQuantity / 1000).toFixed(1)} T</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-foreground-secondary flex items-center gap-1"><Award className="w-3.5 h-3.5" /> Quality</span>
                <span className="font-medium text-foreground">{farmer.quality}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-foreground-secondary flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Last Collection</span>
                <span className="font-medium text-foreground">{farmer.lastCollection}</span>
              </div>
            </div>

            {/* Crops */}
            <div className="flex flex-wrap gap-1 mb-4">
              {farmer.crops.map(crop => (
                <span key={crop} className="px-2 py-0.5 rounded-full bg-[#EEF3E8] text-[10px] font-medium text-brand-deep">
                  {crop}
                </span>
              ))}
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              <button onClick={() => setSelectedFarmer(farmer)} className="flex-1 h-9 rounded-lg border border-border text-sm font-medium text-foreground hover:border-brand-fresh flex items-center justify-center gap-1">
                <Eye className="w-3 h-3" /> View
              </button>
              <button onClick={() => { setSelectedFarmer(farmer); setShowRecordCollection(true); }} className="flex-1 h-9 rounded-lg bg-brand-deep text-white text-sm font-medium hover:bg-brand-primary flex items-center justify-center gap-1">
                <Plus className="w-3 h-3" /> Collect
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Farmer Detail Modal */}
      {selectedFarmer && !showRecordCollection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={() => setSelectedFarmer(null)}>
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-border flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-brand-fresh/20 grid place-items-center text-brand-deep font-bold text-lg">
                  {selectedFarmer.name.charAt(0)}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-foreground">{selectedFarmer.name}</h3>
                  <p className="text-sm text-foreground-secondary">{selectedFarmer.id} · {selectedFarmer.village}</p>
                </div>
              </div>
              <button onClick={() => setSelectedFarmer(null)} className="w-8 h-8 rounded-full bg-[#F5F6EF] flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Phone</span><span className="font-medium text-foreground">{selectedFarmer.phone}</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Land Area</span><span className="font-medium text-foreground">{selectedFarmer.landArea}</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Join Date</span><span className="font-medium text-foreground">{selectedFarmer.joinDate}</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Quality Grade</span><span className="font-medium text-brand-deep">{selectedFarmer.quality}</span></div>
              </div>
              <div>
                <span className="text-xs text-foreground-secondary block mb-2">Crops Supplied</span>
                <div className="flex flex-wrap gap-2">
                  {selectedFarmer.crops.map(crop => (
                    <span key={crop} className="px-3 py-1 rounded-full bg-[#EEF3E8] text-sm font-medium text-brand-deep flex items-center gap-1">
                      {crop === 'Wheat' ? <Wheat className="w-3.5 h-3.5" /> : <Leaf className="w-3.5 h-3.5" />}
                      {crop}
                    </span>
                  ))}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F6EF]">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-foreground-secondary">Total Contribution</span>
                  <span className="text-lg font-bold text-brand-deep">{(selectedFarmer.totalQuantity / 1000).toFixed(1)} T</span>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => { setSelectedFarmer(null); setShowRecordCollection(true); }} className="flex-1 h-10 rounded-xl bg-brand-deep text-white text-sm font-medium hover:bg-brand-primary">Record Collection</button>
                <button onClick={() => setSelectedFarmer(null)} className="flex-1 h-10 rounded-xl border border-border text-sm font-medium text-foreground">Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Farmer Modal */}
      {showAddForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={() => setShowAddForm(false)}>
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-border flex justify-between items-center">
              <h3 className="text-lg font-semibold text-foreground">Add New Farmer</h3>
              <button onClick={() => setShowAddForm(false)} className="w-8 h-8 rounded-full bg-[#F5F6EF] flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-foreground-secondary block mb-1">Full Name</label><input placeholder="Enter name" className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh" /></div>
                <div><label className="text-xs text-foreground-secondary block mb-1">Phone</label><input placeholder="+91 XXXXX XXXXX" className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh" /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-foreground-secondary block mb-1">Village</label><input placeholder="Village name" className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh" /></div>
                <div><label className="text-xs text-foreground-secondary block mb-1">Land Area</label><input placeholder="e.g. 5.5 acres" className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh" /></div>
              </div>
              <div>
                <label className="text-xs text-foreground-secondary block mb-1">Crops</label>
                <div className="flex flex-wrap gap-2">
                  {['Wheat', 'Tomato', 'Onion', 'Pomegranate', 'Grapes', 'Soybean', 'Potato'].map(crop => (
                    <button key={crop} className="px-3 py-1 rounded-full border border-border text-xs font-medium text-foreground hover:border-brand-fresh hover:bg-[#EEF3E8]">
                      {crop}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setShowAddForm(false)} className="flex-1 h-10 rounded-xl border border-border text-sm font-medium text-foreground">Cancel</button>
                <button onClick={() => { alert('Farmer added successfully!'); setShowAddForm(false); }} className="flex-1 h-10 rounded-xl bg-brand-deep text-white text-sm font-medium hover:bg-brand-primary">Add Farmer</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Record Collection Modal */}
      {showRecordCollection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={() => { setShowRecordCollection(false); setSelectedFarmer(null); }}>
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-border flex justify-between items-center">
              <h3 className="text-lg font-semibold text-foreground">Record Collection</h3>
              <button onClick={() => { setShowRecordCollection(false); setSelectedFarmer(null); }} className="w-8 h-8 rounded-full bg-[#F5F6EF] flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              {selectedFarmer && (
                <div className="p-3 rounded-xl bg-[#EEF3E8] text-sm text-brand-deep">
                  Collecting from: <strong>{selectedFarmer.name}</strong> ({selectedFarmer.village})
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-foreground-secondary block mb-1">Farmer</label>
                  <select className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh">
                    {farmers.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                </div>
                <div><label className="text-xs text-foreground-secondary block mb-1">Crop</label>
                  <select className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh">
                    <option>Wheat</option><option>Tomato</option><option>Onion</option><option>Pomegranate</option><option>Grapes</option><option>Soybean</option><option>Potato</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-foreground-secondary block mb-1">Quantity (KG)</label><input type="number" placeholder="500" className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh" /></div>
                <div><label className="text-xs text-foreground-secondary block mb-1">Quality Grade</label>
                  <select className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh">
                    <option>A+</option><option>A</option><option>B</option><option>C</option>
                  </select>
                </div>
              </div>
              <div><label className="text-xs text-foreground-secondary block mb-1">Notes</label><textarea placeholder="Any observations..." className="w-full h-16 px-3 py-2 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh resize-none" /></div>
              <div className="flex gap-2">
                <button onClick={() => { setShowRecordCollection(false); setSelectedFarmer(null); }} className="flex-1 h-10 rounded-xl border border-border text-sm font-medium text-foreground">Cancel</button>
                <button onClick={() => { alert('Collection recorded successfully!'); setShowRecordCollection(false); setSelectedFarmer(null); }} className="flex-1 h-10 rounded-xl bg-brand-deep text-white text-sm font-medium hover:bg-brand-primary">Record Collection</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FpoFarmers;
