import React, { useState, useMemo } from 'react';
import { toast } from './ui';
import {
  Search, Filter, MapPin, Star, ShieldCheck, Award, Eye, X,
  ShoppingCart, MessageSquare, Phone, ChevronRight, Heart,
  Calendar, Package, CheckCircle, TrendingUp, SlidersHorizontal, Truck,
} from 'lucide-react';
import { QualityGrade } from './buyerData';

interface ProduceListing {
  id: string;
  crop: string;
  variety: string;
  fpoName: string;
  fpoLocation: string;
  quantity: number;
  unit: string;
  quality: string;
  pricePerUnit: number;
  harvestDate: string;
  deliveryAvailable: boolean;
  verified: boolean;
  image: string;
  distance: number;
  aiRecommended: boolean;
  highDemand: boolean;
  description: string;
}

const PRODUCE_LISTINGS: ProduceListing[] = [
  {
    id: 'PL-001',
    crop: 'Tomato',
    variety: 'Hybrid Roma',
    fpoName: 'Kulkarni Farmers Collective',
    fpoLocation: 'Nashik, Maharashtra',
    quantity: 5000,
    unit: 'KG',
    quality: 'A',
    pricePerUnit: 2750,
    harvestDate: '2026-08-24',
    deliveryAvailable: true,
    verified: true,
    image: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80',
    distance: 185,
    aiRecommended: true,
    highDemand: true,
    description: 'Premium quality Hybrid Roma tomatoes. Uniform color, firm texture, ideal for retail.',
  },
  {
    id: 'PL-002',
    crop: 'Onion',
    variety: 'Nashik Red',
    fpoName: 'Green Valley FPO',
    fpoLocation: 'Pune, Maharashtra',
    quantity: 8000,
    unit: 'KG',
    quality: 'A',
    pricePerUnit: 2050,
    harvestDate: '2026-08-20',
    deliveryAvailable: true,
    verified: true,
    image: 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=80',
    distance: 165,
    aiRecommended: true,
    highDemand: false,
    description: 'Bold, well-dried Nashik red onions. 45+ days storage life. Export quality.',
  },
  {
    id: 'PL-003',
    crop: 'Pomegranate',
    variety: 'Bhagwa',
    fpoName: 'Bhagwa Growers Association',
    fpoLocation: 'Solapur, Maharashtra',
    quantity: 2000,
    unit: 'KG',
    quality: 'A+',
    pricePerUnit: 6900,
    harvestDate: '2026-08-22',
    deliveryAvailable: true,
    verified: true,
    image: 'https://images.unsplash.com/photo-1541344999736-4a98982f3427?auto=format&fit=crop&w=600&q=80',
    distance: 380,
    aiRecommended: true,
    highDemand: true,
    description: 'Export-grade Bhagwa pomegranates. Deep red arils, 16+ TSS, GlobalGAP certified.',
  },
  {
    id: 'PL-004',
    crop: 'Potato',
    variety: 'Kufri Jyoti',
    fpoName: 'Maharashtra Potato Co-op',
    fpoLocation: 'Kolhapur, Maharashtra',
    quantity: 10000,
    unit: 'KG',
    quality: 'B',
    pricePerUnit: 1750,
    harvestDate: '2026-08-15',
    deliveryAvailable: true,
    verified: true,
    image: 'https://images.unsplash.com/photo-1518977676601-b53f82ber6a4?auto=format&fit=crop&w=600&q=80',
    distance: 320,
    aiRecommended: false,
    highDemand: false,
    description: 'Fresh Kufri Jyoti potatoes. Good for processing and retail. Competitive pricing.',
  },
  {
    id: 'PL-005',
    crop: 'Grapes',
    variety: 'Thompson Seedless',
    fpoName: 'Nashik Grape Growers',
    fpoLocation: 'Nashik, Maharashtra',
    quantity: 3000,
    unit: 'KG',
    quality: 'A+',
    pricePerUnit: 4300,
    harvestDate: '2026-08-20',
    deliveryAvailable: true,
    verified: true,
    image: 'https://images.unsplash.com/photo-1537640538966-79f369143f8f?auto=format&fit=crop&w=600&q=80',
    distance: 175,
    aiRecommended: true,
    highDemand: true,
    description: 'Premium Thompson Seedless grapes. Green-yellow, 18+ Brix, export certified.',
  },
  {
    id: 'PL-006',
    crop: 'Wheat',
    variety: 'Sharbati',
    fpoName: 'Nashik Agro Mart',
    fpoLocation: 'Nashik, Maharashtra',
    quantity: 15000,
    unit: 'KG',
    quality: 'A',
    pricePerUnit: 2520,
    harvestDate: '2026-04-20',
    deliveryAvailable: true,
    verified: true,
    image: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=600&q=80',
    distance: 185,
    aiRecommended: false,
    highDemand: false,
    description: 'Premium Sharbati wheat. Bold grains, high protein, moisture below 12%.',
  },
  {
    id: 'PL-007',
    crop: 'Tomato',
    variety: 'Desi',
    fpoName: 'Organic Farmers Collective',
    fpoLocation: 'Satara, Maharashtra',
    quantity: 3000,
    unit: 'KG',
    quality: 'A',
    pricePerUnit: 2400,
    harvestDate: '2026-08-25',
    deliveryAvailable: true,
    verified: true,
    image: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80',
    distance: 240,
    aiRecommended: true,
    highDemand: false,
    description: 'Organic desi tomatoes. NPOP certified. Intense flavor, perfect for processing.',
  },
  {
    id: 'PL-008',
    crop: 'Soybean',
    variety: 'JS-9304',
    fpoName: 'Vidarbha Soybean Co-op',
    fpoLocation: 'Nagpur, Maharashtra',
    quantity: 5000,
    unit: 'KG',
    quality: 'B',
    pricePerUnit: 4800,
    harvestDate: '2026-07-15',
    deliveryAvailable: true,
    verified: true,
    image: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=600&q=80',
    distance: 720,
    aiRecommended: false,
    highDemand: false,
    description: 'JS-9304 soybean. High oil content, suitable for oil extraction and animal feed.',
  },
];

const CROP_OPTIONS = ['All', 'Tomato', 'Onion', 'Pomegranate', 'Potato', 'Grapes', 'Wheat', 'Soybean'];
const LOCATION_OPTIONS = ['All', 'Nashik', 'Pune', 'Solapur', 'Kolhapur', 'Satara', 'Nagpur'];
const QUALITY_OPTIONS = ['All', 'A+', 'A', 'B'];

const BuyerMarketplace: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [cropFilter, setCropFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [qualityFilter, setQualityFilter] = useState('All');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 10000]);
  const [quantityFilter, setQuantityFilter] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'recommended' | 'nearby' | 'highDemand'>('all');
  const [selectedListing, setSelectedListing] = useState<ProduceListing | null>(null);
  const [compareList, setCompareList] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);

  const filteredListings = useMemo(() => {
    let result = PRODUCE_LISTINGS;

    if (activeTab === 'recommended') result = result.filter(l => l.aiRecommended);
    if (activeTab === 'nearby') result = result.filter(l => l.distance <= 200);
    if (activeTab === 'highDemand') result = result.filter(l => l.highDemand);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(l =>
        l.crop.toLowerCase().includes(q) ||
        l.variety.toLowerCase().includes(q) ||
        l.fpoName.toLowerCase().includes(q)
      );
    }

    if (cropFilter !== 'All') result = result.filter(l => l.crop === cropFilter);
    if (locationFilter !== 'All') result = result.filter(l => l.fpoLocation.includes(locationFilter));
    if (qualityFilter !== 'All') result = result.filter(l => l.quality === qualityFilter);
    if (verifiedOnly) result = result.filter(l => l.verified);
    result = result.filter(l => l.pricePerUnit >= priceRange[0] && l.pricePerUnit <= priceRange[1]);
    if (quantityFilter) result = result.filter(l => l.quantity >= Number(quantityFilter));

    return result;
  }, [searchQuery, cropFilter, locationFilter, qualityFilter, verifiedOnly, priceRange, quantityFilter, activeTab]);

  const toggleCompare = (id: string) => {
    setCompareList(prev => prev.includes(id) ? prev.filter(x => x !== id) : prev.length < 3 ? [...prev, id] : prev);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#18221C]">Source Verified Produce</h2>
          <p className="text-xs text-[#687268]">Browse quality-verified produce from FPOs across Maharashtra</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowFilters(!showFilters)} className="h-10 px-4 rounded-xl border border-[rgba(30,50,30,0.12)] bg-white text-sm font-medium text-[#18221C] hover:border-[#3F6B3F] flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4" /> Filters
          </button>
          {compareList.length > 0 && (
            <button onClick={() => toast.success(`Comparing ${compareList.length} listings`)} className="h-10 px-4 rounded-xl bg-[#3F6B3F] text-white text-sm font-medium hover:bg-[#2d5a3d] flex items-center gap-2">
              Compare ({compareList.length})
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          { key: 'all', label: 'All', count: PRODUCE_LISTINGS.length },
          { key: 'recommended', label: 'Recommended', count: PRODUCE_LISTINGS.filter(l => l.aiRecommended).length },
          { key: 'nearby', label: 'Nearby', count: PRODUCE_LISTINGS.filter(l => l.distance <= 200).length },
          { key: 'highDemand', label: 'High Demand', count: PRODUCE_LISTINGS.filter(l => l.highDemand).length },
        ].map((tab) => (
          <button key={tab.key} onClick={() => setActiveTab(tab.key as any)}
            className={`px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
              activeTab === tab.key ? 'bg-[#3F6B3F] text-white border-[#3F6B3F]' : 'bg-white text-[#687268] border-[rgba(30,50,30,0.12)] hover:border-[#3F6B3F]'
            }`}>
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A938A]" />
          <input type="text" placeholder="Search crop, variety, FPO..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 h-10 rounded-xl border border-[rgba(30,50,30,0.12)] bg-white text-sm focus:outline-none focus:border-[#3F6B3F]" />
        </div>
        <select value={cropFilter} onChange={(e) => setCropFilter(e.target.value)}
          className="h-10 px-3 rounded-xl border border-[rgba(30,50,30,0.12)] bg-white text-sm focus:outline-none focus:border-[#3F6B3F]">
          {CROP_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={locationFilter} onChange={(e) => setLocationFilter(e.target.value)}
          className="h-10 px-3 rounded-xl border border-[rgba(30,50,30,0.12)] bg-white text-sm focus:outline-none focus:border-[#3F6B3F]">
          {LOCATION_OPTIONS.map(l => <option key={l} value={l}>{l}</option>)}
        </select>
      </div>

      {/* Extended Filters */}
      {showFilters && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-xl bg-[#F5F6EF] border border-[rgba(30,50,30,0.08)]">
          <div>
            <label className="text-xs text-[#687268] block mb-1">Quality</label>
            <select value={qualityFilter} onChange={(e) => setQualityFilter(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[rgba(30,50,30,0.12)] bg-white text-sm focus:outline-none focus:border-[#3F6B3F]">
              {QUALITY_OPTIONS.map(q => <option key={q} value={q}>{q}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-[#687268] block mb-1">Min Quantity (kg)</label>
            <input type="number" value={quantityFilter} onChange={(e) => setQuantityFilter(e.target.value)} placeholder="0"
              className="w-full h-9 px-3 rounded-lg border border-[rgba(30,50,30,0.12)] bg-white text-sm focus:outline-none focus:border-[#3F6B3F]" />
          </div>
          <div>
            <label className="text-xs text-[#687268] block mb-1">Max Price (₹/q)</label>
            <input type="number" value={priceRange[1]} onChange={(e) => setPriceRange([0, Number(e.target.value)])} placeholder="10000"
              className="w-full h-9 px-3 rounded-lg border border-[rgba(30,50,30,0.12)] bg-white text-sm focus:outline-none focus:border-[#3F6B3F]" />
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="w-4 h-4 rounded border-[rgba(30,50,30,0.12)] text-[#3F6B3F] focus:ring-[#3F6B3F]" />
              <span className="text-sm text-[#18221C]">Verified Only</span>
            </label>
          </div>
        </div>
      )}

      {/* Produce Listings */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredListings.length === 0 ? (
          <div className="col-span-full text-center py-12 text-sm text-[#8A938A]">
            <Package className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p>No produce listings match your filters.</p>
            <button onClick={() => { setSearchQuery(''); setCropFilter('All'); setLocationFilter('All'); setQualityFilter('All'); setVerifiedOnly(false); }}
              className="mt-2 text-[#3F6B3F] text-xs font-medium hover:underline">Clear Filters</button>
          </div>
        ) : filteredListings.map((listing) => (
          <div key={listing.id} className="rounded-2xl border border-[rgba(30,50,30,0.12)] bg-white overflow-hidden hover:shadow-md transition-shadow group">
            <div className="h-40 bg-[#EEF3E8] relative overflow-hidden">
              <img src={listing.image} alt={listing.crop} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
              <div className="absolute top-2 left-2 flex gap-1.5">
                {listing.verified && (
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> Verified
                  </span>
                )}
                {listing.aiRecommended && (
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-violet-50 border border-violet-200 text-violet-700">
                    AI Pick
                  </span>
                )}
              </div>
              <div className="absolute top-2 right-2">
                <button onClick={() => toggleCompare(listing.id)}
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                    compareList.includes(listing.id) ? 'bg-[#3F6B3F] text-white' : 'bg-white/90 text-[#687268] hover:text-[#3F6B3F]'
                  }`}>
                  <Heart className="w-3.5 h-3.5" fill={compareList.includes(listing.id) ? 'currentColor' : 'none'} />
                </button>
              </div>
            </div>
            <div className="p-4">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-semibold text-[#18221C]">{listing.crop}</h3>
                <span className="text-xs font-mono text-[#3F6B3F] bg-[#EEF3E8] px-1.5 py-0.5 rounded">{listing.quality} Grade</span>
              </div>
              <p className="text-xs text-[#687268] mb-2">{listing.variety}</p>
              <p className="text-xs text-[#687268] mb-3 flex items-center gap-1">
                <MapPin className="w-3 h-3" /> {listing.fpoName} · {listing.distance} km
              </p>

              <div className="grid grid-cols-2 gap-2 mb-3">
                <div>
                  <span className="text-[10px] text-[#8A938A] block">Available</span>
                  <span className="text-xs font-mono font-medium text-[#18221C]">{(listing.quantity / 1000).toFixed(1)} T</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#8A938A] block">Harvest</span>
                  <span className="text-xs font-mono font-medium text-[#18221C]">{listing.harvestDate}</span>
                </div>
              </div>

              <div className="flex items-center justify-between mb-3 p-2 rounded-lg bg-[#F5F6EF]">
                <span className="text-lg font-bold font-mono text-[#3F6B3F]">₹{listing.pricePerUnit.toLocaleString()}/q</span>
                {listing.deliveryAvailable && (
                  <span className="text-[10px] text-emerald-600 flex items-center gap-0.5"><Truck className="w-3 h-3" /> Delivery</span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button onClick={() => setSelectedListing(listing)} className="flex-1 h-8 rounded-lg bg-[#3F6B3F] text-white text-xs font-medium hover:bg-[#2d5a3d] flex items-center justify-center gap-1">
                  <Eye className="w-3 h-3" /> View
                </button>
                <button onClick={() => toast.success(`Requesting quote from ${listing.fpoName}...`)} className="h-8 px-3 rounded-lg border border-[rgba(30,50,30,0.12)] flex items-center justify-center hover:border-[#3F6B3F]">
                  <MessageSquare className="w-3.5 h-3.5 text-[#687268]" />
                </button>
                <button onClick={() => toast.success(`Placing order with ${listing.fpoName}...`)} className="h-8 px-3 rounded-lg border border-[rgba(30,50,30,0.12)] flex items-center justify-center hover:border-[#3F6B3F]">
                  <ShoppingCart className="w-3.5 h-3.5 text-[#687268]" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Listing Detail Modal */}
      {selectedListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={() => setSelectedListing(null)}>
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="h-48 bg-[#EEF3E8] relative overflow-hidden">
              <img src={selectedListing.image} alt={selectedListing.crop} className="w-full h-full object-cover" />
              <button onClick={() => setSelectedListing(null)} className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 flex items-center justify-center"><X className="w-4 h-4" /></button>
              {selectedListing.verified && (
                <div className="absolute bottom-3 left-3">
                  <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Verified Quality
                  </span>
                </div>
              )}
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-[#18221C]">{selectedListing.crop}</h3>
                  <p className="text-sm text-[#687268]">{selectedListing.variety}</p>
                </div>
                <span className="text-xs font-mono text-[#3F6B3F] bg-[#EEF3E8] px-2 py-1 rounded">{selectedListing.quality} Grade</span>
              </div>

              <p className="text-sm text-[#687268]">{selectedListing.description}</p>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-[#687268] block">FPO</span><span className="font-medium text-[#18221C]">{selectedListing.fpoName}</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-[#687268] block">Location</span><span className="font-medium text-[#18221C]">{selectedListing.fpoLocation}</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-[#687268] block">Quantity</span><span className="font-mono font-medium text-[#18221C]">{(selectedListing.quantity / 1000).toFixed(1)} T</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-[#687268] block">Harvest Date</span><span className="font-mono font-medium text-[#18221C]">{selectedListing.harvestDate}</span></div>
              </div>

              <div className="rounded-xl bg-[#EEF3E8] p-3 flex items-center justify-between">
                <div>
                  <span className="text-xs text-[#687268] block">Price per Quintal</span>
                  <span className="text-xl font-bold font-mono text-[#3F6B3F]">₹{selectedListing.pricePerUnit.toLocaleString()}</span>
                </div>
                <div className="text-right">
                  <span className="text-xs text-[#687268] block">Total Value</span>
                  <span className="text-sm font-mono font-medium text-[#18221C]">₹{((selectedListing.pricePerUnit * selectedListing.quantity) / 100).toLocaleString()}</span>
                </div>
              </div>

              <div className="flex gap-2">
                <button onClick={() => { toast.success(`Contacting ${selectedListing.fpoName}...`); setSelectedListing(null); }} className="flex-1 h-10 rounded-xl border border-[rgba(30,50,30,0.12)] text-sm font-medium text-[#18221C] hover:border-[#3F6B3F] flex items-center justify-center gap-2">
                  <Phone className="w-4 h-4" /> Contact FPO
                </button>
                <button onClick={() => { toast.success(`Requesting quote from ${selectedListing.fpoName}...`); setSelectedListing(null); }} className="flex-1 h-10 rounded-xl border border-[rgba(30,50,30,0.12)] text-sm font-medium text-[#18221C] hover:border-[#3F6B3F] flex items-center justify-center gap-2">
                  Request Quote
                </button>
                <button onClick={() => { toast.success(`Placing order with ${selectedListing.fpoName}...`); setSelectedListing(null); }} className="flex-1 h-10 rounded-xl bg-[#3F6B3F] text-white text-sm font-medium hover:bg-[#2d5a3d] flex items-center justify-center gap-2">
                  <ShoppingCart className="w-4 h-4" /> Place Order
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BuyerMarketplace;
