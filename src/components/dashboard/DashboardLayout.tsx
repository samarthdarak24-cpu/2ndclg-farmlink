import React, { useState, useEffect, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, ShoppingBag, Sprout, Package, FileText, BrainCircuit, TrendingUp,
  BadgeDollarSign, QrCode, CreditCard, Landmark, MessageSquare, Settings, Users,
  Layers, Boxes, Truck, BarChart3, Bell, Search, LogOut, ChevronRight,
  Shield, TrendingDown, MapPin, Sun, CheckCircle, BellOff, X
} from 'lucide-react';
import { useSystem } from '../../system/SystemContext';
import { httpFarmer } from '../../system/http';
import { db, emit } from '../../system/store';

const navByRole: Record<string, { label: string; icon: React.ElementType; to: string }[]> = {
  farmer: [
    { label: 'Dashboard', icon: LayoutDashboard, to: '/farmer/dashboard' },
    { label: 'Marketplace', icon: ShoppingBag, to: '/farmer/marketplace' },
    { label: 'My Farm', icon: Sprout, to: '/farmer/farm' },
    { label: 'Produce', icon: Package, to: '/farmer/produce' },
    { label: 'Orders', icon: FileText, to: '/farmer/orders' },
    { label: 'AI Insights', icon: BrainCircuit, to: '/farmer/ai-insights' },
    { label: 'Demand Forecast', icon: TrendingUp, to: '/farmer/demand' },
    { label: 'Live Mandi', icon: TrendingDown, to: '/farmer/price' },
    { label: 'Quality Check', icon: Shield, to: '/farmer/quality' },
    { label: 'Traceability', icon: QrCode, to: '/farmer/traceability' },
    { label: 'Blockchain', icon: Shield, to: '/farmer/blockchain' },
    { label: 'Payments', icon: CreditCard, to: '/farmer/payments' },
    { label: 'Schemes', icon: Landmark, to: '/farmer/schemes' },
    { label: 'AI Assistant', icon: MessageSquare, to: '/farmer/assistant' },
    { label: 'Settings', icon: Settings, to: '/farmer/settings' },
  ],
  fpo: [
    { label: 'Dashboard', icon: LayoutDashboard, to: '/fpo/dashboard' },
    { label: 'Farmers', icon: Users, to: '/fpo/farmers' },
    { label: 'Produce', icon: Package, to: '/fpo/produce' },
    { label: 'Aggregation', icon: Layers, to: '/fpo/aggregation' },
    { label: 'Inventory', icon: Boxes, to: '/fpo/inventory' },
    { label: 'Orders', icon: FileText, to: '/fpo/orders' },
    { label: 'Buyers', icon: ShoppingBag, to: '/fpo/buyers' },
    { label: 'Procurement', icon: TrendingUp, to: '/fpo/procurement' },
    { label: 'Logistics', icon: Truck, to: '/fpo/logistics' },
    { label: 'Analytics', icon: BarChart3, to: '/fpo/analytics' },
    { label: 'Blockchain', icon: Shield, to: '/fpo/blockchain' },
  ],
  buyer: [
    { label: 'Dashboard', icon: LayoutDashboard, to: '/buyer/dashboard' },
    { label: 'Marketplace', icon: ShoppingBag, to: '/buyer/marketplace' },
    { label: 'Orders', icon: FileText, to: '/buyer/orders' },
    { label: 'Suppliers', icon: Users, to: '/buyer/suppliers' },
    { label: 'Bulk Procurement', icon: Layers, to: '/buyer/bulk-procurement' },
    { label: 'Recurring Orders', icon: Package, to: '/buyer/recurring-orders' },
    { label: 'AI Recommendations', icon: BrainCircuit, to: '/buyer/ai-recommendations' },
    { label: 'Traceability', icon: QrCode, to: '/buyer/traceability' },
    { label: 'Live Mandi', icon: TrendingDown, to: '/buyer/mandi' },
    { label: 'Blockchain', icon: Shield, to: '/buyer/blockchain' },
  ],
  admin: [
    { label: 'Dashboard', icon: LayoutDashboard, to: '/admin/dashboard' },
    { label: 'Users', icon: Users, to: '/admin/users' },
    { label: 'Farmers', icon: Sprout, to: '/admin/farmers' },
    { label: 'FPOs', icon: Layers, to: '/admin/fpos' },
    { label: 'Buyers', icon: ShoppingBag, to: '/admin/buyers' },
    { label: 'Produce', icon: Package, to: '/admin/produce' },
    { label: 'Orders', icon: FileText, to: '/admin/orders' },
    { label: 'Payments', icon: CreditCard, to: '/admin/payments' },
    { label: 'Verification', icon: BadgeDollarSign, to: '/admin/verification' },
    { label: 'Reports', icon: BarChart3, to: '/admin/reports' },
    { label: 'Schemes', icon: Landmark, to: '/admin/schemes' },
    { label: 'Analytics', icon: BarChart3, to: '/admin/analytics' },
    { label: 'Live Mandi', icon: TrendingDown, to: '/admin/mandi' },
    { label: 'Blockchain', icon: Shield, to: '/admin/blockchain' },
  ],
};

const roleLabel: Record<string, string> = {
  farmer: 'Farmer', fpo: 'FPO', buyer: 'Buyer', admin: 'Admin',
};

export const DashboardLayout: React.FC<{ role: string; children: React.ReactNode }> = ({ role, children }) => {
  const nav = navByRole[role] || navByRole.farmer;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { version: storeVersion } = useSystem();

  // Live state for Search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{ category: string; label: string; to: string }[]>([]);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);

  // Notifications — derived via useMemo to avoid useLive+filter infinite loop
  const notifications = useMemo(
    () => db.notifications.filter(n => n.userId === 'U-F102'),
    [storeVersion]
  );
  const unreadCount = notifications.filter(n => !n.read).length;
  const [showNotifications, setShowNotifications] = useState(false);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const q = searchQuery.toLowerCase();
    const results: { category: string; label: string; to: string }[] = [];

    // Search produce
    db.produce.forEach(p => {
      if (p.cropName.toLowerCase().includes(q)) {
        results.push({ category: 'Produce', label: `${p.cropName} (${p.availableQuantity} KG available)`, to: '/farmer/produce' });
      }
    });

    // Search orders
    db.orders.forEach(o => {
      const cropName = o.items?.[0]?.produce?.cropName || 'Produce';
      if (o.id.toLowerCase().includes(q) || cropName.toLowerCase().includes(q)) {
        results.push({ category: 'Order', label: `Order #${o.id} - ${cropName}`, to: '/farmer/orders' });
      }
    });

    // Search Mandis
    db.marketPrices.forEach(m => {
      if (m.crop.toLowerCase().includes(q) || m.mandi.toLowerCase().includes(q)) {
        results.push({ category: 'Mandi', label: `${m.mandi} - ${m.crop} price`, to: '/farmer/price' });
      }
    });

    // Search Schemes
    db.governmentSchemes.forEach(s => {
      if (s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)) {
        results.push({ category: 'Scheme', label: s.name, to: '/farmer/schemes' });
      }
    });

    setSearchResults(results.slice(0, 5));
  }, [searchQuery]);

  const handleMarkAllNotificationsRead = () => {
    db.notifications.forEach(n => { if (n.userId === 'U-F102') n.read = true; });
    emit();
  };

  const handleMarkNotificationRead = (nId: string) => {
    const notif = db.notifications.find(n => n.id === nId);
    if (notif) {
      notif.read = true;
      emit();
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-brand-dark text-white/80 p-5 sticky top-0 h-screen">
        <Link to="/" className="flex items-center gap-2.5 px-2 mb-8">
          <span className="w-9 h-9 rounded-xl bg-white/10 grid place-items-center">
            <span className="w-4 h-4 rounded-sm bg-brand-fresh" />
          </span>
          <span className="font-display font-extrabold tracking-tight text-white">KisanNexus</span>
        </Link>

        <div className="px-2 mb-3 text-[10px] font-mono uppercase tracking-wider text-white/40">{roleLabel[role] || 'User'} Console</div>

        <nav className="flex-1 overflow-y-auto hide-scrollbar space-y-1 pr-1">
          {nav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all ${
                  active ? 'bg-brand-fresh/20 text-brand-fresh' : 'text-white/65 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
                {active && <ChevronRight className="w-3.5 h-3.5 ml-auto" />}
              </Link>
            );
          })}
        </nav>

        <Link to="/login" className="mt-4 flex items-center gap-2 px-3 py-2.5 rounded-xl text-[13px] text-white/65 hover:bg-white/5 hover:text-white transition-colors">
          <LogOut className="w-4 h-4" /> Logout
        </Link>
      </aside>

      {/* Main */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-background/85 backdrop-blur-xl border-b border-border px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 flex-1">
            <button onClick={() => setMobileOpen((v) => !v)} className="lg:hidden p-2 -ml-2 text-foreground-secondary">
              <span className="block w-5 h-0.5 bg-current mb-1" /><span className="block w-5 h-0.5 bg-current mb-1" /><span className="block w-5 h-0.5 bg-current" />
            </button>
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground-muted" />
              <input 
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSearchDropdown(true);
                }}
                onFocus={() => setShowSearchDropdown(true)}
                placeholder="Search crops, orders, suppliers..." 
                className="w-full h-10 pl-10 pr-4 rounded-full bg-white border border-border text-sm focus:outline-none focus:border-brand-fresh" 
              />
              
              {/* Search Dropdown */}
              {showSearchDropdown && searchQuery.trim() && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-border rounded-2xl shadow-xl z-50 overflow-hidden">
                  <div className="p-2 border-b border-border flex justify-between items-center bg-background-secondary">
                    <span className="text-[10px] font-bold text-foreground-secondary uppercase tracking-wider">Search Results</span>
                    <button onClick={() => setShowSearchDropdown(false)} className="text-foreground-secondary hover:text-foreground">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="max-h-60 overflow-y-auto">
                    {searchResults.length === 0 ? (
                      <div className="p-4 text-xs text-foreground-secondary text-center">No results found for "{searchQuery}"</div>
                    ) : (
                      searchResults.map((r, i) => (
                        <button
                          key={i}
                          onClick={() => {
                            navigate(r.to);
                            setShowSearchDropdown(false);
                            setSearchQuery('');
                          }}
                          className="w-full text-left px-4 py-2.5 hover:bg-brand-sage/10 flex items-center justify-between text-sm transition-colors border-b border-border/30 last:border-b-0"
                        >
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-brand-deep px-1.5 py-0.5 bg-brand-fresh/10 rounded mr-2">{r.category}</span>
                            <span className="text-foreground font-medium">{r.label}</span>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-foreground-secondary" />
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Location & Weather Indicator */}
            <div className="hidden md:flex items-center gap-2 text-xs font-semibold text-foreground-secondary bg-white border border-border px-3 py-1.5 rounded-full">
              <MapPin className="w-3.5 h-3.5 text-brand-deep" />
              <span>Pune, Maharashtra</span>
              <span className="text-border">|</span>
              <Sun className="w-3.5 h-3.5 text-amber-500" />
              <span>⛅ 28°C</span>
            </div>

            {/* Notifications Bell */}
            <div className="relative">
              <button 
                onClick={() => setShowNotifications(!showNotifications)}
                className="w-10 h-10 rounded-full bg-white border border-border grid place-items-center text-foreground-secondary hover:text-brand-deep relative transition-all active:scale-95"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-2 right-2.5 w-2.5 h-2.5 rounded-full bg-brand-fresh border border-white animate-pulse" />
                )}
              </button>

              {/* Notifications Dropdown */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-border rounded-2xl shadow-xl z-50 overflow-hidden">
                  <div className="p-3 border-b border-border flex justify-between items-center bg-background-secondary">
                    <span className="text-xs font-bold text-foreground">Notifications ({unreadCount})</span>
                    {unreadCount > 0 && (
                      <button onClick={handleMarkAllNotificationsRead} className="text-[10px] font-bold text-brand-deep hover:underline">
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-border/50">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-foreground-secondary flex flex-col items-center gap-2">
                        <BellOff className="w-6 h-6 opacity-30" />
                        <span>No notifications yet</span>
                      </div>
                    ) : (
                      notifications.map(n => (
                        <div 
                          key={n.id} 
                          className={`p-3 text-xs hover:bg-brand-sage/5 transition-colors cursor-pointer ${!n.read ? 'bg-brand-fresh/5 font-semibold' : ''}`}
                          onClick={() => handleMarkNotificationRead(n.id)}
                        >
                          <div className="flex justify-between items-start gap-1">
                            <p className="text-foreground leading-relaxed">{n.message}</p>
                            {!n.read && <span className="w-1.5 h-1.5 bg-brand-fresh rounded-full shrink-0 mt-1" />}
                          </div>
                          <span className="text-[9px] text-foreground-muted block mt-1.5">{n.createdAt}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Info with Demo Badge */}
            <div className="flex items-center gap-2.5 border-l border-border pl-4">
              <div className="text-right hidden sm:block">
                <div className="text-sm font-bold text-foreground leading-none">Samarth Patil</div>
                <div className="flex items-center gap-1 mt-1 justify-end">
                  <span className="bg-brand-fresh/15 text-brand-deep text-[9px] font-extrabold px-1.5 py-0.5 rounded border border-brand-fresh/30 leading-none">Demo Mode</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-full bg-brand-fresh/20 border border-brand-fresh/40 grid place-items-center text-brand-deep font-bold text-sm select-none shadow-inner">S</div>
            </div>
          </div>
        </header>

        {/* mobile nav */}
        {mobileOpen && (
          <div className="lg:hidden bg-brand-dark text-white p-4 space-y-1">
            {nav.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.to} to={item.to} onClick={() => setMobileOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white/70">
                  <Icon className="w-4 h-4" /> {item.label}
                </Link>
              );
            })}
          </div>
        )}

        <main className="flex-1 p-5 sm:p-8 max-w-[1400px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
