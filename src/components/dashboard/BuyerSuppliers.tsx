import React, { useState, useMemo } from 'react';
import {
  Search, Star, MapPin, Phone, Mail, Heart, Eye, X,
  Award, Clock, Package, ChevronRight, TrendingUp, Users,
  MessageSquare, CheckCircle, Truck,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
} from 'recharts';
import { useBuyerSuppliers, type SupplierProfile } from './buyerLive';

const BuyerSuppliers: React.FC = () => {
  const { suppliers: baseSuppliers, performance } = useBuyerSuppliers();
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierProfile | null>(null);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  // Directory rows come from the shared store; "favorite" is a local UI flag.
  const suppliers = useMemo(
    () => baseSuppliers.map((s) => ({ ...s, favorite: favorites.has(s.id) })),
    [baseSuppliers, favorites],
  );

  const filteredSuppliers = useMemo(() => {
    let result = suppliers;
    if (showFavoritesOnly) result = result.filter(s => s.favorite);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(s =>
        s.name.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q) ||
        s.crops.some(c => c.toLowerCase().includes(q))
      );
    }
    return result;
  }, [suppliers, searchQuery, showFavoritesOnly]);

  const toggleFavorite = (id: string) => {
    setFavorites(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const stats = {
    total: suppliers.length,
    favorites: suppliers.filter(s => s.favorite).length,
    avgQuality: suppliers.length ? Math.round(suppliers.reduce((s, sup) => s + sup.qualityScore, 0) / suppliers.length) : 0,
    avgReliability: suppliers.length ? Math.round(suppliers.reduce((s, sup) => s + sup.reliabilityScore, 0) / suppliers.length) : 0,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[#18221C]">Supplier / FPO Directory</h2>
          <p className="text-xs text-[#687268]">Manage your network of verified FPO suppliers</p>
        </div>
        <button onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
          className={`h-10 px-4 rounded-xl text-sm font-medium flex items-center gap-2 transition-colors ${
            showFavoritesOnly ? 'bg-amber-50 border border-amber-200 text-amber-700' : 'border border-[rgba(30,50,30,0.12)] bg-white text-[#18221C] hover:border-[#3F6B3F]'
          }`}>
          <Star className="w-4 h-4" fill={showFavoritesOnly ? 'currentColor' : 'none'} /> Favorites
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[rgba(30,50,30,0.12)] bg-white p-4">
          <div className="text-xs text-[#687268] mb-1">Total Suppliers</div>
          <div className="text-lg font-bold text-[#18221C] font-mono">{stats.total}</div>
        </div>
        <div className="rounded-xl border border-[rgba(30,50,30,0.12)] bg-white p-4">
          <div className="text-xs text-[#687268] mb-1">Favorites</div>
          <div className="text-lg font-bold text-amber-600 font-mono">{stats.favorites}</div>
        </div>
        <div className="rounded-xl border border-[rgba(30,50,30,0.12)] bg-white p-4">
          <div className="text-xs text-[#687268] mb-1">Avg Quality</div>
          <div className="text-lg font-bold text-emerald-600 font-mono">{stats.avgQuality}%</div>
        </div>
        <div className="rounded-xl border border-[rgba(30,50,30,0.12)] bg-white p-4">
          <div className="text-xs text-[#687268] mb-1">Avg Reliability</div>
          <div className="text-lg font-bold text-[#3F6B3F] font-mono">{stats.avgReliability}%</div>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A938A] absolute" />
        <input type="text" placeholder="Search by name, location, or crop..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 h-10 rounded-xl border border-[rgba(30,50,30,0.12)] bg-white text-sm focus:outline-none focus:border-[#3F6B3F]" />
      </div>

      {/* Supplier Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredSuppliers.map((supplier) => (
          <div key={supplier.id} className="rounded-2xl border border-[rgba(30,50,30,0.12)] bg-white p-4 hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#EEF3E8] grid place-items-center text-[#3F6B3F] font-bold text-sm">
                  {supplier.name.charAt(0)}
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-[#18221C]">{supplier.name}</h4>
                  <p className="text-xs text-[#687268] flex items-center gap-1"><MapPin className="w-3 h-3" /> {supplier.location}</p>
                </div>
              </div>
              <button onClick={() => toggleFavorite(supplier.id)} className="p-1">
                <Star className={`w-4 h-4 ${supplier.favorite ? 'text-amber-500 fill-amber-500' : 'text-[#8A938A]'}`} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-3">
              <div className="text-center p-2 rounded-lg bg-[#F5F6EF]">
                <div className="text-xs text-[#8A938A]">Quality</div>
                <div className="text-sm font-bold text-emerald-600 font-mono">{supplier.qualityScore}%</div>
              </div>
              <div className="text-center p-2 rounded-lg bg-[#F5F6EF]">
                <div className="text-xs text-[#8A938A]">Reliability</div>
                <div className="text-sm font-bold text-[#3F6B3F] font-mono">{supplier.reliabilityScore}%</div>
              </div>
              <div className="text-center p-2 rounded-lg bg-[#F5F6EF]">
                <div className="text-xs text-[#8A938A]">Orders</div>
                <div className="text-sm font-bold text-[#18221C] font-mono">{supplier.completedOrders}</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1 mb-3">
              {supplier.crops.slice(0, 4).map(crop => (
                <span key={crop} className="text-[10px] px-2 py-0.5 rounded-full bg-[#EEF3E8] text-[#3F6B3F] font-medium">{crop}</span>
              ))}
              {supplier.crops.length > 4 && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F5F6EF] text-[#687268]">+{supplier.crops.length - 4}</span>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-[#687268] mb-3">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" /> {supplier.avgDeliveryTime ? `${supplier.avgDeliveryTime} days avg` : 'No deliveries yet'}
              </span>
              <span className="flex items-center gap-1"><Truck className="w-3 h-3" /> {supplier.distance ? `${supplier.distance} km` : supplier.state}</span>
            </div>

            <div className="flex gap-2">
              <button onClick={() => setSelectedSupplier(supplier)} className="flex-1 h-8 rounded-lg bg-[#3F6B3F] text-white text-xs font-medium hover:bg-[#2d5a3d] flex items-center justify-center gap-1">
                <Eye className="w-3 h-3" /> View
              </button>
              <button onClick={() => alert(`Contacting ${supplier.name}...`)} className="h-8 px-3 rounded-lg border border-[rgba(30,50,30,0.12)] flex items-center justify-center hover:border-[#3F6B3F]">
                <MessageSquare className="w-3.5 h-3.5 text-[#687268]" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {filteredSuppliers.length === 0 && (
        <div className="text-center py-12 text-sm text-[#8A938A]">
          <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
          <p>No suppliers found matching your criteria.</p>
        </div>
      )}

      {/* AI Recommendations */}
      <div className="rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 to-white p-5">
        <div className="flex items-center gap-2 mb-3">
          <TrendingUp className="w-4 h-4 text-violet-600" />
          <h3 className="text-sm font-semibold text-[#18221C]">AI Supplier Recommendations</h3>
        </div>
        <p className="text-xs text-[#687268] mb-3">Based on your procurement patterns, these FPOs match your quality and pricing requirements:</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {suppliers.filter(s => s.qualityScore >= 90 && !s.favorite).slice(0, 2).map(s => (
            <div key={s.id} className="flex items-center justify-between p-3 rounded-lg bg-white border border-violet-100">
              <div>
                <span className="text-sm font-medium text-[#18221C]">{s.name}</span>
                <span className="text-xs text-[#687268] ml-2">Quality: {s.qualityScore}%</span>
              </div>
              <button onClick={() => toggleFavorite(s.id)} className="text-xs text-violet-600 font-medium hover:underline">Add to Favorites</button>
            </div>
          ))}
        </div>
      </div>

      {/* Supplier Detail Modal */}
      {selectedSupplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={() => setSelectedSupplier(null)}>
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="h-32 bg-[#EEF3E8] relative overflow-hidden">
              {selectedSupplier.image ? (
                <img src={selectedSupplier.image} alt={selectedSupplier.name} className="w-full h-full object-cover" />
              ) : (
                <div className="grid h-full w-full place-items-center text-[#3F6B3F]">
                  <Users className="w-8 h-8 opacity-40" />
                </div>
              )}
              <button onClick={() => setSelectedSupplier(null)} className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-[#18221C]">{selectedSupplier.name}</h3>
                  <p className="text-sm text-[#687268] flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {selectedSupplier.location}</p>
                </div>
                <button onClick={() => toggleFavorite(selectedSupplier.id)} className="p-2">
                  <Star className={`w-5 h-5 ${selectedSupplier.favorite ? 'text-amber-500 fill-amber-500' : 'text-[#8A938A]'}`} />
                </button>
              </div>

              <p className="text-sm text-[#687268]">{selectedSupplier.description}</p>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-[#687268] block">Contact</span><span className="font-medium text-[#18221C]">{selectedSupplier.contactPerson}</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-[#687268] block">Phone</span><span className="font-mono text-[#18221C]">{selectedSupplier.phone}</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-[#687268] block">Partner Since</span><span className="font-mono text-[#18221C]">{selectedSupplier.since}</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-[#687268] block">Region</span><span className="font-mono text-[#18221C]">{selectedSupplier.state}</span></div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="text-center p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <Award className="w-4 h-4 text-emerald-600 mx-auto mb-1" />
                  <div className="text-lg font-bold text-emerald-700 font-mono">{selectedSupplier.qualityScore}%</div>
                  <div className="text-[10px] text-[#687268]">Quality</div>
                </div>
                <div className="text-center p-3 rounded-xl bg-blue-50 border border-blue-200">
                  <CheckCircle className="w-4 h-4 text-blue-600 mx-auto mb-1" />
                  <div className="text-lg font-bold text-blue-700 font-mono">{selectedSupplier.reliabilityScore}%</div>
                  <div className="text-[10px] text-[#687268]">Reliability</div>
                </div>
                <div className="text-center p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <Package className="w-4 h-4 text-amber-600 mx-auto mb-1" />
                  <div className="text-lg font-bold text-amber-700 font-mono">{selectedSupplier.completedOrders}</div>
                  <div className="text-[10px] text-[#687268]">Orders</div>
                </div>
              </div>

              {/* Performance Chart */}
              <div>
                <span className="text-xs font-medium text-[#687268] block mb-2">Performance Trend (6 months)</span>
                <div className="h-32">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={performance}>
                      <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#8A938A' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: '#8A938A' }} axisLine={false} tickLine={false} domain={[80, 100]} />
                      <Tooltip />
                      <Line type="monotone" dataKey="quality" stroke="#3F6B3F" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="delivery" stroke="#3b82f6" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="price" stroke="#f59e0b" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex gap-4 justify-center text-[10px]">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#3F6B3F]" /> Quality</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500" /> Delivery</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> Price</span>
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-[#687268] block mb-2">Crops Supplied</span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedSupplier.crops.map(crop => (
                    <span key={crop} className="text-xs px-3 py-1 rounded-full bg-[#EEF3E8] text-[#3F6B3F] font-medium">{crop}</span>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <button onClick={() => { alert(`Contacting ${selectedSupplier.name}...`); setSelectedSupplier(null); }} className="flex-1 h-10 rounded-xl border border-[rgba(30,50,30,0.12)] text-sm font-medium text-[#18221C] hover:border-[#3F6B3F] flex items-center justify-center gap-2">
                  <Phone className="w-4 h-4" /> Contact
                </button>
                <button onClick={() => { alert(`Creating RFQ for ${selectedSupplier.name}...`); setSelectedSupplier(null); }} className="flex-1 h-10 rounded-xl bg-[#3F6B3F] text-white text-sm font-medium hover:bg-[#2d5a3d] flex items-center justify-center gap-2">
                  Create RFQ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BuyerSuppliers;
