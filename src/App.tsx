import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { SystemProvider } from './system/SystemContext';
import { InitialLoader } from './components/InitialLoader';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ProductDetailModal } from './components/ProductDetailModal';
import { QuoteRequestModal } from './components/QuoteRequestModal';
import { HomePage } from './pages/HomePage';
import { CompleteLoginPage } from './pages/CompleteLoginPage';
import { CompleteRegisterPage } from './pages/CompleteRegisterPage';
import {
  MarketplacePage, AIInsightsPage, HowItWorksPage, AboutPage,
  TraceabilityPage, FarmersPage, BuyersPage, FpoPage, ContactPage,
} from './pages/ContentPages';
import { AdminDashboard } from './pages/Dashboards';
import {
  FpoAnalyticsDashboard,
  BuyerAnalyticsDashboard,
} from './components/dashboard/analyticsConfigs';
import { LiveFarmerDashboard } from './components/dashboard/LiveFarmerDashboard';
import { DashboardPlaceholder, DemandForecastPage } from './pages/DashboardPlaceholder';
import { FarmerPages, FpoPages, BuyerPages, AdminPages } from './pages/DashboardPages';
import { AuthProvider } from './system/AuthContext';
import { AppModeProvider } from './system/AppModeContext';
import { LoginPage } from './pages/LoginPage';

const ScrollToTop: React.FC = () => {
  const { pathname, state } = useLocation();
  const [prevPathname, setPrevPathname] = useState(pathname);
  
  useEffect(() => {
    // Only scroll to top when pathname actually changes (not on initial render)
    if (pathname !== prevPathname) {
      // Don't scroll if the state has a scroll flag set to false
      if (state && (state as any).preserveScroll) {
        setPrevPathname(pathname);
        return;
      }
      
      // Use requestAnimationFrame to ensure DOM is ready
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: 'instant' });
      });
      
      setPrevPathname(pathname);
    }
  }, [pathname, state, prevPathname]);
  
  return null;
};

const subRoutes: Record<string, { seg: string; label: string }[]> = {
  farmer: [
    { seg: 'marketplace', label: 'Marketplace' }, { seg: 'farm', label: 'My Farm' },
    { seg: 'produce', label: 'Produce' }, { seg: 'orders', label: 'Orders' },
    { seg: 'logistics', label: 'Smart Logistics' }, { seg: 'ai-intelligence', label: 'AI Intelligence' },
    { seg: 'ai-insights', label: 'AI Insights' }, { seg: 'demand', label: 'Demand Forecast' },
    { seg: 'price', label: 'Price Prediction' }, { seg: 'quality-verify', label: 'Quality Verify' },
    { seg: 'traceability', label: 'Traceability' }, { seg: 'payments', label: 'Payments' },
    { seg: 'schemes', label: 'Schemes' }, { seg: 'assistant', label: 'AI Assistant' },
    { seg: 'settings', label: 'Settings' }, { seg: 'blockchain', label: 'Blockchain' },
  ],
  fpo: [
    { seg: 'farmers', label: 'Farmers' }, { seg: 'produce', label: 'Produce' },
    { seg: 'stock-hub', label: 'Stock Hub' }, { seg: 'inventory', label: 'Inventory' },
    { seg: 'orders', label: 'Orders' }, { seg: 'buyers', label: 'Buyers' },
    { seg: 'marketplace', label: 'Marketplace' }, { seg: 'quality', label: 'Quality' },
    { seg: 'payments', label: 'Payments' }, { seg: 'logistics', label: 'Logistics' },
    { seg: 'analytics', label: 'Analytics' }, { seg: 'ai-insights', label: 'AI Insights' },
    { seg: 'schemes', label: 'Schemes' }, { seg: 'assistant', label: 'AI Assistant' },
    { seg: 'blockchain', label: 'Blockchain' },
  ],
  buyer: [
    { seg: 'marketplace', label: 'Marketplace' }, { seg: 'orders', label: 'Orders' },
    { seg: 'suppliers', label: 'Suppliers' }, { seg: 'procurement', label: 'Procurement Hub' },
    { seg: 'requirements', label: 'Requirements' }, { seg: 'quality', label: 'Quality' },
    { seg: 'payments', label: 'Payments' }, { seg: 'traceability', label: 'Traceability' },
    { seg: 'ai-insights', label: 'AI Insights' }, { seg: 'schemes', label: 'Schemes' },
    { seg: 'assistant', label: 'AI Assistant' }, { seg: 'blockchain', label: 'Blockchain' },
  ],
  admin: [
    { seg: 'users', label: 'Users' }, { seg: 'farmers', label: 'Farmers' },
    { seg: 'fpos', label: 'FPOs' }, { seg: 'buyers', label: 'Buyers' },
    { seg: 'produce', label: 'Produce' }, { seg: 'orders', label: 'Orders' },
    { seg: 'payments', label: 'Payments' }, { seg: 'verification', label: 'Verification' },
    { seg: 'reports', label: 'Reports' }, { seg: 'schemes', label: 'Schemes' },
    { seg: 'analytics', label: 'Analytics' }, { seg: 'mandi', label: 'Live Mandi' },
    { seg: 'blockchain', label: 'Blockchain' },
  ],
};

const ForgotPassword: React.FC = () => (
  <div className="min-h-screen bg-radial-sage flex items-center justify-center px-5 pt-20">
    <div className="glass-card rounded-3xl p-8 max-w-md w-full text-center">
      <h1 className="font-display font-bold text-2xl text-foreground">Reset Password</h1>
      <p className="text-sm text-foreground-secondary mt-2">Enter your registered mobile or email and we'll send a reset link.</p>
      <input placeholder="Mobile or Email" className="mt-5 w-full h-12 px-4 rounded-xl bg-white border border-border focus:outline-none focus:border-brand-fresh" />
      <button className="mt-4 w-full h-12 rounded-xl bg-brand-deep text-white font-semibold hover:bg-[#1c2e24] transition-colors">
        Send Reset Link
      </button>
    </div>
  </div>
);

export const App: React.FC = () => {
  const [loaderComplete, setLoaderComplete] = useState(false);

  return (
    <AuthProvider>
      <AppModeProvider>
        <AppProvider>
          <Router>
            {!loaderComplete && <InitialLoader onComplete={() => setLoaderComplete(true)} />}
            {loaderComplete && (
              <SystemProvider>
                <ScrollToTop />
                <AppContent />
              </SystemProvider>
            )}
          </Router>
        </AppProvider>
      </AppModeProvider>
    </AuthProvider>
  );
};

export const AppContent: React.FC = () => {
  const location = useLocation();
  const hideChrome = /^\/(farmer|fpo|buyer|admin)(\/|$)/.test(location.pathname)
    || location.pathname.includes('/login')
    || location.pathname.includes('/register')
    || location.pathname.includes('/forgot-password');

  const routeMap: Record<string, Record<string, React.ReactNode>> = {
    farmer: {
      marketplace: <FarmerPages.Marketplace />,
      farm: <FarmerPages.Farm />, produce: <FarmerPages.Produce />, orders: <FarmerPages.Orders />,
      logistics: <FarmerPages.Logistics />, 'ai-intelligence': <FarmerPages.AIIntelligence />,
      'ai-insights': <FarmerPages.AIInsights />, demand: <FarmerPages.Demand />,
      price: <FarmerPages.Price />, 'quality-verify': <FarmerPages.Quality />,
      traceability: <FarmerPages.Traceability />, payments: <FarmerPages.Payments />,
      schemes: <FarmerPages.Schemes />, assistant: <FarmerPages.Assistant />,
      settings: <FarmerPages.Settings />,
      blockchain: <FarmerPages.Blockchain />,
    },
    fpo: {
      farmers: <FpoPages.Farmers />, produce: <FpoPages.Produce />,
      'stock-hub': <FpoPages.Aggregation />,
      orders: <FpoPages.Orders />, buyers: <FpoPages.Buyers />,
      analytics: <FpoPages.Analytics />,
      schemes: <FpoPages.Schemes />, assistant: <FpoPages.Assistant />,
      marketplace: <FpoPages.Marketplace />,
      inventory: <FpoPages.Inventory />,
      quality: <FpoPages.Quality />,
      payments: <FpoPages.Payments />,
      logistics: <FpoPages.Logistics />,
      'ai-insights': <FpoPages.AiInsights />,
      blockchain: <FpoPages.Blockchain />,
    },
    buyer: {
      marketplace: <BuyerPages.Marketplace />, orders: <BuyerPages.Orders />, suppliers: <BuyerPages.Suppliers />,
      procurement: <BuyerPages.Procurement />,
      requirements: <BuyerPages.Requirements />,
      quality: <BuyerPages.Quality />,
      payments: <BuyerPages.Payments />,
      traceability: <BuyerPages.Traceability />,
      'ai-insights': <BuyerPages.AiInsights />,
      schemes: <BuyerPages.Schemes />, assistant: <BuyerPages.Assistant />,
      blockchain: <BuyerPages.Blockchain />,
    },
    admin: {
      users: <AdminPages.Users />, farmers: <AdminPages.Farmers />,
      fpos: <AdminPages.Fpos />, buyers: <AdminPages.Buyers />,
      produce: <AdminPages.Produce />, orders: <AdminPages.Orders />,
      payments: <AdminPages.Payments />, verification: <AdminPages.Verification />,
      reports: <AdminPages.Reports />, schemes: <AdminPages.Schemes />, analytics: <AdminPages.Analytics />,
      mandi: <AdminPages.MarketPrices />, blockchain: <AdminPages.Blockchain />,
    },
  };
  const placeholderRoutes = (['farmer', 'fpo', 'buyer', 'admin'] as const).flatMap((role) =>
    subRoutes[role].map(({ seg, label }) => (
      <Route
        key={`${role}-${seg}`}
        path={`/${role}/${seg}`}
        element={routeMap[role]?.[seg] ?? (role === 'farmer' && seg === 'demand' ? <DemandForecastPage /> : <DashboardPlaceholder role={role} title={label} />)}
      />
    ))
  );

  return (
    <div className="relative min-h-screen bg-background text-foreground font-sans">
      {!hideChrome && <Navbar />}
      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/marketplace" element={<MarketplacePage />} />
          <Route path="/ai-insights" element={<AIInsightsPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/traceability" element={<TraceabilityPage />} />
          <Route path="/farmers" element={<FarmersPage />} />
          <Route path="/buyers" element={<BuyersPage />} />
          <Route path="/fpo" element={<FpoPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/login" element={<CompleteLoginPage />} />
          <Route path="/register" element={<CompleteRegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />

          <Route path="/farmer/dashboard" element={<LiveFarmerDashboard />} />
          <Route path="/fpo/dashboard" element={<FpoAnalyticsDashboard />} />
          <Route path="/buyer/dashboard" element={<BuyerAnalyticsDashboard />} />
          <Route path="/admin/dashboard" element={<AdminDashboard />} />

          {placeholderRoutes}

          <Route path="*" element={<HomePage />} />
        </Routes>
      </main>
      {!hideChrome && <Footer />}
      {!hideChrome && (
        <>
          <ProductDetailModal />
          <QuoteRequestModal />
        </>
      )}
    </div>
  );
};

export default App;
