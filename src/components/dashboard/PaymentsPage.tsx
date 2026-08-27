import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import {
  Search, Filter, Download, CreditCard, Banknote, Wallet, TrendingUp,
  TrendingDown, ChevronRight, CheckCircle, Clock, AlertCircle, XCircle,
  RefreshCw, ArrowUpRight, ArrowDownRight, ShoppingCart, Shield, Lock,
  Truck, Eye, X, Calendar, ArrowRight,
} from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import { Loading } from '../ui/Loading';
import { ErrorState } from '../ui/ErrorState';

import {
  PAYMENTS, MONTHLY_EARNINGS, PAYMENT_METHODS, PAYMENT_ALERTS,
  EARNINGS_BREAKDOWN, generateChartData, PAYMENT_FLOW_STEPS,
  type Payment, type PaymentStatus,
} from './paymentsData';

type ChartPeriod = '7d' | '30d' | '3m' | '1y';
type StatusFilter = 'ALL' | PaymentStatus;
type DateFilter = 'today' | '7d' | '30d' | 'all';

const STATUS_CONFIG: Record<PaymentStatus, { label: string; color: string; bg: string }> = {
  PAID: { label: 'Paid', color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
  PENDING: { label: 'Pending', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
  ESCROW: { label: 'In Escrow', color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' },
  PROCESSING: { label: 'Processing', color: 'text-violet-700', bg: 'bg-violet-50 border-violet-200' },
  FAILED: { label: 'Failed', color: 'text-red-700', bg: 'bg-red-50 border-red-200' },
  REFUNDED: { label: 'Refunded', color: 'text-gray-600', bg: 'bg-gray-50 border-gray-200' },
};

const formatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const compactFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  maximumFractionDigits: 1,
});

const FlowIcon: React.FC<{ icon: string; active: boolean }> = ({ icon, active }) => {
  const icons: Record<string, React.ReactNode> = {
    ShoppingCart: <ShoppingCart className="w-4 h-4" />,
    Shield: <Shield className="w-4 h-4" />,
    Lock: <Lock className="w-4 h-4" />,
    Truck: <Truck className="w-4 h-4" />,
    CheckCircle: <CheckCircle className="w-4 h-4" />,
    Banknote: <Banknote className="w-4 h-4" />,
    Wallet: <Wallet className="w-4 h-4" />,
  };
  return (
    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${active ? 'bg-[#3F6B3F] text-white' : 'bg-[#E7ECE2] text-[#687268]'}`}>
      {icons[icon] || <CheckCircle className="w-4 h-4" />}
    </div>
  );
};

const SkeletonCard: React.FC = () => (
  <div className="rounded-2xl border border-[rgba(30,50,30,0.12)] bg-white p-5 animate-pulse">
    <div className="h-3 w-20 bg-[#E7ECE2] rounded mb-3" />
    <div className="h-7 w-32 bg-[#E7ECE2] rounded mb-2" />
    <div className="h-3 w-16 bg-[#E7ECE2] rounded" />
  </div>
);

export const PaymentsPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [chartPeriod, setChartPeriod] = useState<ChartPeriod>('30d');
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      await new Promise((r) => setTimeout(r, 600));
      setPayments(PAYMENTS);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadPayments(); }, [loadPayments]);

  const stats = useMemo(() => {
    const totalReceived = payments.filter((p) => p.status === 'PAID').reduce((s, p) => s + p.amount, 0);
    const pending = payments.filter((p) => p.status === 'PENDING' || p.status === 'PROCESSING');
    const pendingAmount = pending.reduce((s, p) => s + p.amount, 0);
    const escrow = payments.filter((p) => p.status === 'ESCROW').reduce((s, p) => s + p.amount, 0);
    const refunded = payments.filter((p) => p.status === 'REFUNDED').reduce((s, p) => s + p.amount, 0);
    const totalEarnings = totalReceived + pendingAmount + escrow;
    const prevMonthEarnings = 158000;
    const changePercent = prevMonthEarnings > 0 ? ((totalEarnings - prevMonthEarnings) / prevMonthEarnings) * 100 : 0;
    return { totalReceived, pendingAmount, escrow, refunded, totalEarnings, changePercent, pendingCount: pending.length };
  }, [payments]);

  const filteredPayments = useMemo(() => {
    let result = payments;

    if (statusFilter !== 'ALL') {
      result = result.filter((p) => p.status === statusFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter((p) =>
        p.transactionId.toLowerCase().includes(q) ||
        p.orderId.toLowerCase().includes(q) ||
        p.buyer.toLowerCase().includes(q) ||
        p.crop.toLowerCase().includes(q)
      );
    }

    if (dateFilter !== 'all') {
      const now = new Date();
      result = result.filter((p) => {
        const d = new Date(p.createdAt);
        const diff = (now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
        if (dateFilter === 'today') return diff < 1;
        if (dateFilter === '7d') return diff <= 7;
        if (dateFilter === '30d') return diff <= 30;
        return true;
      });
    }

    return result;
  }, [payments, statusFilter, searchQuery, dateFilter]);

  const chartData = useMemo(() => generateChartData(chartPeriod), [chartPeriod]);

  const openDetail = (payment: Payment) => {
    setSelectedPayment(payment);
    setShowDetail(true);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1,2,3,4].map((i) => <SkeletonCard key={i} />)}
        </div>
        <div className="rounded-2xl border border-[rgba(30,50,30,0.12)] bg-white p-5 animate-pulse h-64" />
        <div className="rounded-2xl border border-[rgba(30,50,30,0.12)] bg-white p-5 animate-pulse h-48" />
      </div>
    );
  }

  if (error) {
    return <ErrorState message="Payment information is temporarily unavailable." onRetry={loadPayments} />;
  }

  if (payments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <CreditCard className="w-10 h-10 text-[#8A938A] opacity-30" />
        <p className="text-[#687268] text-sm font-medium">No payments yet</p>
        <p className="text-[#8A938A] text-xs text-center max-w-xs">Your completed orders and payments will appear here.</p>
        <button onClick={() => (window.location.href = '/farmer/marketplace')} className="mt-2 h-9 px-4 rounded-xl bg-[#3F6B3F] text-white text-sm font-medium hover:bg-[#2d5a3d]">
          Go to Marketplace
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Payment Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassCard className="p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#687268] uppercase tracking-wide">Total Earnings</span>
            <TrendingUp className="w-4 h-4 text-[#3F6B3F]" />
          </div>
          <div className="text-2xl font-bold text-[#18221C] font-mono">{compactFormatter.format(stats.totalEarnings)}</div>
          <div className="flex items-center gap-1 mt-1">
            {stats.changePercent >= 0 ? <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" /> : <ArrowDownRight className="w-3.5 h-3.5 text-red-500" />}
            <span className={`text-xs font-medium ${stats.changePercent >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
              {Math.abs(stats.changePercent).toFixed(1)}% this month
            </span>
          </div>
        </GlassCard>

        <GlassCard className="p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#687268] uppercase tracking-wide">Received</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-[#18221C] font-mono">{compactFormatter.format(stats.totalReceived)}</div>
          <span className="text-xs text-[#687268] mt-1">From {payments.filter((p) => p.status === 'PAID').length} payments</span>
        </GlassCard>

        <GlassCard className="p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#687268] uppercase tracking-wide">Pending</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-[#18221C] font-mono">{compactFormatter.format(stats.pendingAmount)}</div>
          <span className="text-xs text-[#687268] mt-1">{stats.pendingCount} payment{stats.pendingCount !== 1 ? 's' : ''}</span>
        </GlassCard>

        <GlassCard className="p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#687268] uppercase tracking-wide">In Escrow</span>
            <Shield className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-bold text-[#18221C] font-mono">{compactFormatter.format(stats.escrow)}</div>
          <span className="text-xs text-[#687268] mt-1">{payments.filter((p) => p.status === 'ESCROW').length} order(s)</span>
        </GlassCard>
      </div>

      {/* 2. Earnings Analytics */}
      <GlassCard className="p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-[#18221C]">Earnings Analytics</h3>
            <p className="text-xs text-[#687268]">Payment trends over time</p>
          </div>
          <div className="flex gap-1 bg-[#EEF3E8] rounded-xl p-1">
            {(['7d', '30d', '3m', '1y'] as ChartPeriod[]).map((p) => (
              <button key={p} onClick={() => setChartPeriod(p)}
                className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors ${chartPeriod === p ? 'bg-white text-[#18221C] shadow-sm' : 'text-[#687268] hover:text-[#18221C]'}`}>
                {p === '7d' ? '7 Days' : p === '30d' ? '30 Days' : p === '3m' ? '3 Months' : '1 Year'}
              </button>
            ))}
          </div>
        </div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="colorEarnings" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3F6B3F" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3F6B3F" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorPending" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#d97706" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#d97706" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(30,50,30,0.08)" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#8A938A' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#8A938A' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(value: number) => formatter.format(value)} />
              <Area type="monotone" dataKey="earnings" stroke="#3F6B3F" strokeWidth={2} fill="url(#colorEarnings)" />
              <Area type="monotone" dataKey="pending" stroke="#d97706" strokeWidth={1.5} fill="url(#colorPending)" strokeDasharray="4 4" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </GlassCard>

      {/* 3. Payment Flow */}
      <GlassCard className="p-5">
        <h3 className="text-base font-semibold text-[#18221C] mb-3">Payment Lifecycle</h3>
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          {PAYMENT_FLOW_STEPS.map((step, i) => (
            <React.Fragment key={i}>
              <div className="flex flex-col items-center gap-1 min-w-[70px]">
                <FlowIcon icon={step.icon} active={i < 4} />
                <span className="text-[10px] text-[#687268] text-center leading-tight">{step.label}</span>
              </div>
              {i < PAYMENT_FLOW_STEPS.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 text-[#8A938A] shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>
      </GlassCard>

      {/* 11. Payment Alerts */}
      {PAYMENT_ALERTS.length > 0 && (
        <div className="space-y-2">
          {PAYMENT_ALERTS.map((alert) => (
            <div key={alert.id} className={`rounded-xl border px-4 py-3 flex items-start gap-3 ${
              alert.type === 'success' ? 'bg-emerald-50 border-emerald-200' :
              alert.type === 'warning' ? 'bg-amber-50 border-amber-200' :
              'bg-blue-50 border-blue-200'
            }`}>
              {alert.type === 'success' ? <CheckCircle className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" /> :
               alert.type === 'warning' ? <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" /> :
               <Clock className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />}
              <span className="text-sm text-[#18221C]">{alert.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* 7. Earnings Breakdown + 8. Payment Methods + 9. Monthly Earnings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-[#18221C] mb-3">Earnings Breakdown</h3>
          <div className="space-y-2.5">
            <div className="flex justify-between text-sm"><span className="text-[#687268]">Gross Sales</span><span className="font-mono text-[#18221C]">{formatter.format(EARNINGS_BREAKDOWN.grossSales)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-[#687268]">Platform Fees</span><span className="font-mono text-red-600">-{formatter.format(EARNINGS_BREAKDOWN.platformFees)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-[#687268]">Other Charges</span><span className="font-mono text-red-600">-{formatter.format(EARNINGS_BREAKDOWN.otherCharges)}</span></div>
            <div className="border-t border-[rgba(30,50,30,0.1)] pt-2 flex justify-between text-sm font-semibold"><span className="text-[#18221C]">Net Earnings</span><span className="font-mono text-emerald-700">{formatter.format(EARNINGS_BREAKDOWN.netEarnings)}</span></div>
          </div>
        </GlassCard>

        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-[#18221C] mb-3">Payment Methods</h3>
          <div className="space-y-2.5">
            {PAYMENT_METHODS.map((pm, i) => (
              <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F5F6EF]">
                <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center border border-[rgba(30,50,30,0.08)]">
                  {pm.type === 'BANK_ACCOUNT' ? <Banknote className="w-4 h-4 text-[#3F6B3F]" /> : <Wallet className="w-4 h-4 text-[#3F6B3F]" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-medium text-[#18221C] truncate">{pm.identifier}</span>
                    {pm.primary && <span className="text-[9px] px-1.5 py-0.5 bg-[#9CCB45]/20 text-[#3F6B3F] rounded-full font-medium">Primary</span>}
                  </div>
                  <span className="text-xs text-[#687268]">{pm.type === 'BANK_ACCOUNT' ? 'Bank Account' : 'UPI'}</span>
                </div>
                {pm.verified && <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />}
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-[#18221C] mb-3">Monthly Earnings</h3>
          <div className="space-y-2">
            {MONTHLY_EARNINGS.slice(-4).map((m) => (
              <div key={m.month} className="flex items-center gap-3">
                <span className="text-xs text-[#687268] w-10">{m.month}</span>
                <div className="flex-1 h-2 bg-[#EEF3E8] rounded-full overflow-hidden">
                  <div className="h-full bg-[#3F6B3F] rounded-full" style={{ width: `${(m.earnings / 200000) * 100}%` }} />
                </div>
                <span className="text-xs font-mono text-[#18221C] w-14 text-right">₹{(m.earnings / 100000).toFixed(1)}L</span>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* 10. Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A938A]" />
          <input
            type="text"
            placeholder="Search by transaction, order, buyer, crop..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 h-10 rounded-xl border border-[rgba(30,50,30,0.12)] bg-white text-sm focus:outline-none focus:border-[#3F6B3F]"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="h-10 px-3 rounded-xl border border-[rgba(30,50,30,0.12)] bg-white text-sm focus:outline-none focus:border-[#3F6B3F]">
            <option value="ALL">All Status</option>
            <option value="PAID">Paid</option>
            <option value="PENDING">Pending</option>
            <option value="ESCROW">In Escrow</option>
            <option value="PROCESSING">Processing</option>
            <option value="REFUNDED">Refunded</option>
          </select>
          <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value as DateFilter)}
            className="h-10 px-3 rounded-xl border border-[rgba(30,50,30,0.12)] bg-white text-sm focus:outline-none focus:border-[#3F6B3F]">
            <option value="all">All Time</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
          {(searchQuery || statusFilter !== 'ALL' || dateFilter !== 'all') && (
            <button onClick={() => { setSearchQuery(''); setStatusFilter('ALL'); setDateFilter('all'); }}
              className="h-10 px-3 rounded-xl border border-[rgba(30,50,30,0.12)] bg-white text-sm text-[#687268] hover:text-[#18221C] flex items-center gap-1">
              <X className="w-3.5 h-3.5" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* 4. Pending Payments */}
      {filteredPayments.filter((p) => p.status === 'ESCROW' || p.status === 'PENDING' || p.status === 'PROCESSING').length > 0 && (
        <div>
          <h3 className="text-base font-semibold text-[#18221C] mb-3">Needs Attention</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredPayments.filter((p) => p.status === 'ESCROW' || p.status === 'PENDING' || p.status === 'PROCESSING').map((p) => (
              <div key={p.id} className={`rounded-2xl border p-4 ${STATUS_CONFIG[p.status].bg}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono text-[#687268]">{p.orderId}</span>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${STATUS_CONFIG[p.status].bg} ${STATUS_CONFIG[p.status].color}`}>
                    {STATUS_CONFIG[p.status].label}
                  </span>
                </div>
                <div className="text-sm font-medium text-[#18221C]">{p.buyer} · {p.buyerLocation}</div>
                <div className="text-xs text-[#687268] mt-0.5">{p.crop} · {p.quantity} kg</div>
                <div className="flex items-center justify-between mt-3">
                  <span className="text-lg font-bold font-mono text-[#18221C]">{formatter.format(p.amount)}</span>
                  <button onClick={() => openDetail(p)} className="text-xs text-[#3F6B3F] font-medium flex items-center gap-1 hover:underline">
                    View Details <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-xs text-[#687268] mt-1.5">
                  {p.status === 'ESCROW' ? `Expected release: ${p.expectedReleaseDate}` :
                   p.status === 'PROCESSING' ? 'Delivery in progress' :
                   'Awaiting order confirmation'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Recent Transactions */}
      <GlassCard className="p-0 overflow-hidden">
        <div className="p-5 border-b border-[rgba(30,50,30,0.08)]">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#18221C]">Recent Transactions</h3>
            <button className="text-xs text-[#3F6B3F] font-medium flex items-center gap-1 hover:underline">
              <Download className="w-3.5 h-3.5" /> Statement
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[rgba(30,50,30,0.08)] bg-[#FAFAF5]">
                <th className="text-left px-5 py-3 text-xs font-medium text-[#687268]">Transaction</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-[#687268]">Order</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-[#687268] hidden md:table-cell">Buyer</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-[#687268] hidden lg:table-cell">Crop</th>
                <th className="text-right px-5 py-3 text-xs font-medium text-[#687268]">Amount</th>
                <th className="text-center px-5 py-3 text-xs font-medium text-[#687268]">Status</th>
                <th className="text-center px-5 py-3 text-xs font-medium text-[#687268] hidden sm:table-cell">Method</th>
                <th className="text-right px-5 py-3 text-xs font-medium text-[#687268] hidden lg:table-cell">Date</th>
                <th className="text-center px-5 py-3 text-xs font-medium text-[#687268]"></th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.length === 0 ? (
                <tr><td colSpan={9} className="px-5 py-8 text-center text-sm text-[#8A938A]">No transactions match your filters.</td></tr>
              ) : filteredPayments.map((p) => (
                <tr key={p.id} className="border-b border-[rgba(30,50,30,0.05)] hover:bg-[#FAFAF5] transition-colors">
                  <td className="px-5 py-3 font-mono text-xs text-[#18221C]">{p.transactionId}</td>
                  <td className="px-5 py-3 text-[#18221C]">{p.orderId}</td>
                  <td className="px-5 py-3 text-[#18221C] hidden md:table-cell">{p.buyer}</td>
                  <td className="px-5 py-3 text-[#687268] hidden lg:table-cell">{p.crop}</td>
                  <td className="px-5 py-3 text-right font-mono font-medium text-[#18221C]">{formatter.format(p.amount)}</td>
                  <td className="px-5 py-3 text-center">
                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${STATUS_CONFIG[p.status].bg} ${STATUS_CONFIG[p.status].color}`}>
                      {STATUS_CONFIG[p.status].label}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-center text-[#687268] hidden sm:table-cell">{p.method === 'BANK_TRANSFER' ? 'Bank' : p.method}</td>
                  <td className="px-5 py-3 text-right text-[#687268] hidden lg:table-cell">{p.createdAt}</td>
                  <td className="px-5 py-3 text-center">
                    <button onClick={() => openDetail(p)} className="w-7 h-7 rounded-lg bg-[#EEF3E8] hover:bg-[#3F6B3F] hover:text-white flex items-center justify-center transition-colors">
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* 12. Quick Actions */}
      <div className="flex flex-wrap gap-3">
        <button onClick={() => (window.location.href = '/farmer/orders')} className="h-10 px-4 rounded-xl border border-[rgba(30,50,30,0.12)] bg-white text-sm font-medium text-[#18221C] hover:border-[#3F6B3F] flex items-center gap-2">
          <ShoppingCart className="w-4 h-4" /> View Orders
        </button>
        <button className="h-10 px-4 rounded-xl border border-[rgba(30,50,30,0.12)] bg-white text-sm font-medium text-[#18221C] hover:border-[#3F6B3F] flex items-center gap-2">
          <Download className="w-4 h-4" /> Download Statement
        </button>
        <button className="h-10 px-4 rounded-xl border border-[rgba(30,50,30,0.12)] bg-white text-sm font-medium text-[#18221C] hover:border-[#3F6B3F] flex items-center gap-2">
          <CreditCard className="w-4 h-4" /> Manage Methods
        </button>
        <button onClick={() => { setStatusFilter('PENDING'); }} className="h-10 px-4 rounded-xl border border-[rgba(30,50,30,0.12)] bg-white text-sm font-medium text-[#18221C] hover:border-[#3F6B3F] flex items-center gap-2">
          <Clock className="w-4 h-4" /> Pending Payments
        </button>
      </div>

      {/* 6. Payment Detail Modal */}
      {showDetail && selectedPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={() => setShowDetail(false)}>
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b border-[rgba(30,50,30,0.08)]">
              <h3 className="text-base font-semibold text-[#18221C]">Payment Details</h3>
              <button onClick={() => setShowDetail(false)} className="w-8 h-8 rounded-full bg-[#F5F6EF] flex items-center justify-center hover:bg-[#E7ECE2]"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${STATUS_CONFIG[selectedPayment.status].bg} ${STATUS_CONFIG[selectedPayment.status].color}`}>
                  {STATUS_CONFIG[selectedPayment.status].label}
                </span>
                <span className="text-2xl font-bold font-mono text-[#18221C]">{formatter.format(selectedPayment.amount)}</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-xs text-[#687268] block">Transaction ID</span><span className="font-mono text-[#18221C]">{selectedPayment.transactionId}</span></div>
                <div><span className="text-xs text-[#687268] block">Order ID</span><span className="text-[#18221C]">{selectedPayment.orderId}</span></div>
                <div><span className="text-xs text-[#687268] block">Buyer</span><span className="text-[#18221C]">{selectedPayment.buyer} · {selectedPayment.buyerLocation}</span></div>
                <div><span className="text-xs text-[#687268] block">Crop</span><span className="text-[#18221C]">{selectedPayment.crop} · {selectedPayment.quantity}kg</span></div>
                <div><span className="text-xs text-[#687268] block">Method</span><span className="text-[#18221C]">{selectedPayment.method === 'BANK_TRANSFER' ? 'Bank Transfer' : selectedPayment.method}</span></div>
                <div><span className="text-xs text-[#687268] block">Date</span><span className="text-[#18221C]">{selectedPayment.createdAt}</span></div>
              </div>
              <div className="rounded-xl bg-[#F5F6EF] p-3 space-y-1.5 text-sm">
                <div className="flex justify-between"><span className="text-[#687268]">Gross Amount</span><span className="font-mono text-[#18221C]">{formatter.format(selectedPayment.amount)}</span></div>
                <div className="flex justify-between"><span className="text-[#687268]">Platform Fee</span><span className="font-mono text-red-600">-{formatter.format(selectedPayment.platformFee)}</span></div>
                <div className="border-t border-[rgba(30,50,30,0.1)] pt-1.5 flex justify-between font-semibold"><span className="text-[#18221C]">Net Received</span><span className="font-mono text-emerald-700">{formatter.format(selectedPayment.netAmount)}</span></div>
              </div>
              <div>
                <span className="text-xs font-medium text-[#687268] uppercase tracking-wide block mb-2">Payment Timeline</span>
                <div className="space-y-2">
                  {['Payment Initiated', 'Secured', 'In Escrow', 'Delivery Confirmed', 'Released'].map((step, i) => {
                    const completed = i <= 3;
                    return (
                      <div key={step} className="flex items-center gap-2.5">
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center ${completed ? 'bg-emerald-500' : 'bg-[#E7ECE2]'}`}>
                          {completed ? <CheckCircle className="w-3 h-3 text-white" /> : <div className="w-2 h-2 rounded-full bg-[#8A938A]" />}
                        </div>
                        <span className={`text-sm ${completed ? 'text-[#18221C]' : 'text-[#8A938A]'}`}>{step}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
