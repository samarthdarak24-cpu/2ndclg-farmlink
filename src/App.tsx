import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { SystemProvider } from './system/SystemContext';
import { InitialLoader } from './components/InitialLoader';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ProductDetailModal } from './components/ProductDetailModal';
import { QuoteRequestModal } from './components/QuoteRequestModal';
import { VoiceAssistant } from './components/VoiceAssistant/VoiceAssistant';
import { httpAuth } from './system/http';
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
import { ToastProvider } from './components/dashboard/ui';
import { DashboardPlaceholder, DemandForecastPage } from './pages/DashboardPlaceholder';
import { FarmerPages, FpoPages, BuyerPages, AdminPages } from './pages/DashboardPages';
import { AuthProvider } from './system/AuthContext';
import { AppModeProvider } from './system/AppModeContext';
import { LoginPage } from './pages/LoginPage';
import { whenReady } from './system/store';
import { syncOnce } from './system/backend-sync';
import { RoleRoute, type GuardRole } from './system/RouteGuards';
import {
  FpoLotsPage, FpoCertificatesPage, FpoRequirementsPage, FpoTraceabilityPage, FpoReportsPage,
  BuyerMatchesPage, BuyerBidsPage, BuyerEscrowPage, BuyerLogisticsPage,
  BuyerOrderDetailPage, BuyerRequirementDetailPage,
  AdminQualityPage, AdminTraceabilityPage, AdminAuditPage,
} from './pages/NewRoutes';

/** Lowercase URL prefix → the role the section belongs to. */
const SECTION_ROLE: Record<'farmer' | 'fpo' | 'buyer' | 'admin', GuardRole> = {
  farmer: 'FARMER', fpo: 'FPO', buyer: 'BUYER', admin: 'ADMIN',
};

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
    { seg: 'stock-hub', label: 'Stock Hub' }, { seg: 'lots', label: 'Aggregated Lots' },
    { seg: 'inventory', label: 'Inventory' },
    { seg: 'orders', label: 'Orders' }, { seg: 'buyers', label: 'Buyers' },
    { seg: 'marketplace', label: 'Marketplace' },
    { seg: 'requirements', label: 'Buyer Requirements' },
    { seg: 'quality', label: 'Quality' }, { seg: 'certificates', label: 'Certificates' },
    { seg: 'payments', label: 'Payments' }, { seg: 'logistics', label: 'Logistics' },
    { seg: 'traceability', label: 'Traceability' },
    { seg: 'analytics', label: 'Analytics' }, { seg: 'reports', label: 'Reports' },
    { seg: 'ai-insights', label: 'AI Insights' },
    { seg: 'schemes', label: 'Schemes' }, { seg: 'assistant', label: 'AI Assistant' },
    { seg: 'settings', label: 'Settings' },
    { seg: 'blockchain', label: 'Blockchain' },
  ],
  buyer: [
    { seg: 'marketplace', label: 'Marketplace' }, { seg: 'orders', label: 'Orders' },
    { seg: 'suppliers', label: 'Suppliers' }, { seg: 'procurement', label: 'Procurement Hub' },
    { seg: 'requirements', label: 'Requirements' }, { seg: 'matches', label: 'Supplier Matches' },
    { seg: 'bids', label: 'Supplier Bids' },
    { seg: 'quality', label: 'Quality' }, { seg: 'traceability', label: 'Traceability' },
    { seg: 'payments', label: 'Payments' }, { seg: 'escrow', label: 'Escrow' },
    { seg: 'logistics', label: 'Logistics' },
    { seg: 'analytics', label: 'Analytics' },
    { seg: 'ai-insights', label: 'AI Insights' }, { seg: 'schemes', label: 'Schemes' },
    { seg: 'assistant', label: 'AI Assistant' }, { seg: 'blockchain', label: 'Blockchain' },
    { seg: 'settings', label: 'Settings' },
  ],
  admin: [
    { seg: 'users', label: 'Users' }, { seg: 'farmers', label: 'Farmers' },
    { seg: 'fpos', label: 'FPOs' }, { seg: 'buyers', label: 'Buyers' },
    { seg: 'produce', label: 'Produce' }, { seg: 'orders', label: 'Orders' },
    { seg: 'payments', label: 'Payments' }, { seg: 'settlements', label: 'Settlements' },
    { seg: 'verification', label: 'Verification' },
    { seg: 'quality', label: 'Quality Analytics' },
    { seg: 'traceability', label: 'Traceability' }, { seg: 'audit', label: 'Audit Trail' },
    { seg: 'reports', label: 'Reports' }, { seg: 'schemes', label: 'Schemes' },
    { seg: 'analytics', label: 'Analytics' }, { seg: 'mandi', label: 'Live Mandi' },
    { seg: 'blockchain', label: 'Blockchain' }, { seg: 'settings', label: 'Settings' },
  ],
};

/**
 * Bridges the REST backend into the in-memory store the dashboards render from.
 *
 * Runs once the store has finished hydrating from IndexedDB, then re-runs on
 * every dashboard entry so a freshly logged-in role (and any mutations made in
 * another tab) are reflected. Failures are swallowed inside the sync module —
 * the seeded dataset stays in place when the backend is unreachable.
 */
const BackendSync: React.FC = () => {
  const { pathname } = useLocation();
  const isDashboard = /^\/(farmer|fpo|buyer|admin)(\/|$)/.test(pathname);

  useEffect(() => {
    let cancelled = false;
    whenReady
      .then(() => { if (!cancelled) return syncOnce(); })
      .catch(() => { /* store hydration failed — keep demo data */ });
    return () => { cancelled = true; };
  }, [isDashboard]);

  return null;
};

const ForgotPassword: React.FC = () => {
  const [identifier, setIdentifier] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [status, setStatus] = useState<{ kind: 'idle' | 'busy' | 'sent' | 'done' | 'error'; message: string }>({
    kind: 'idle',
    message: '',
  });

  const request = async () => {
    if (!identifier.trim()) {
      setStatus({ kind: 'error', message: 'Enter your registered mobile or email.' });
      return;
    }
    setStatus({ kind: 'busy', message: 'Sending…' });
    const res: any = await httpAuth.forgotPassword(identifier.trim());
    if (!res?.success) {
      setStatus({ kind: 'error', message: res?.error ?? 'Could not send the reset link.' });
      return;
    }
    const token = res.data?.resetToken ?? '';
    setResetToken(token);
    setStatus({
      kind: 'sent',
      message: token
        // No mail/SMS transport is configured, so the token comes back inline.
        ? 'Reset link ready. This demo has no mail service, so set your new password below.'
        : (res.data?.message ?? 'If that account exists, a reset link has been sent.'),
    });
  };

  const submitNewPassword = async () => {
    if (newPassword.length < 6) {
      setStatus({ kind: 'error', message: 'Use at least 6 characters.' });
      return;
    }
    setStatus({ kind: 'busy', message: 'Updating…' });
    const res: any = await httpAuth.resetPassword(resetToken, newPassword);
    if (!res?.success) {
      setStatus({ kind: 'error', message: res?.error ?? 'Could not update the password.' });
      return;
    }
    setStatus({ kind: 'done', message: res.data?.message ?? 'Password updated. You can sign in now.' });
  };

  const tone =
    status.kind === 'error' ? 'text-red-600' : status.kind === 'done' ? 'text-emerald-700' : 'text-foreground-secondary';

  return (
    <div className="min-h-screen bg-radial-sage flex items-center justify-center px-5 pt-20">
      <div className="glass-card rounded-3xl p-8 max-w-md w-full text-center">
        <h1 className="font-display font-bold text-2xl text-foreground">Reset Password</h1>
        <p className="text-sm text-foreground-secondary mt-2">
          Enter your registered mobile or email and we'll send a reset link.
        </p>

        {status.kind !== 'done' && !resetToken && (
          <>
            <input
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && request()}
              placeholder="Mobile or Email"
              className="mt-5 w-full h-12 px-4 rounded-xl bg-white border border-border focus:outline-none focus:border-brand-fresh"
            />
            <button
              onClick={request}
              disabled={status.kind === 'busy'}
              className="mt-4 w-full h-12 rounded-xl bg-brand-deep text-white font-semibold hover:bg-[#1c2e24] transition-colors disabled:opacity-60"
            >
              {status.kind === 'busy' ? 'Sending…' : 'Send Reset Link'}
            </button>
          </>
        )}

        {resetToken && status.kind !== 'done' && (
          <>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submitNewPassword()}
              placeholder="New password (6+ characters)"
              className="mt-5 w-full h-12 px-4 rounded-xl bg-white border border-border focus:outline-none focus:border-brand-fresh"
            />
            <button
              onClick={submitNewPassword}
              disabled={status.kind === 'busy'}
              className="mt-4 w-full h-12 rounded-xl bg-brand-deep text-white font-semibold hover:bg-[#1c2e24] transition-colors disabled:opacity-60"
            >
              {status.kind === 'busy' ? 'Updating…' : 'Set New Password'}
            </button>
          </>
        )}

        {status.message && <p className={`text-xs mt-3 ${tone}`}>{status.message}</p>}

        <a href="/login" className="inline-block text-xs font-medium text-brand-deep mt-5 hover:underline">
          Back to sign in
        </a>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  const [loaderComplete, setLoaderComplete] = useState(false);

  return (
    <ToastProvider>
      <AuthProvider>
        <AppModeProvider>
          <AppProvider>
            <Router>
              {!loaderComplete && <InitialLoader onComplete={() => setLoaderComplete(true)} />}
              {loaderComplete && (
                <SystemProvider>
                  <ScrollToTop />
                  <BackendSync />
                  <AppContent />
                </SystemProvider>
              )}
            </Router>
          </AppProvider>
        </AppModeProvider>
      </AuthProvider>
    </ToastProvider>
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
      lots: <FpoLotsPage />,
      orders: <FpoPages.Orders />, buyers: <FpoPages.Buyers />,
      analytics: <FpoPages.Analytics />,
      schemes: <FpoPages.Schemes />, assistant: <FpoPages.Assistant />,
      marketplace: <FpoPages.Marketplace />,
      inventory: <FpoPages.Inventory />,
      requirements: <FpoRequirementsPage />,
      quality: <FpoPages.Quality />,
      certificates: <FpoCertificatesPage />,
      payments: <FpoPages.Payments />,
      logistics: <FpoPages.Logistics />,
      traceability: <FpoTraceabilityPage />,
      reports: <FpoReportsPage />,
      'ai-insights': <FpoPages.AiInsights />,
      settings: <FpoPages.Settings />,
      blockchain: <FpoPages.Blockchain />,
    },
    buyer: {
      marketplace: <BuyerPages.Marketplace />, orders: <BuyerPages.Orders />, suppliers: <BuyerPages.Suppliers />,
      procurement: <BuyerPages.Procurement />,
      requirements: <BuyerPages.Requirements />,
      matches: <BuyerMatchesPage />,
      bids: <BuyerBidsPage />,
      quality: <BuyerPages.Quality />,
      payments: <BuyerPages.Payments />,
      escrow: <BuyerEscrowPage />,
      logistics: <BuyerLogisticsPage />,
      traceability: <BuyerPages.Traceability />,
      analytics: <BuyerAnalyticsDashboard />,
      'ai-insights': <BuyerPages.AiInsights />,
      schemes: <BuyerPages.Schemes />, assistant: <BuyerPages.Assistant />,
      settings: <BuyerPages.Settings />,
      blockchain: <BuyerPages.Blockchain />,
    },
    admin: {
      users: <AdminPages.Users />, farmers: <AdminPages.Farmers />,
      fpos: <AdminPages.Fpos />, buyers: <AdminPages.Buyers />,
      produce: <AdminPages.Produce />, orders: <AdminPages.Orders />,
      payments: <AdminPages.Payments />, settlements: <AdminPages.Settlements />,
      verification: <AdminPages.Verification />,
      quality: <AdminQualityPage />,
      traceability: <AdminTraceabilityPage />,
      audit: <AdminAuditPage />,
      reports: <AdminPages.Reports />, schemes: <AdminPages.Schemes />, analytics: <AdminPages.Analytics />,
      mandi: <AdminPages.MarketPrices />, blockchain: <AdminPages.Blockchain />,
      settings: <AdminPages.Settings />,
    },
  };
  const placeholderRoutes = (['farmer', 'fpo', 'buyer', 'admin'] as const).flatMap((role) =>
    subRoutes[role].map(({ seg, label }) => (
      <Route
        key={`${role}-${seg}`}
        path={`/${role}/${seg}`}
        element={
          <RoleRoute allow={SECTION_ROLE[role]}>
            {routeMap[role]?.[seg] ?? (role === 'farmer' && seg === 'demand' ? <DemandForecastPage /> : <DashboardPlaceholder role={role} title={label} />)}
          </RoleRoute>
        }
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

          <Route path="/farmer/dashboard" element={<RoleRoute allow="FARMER"><LiveFarmerDashboard /></RoleRoute>} />
          <Route path="/fpo/dashboard" element={<RoleRoute allow="FPO"><FpoAnalyticsDashboard /></RoleRoute>} />
          <Route path="/buyer/dashboard" element={<RoleRoute allow="BUYER"><BuyerAnalyticsDashboard /></RoleRoute>} />
          <Route path="/admin/dashboard" element={<RoleRoute allow="ADMIN"><AdminDashboard /></RoleRoute>} />

          {/* Detail routes (path params) — the generated single-segment routes below cannot express these. */}
          <Route path="/buyer/orders/:id" element={<RoleRoute allow="BUYER"><BuyerOrderDetailPage /></RoleRoute>} />
          <Route path="/buyer/requirements/:id" element={<RoleRoute allow="BUYER"><BuyerRequirementDetailPage /></RoleRoute>} />

          {/* Spec alias: /farmer/quality is the documented path; /farmer/quality-verify is kept for existing links. */}
          <Route path="/farmer/quality" element={<RoleRoute allow="FARMER"><FarmerPages.Quality /></RoleRoute>} />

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
      <VoiceAssistant />
    </div>
  );
};

export default App;
