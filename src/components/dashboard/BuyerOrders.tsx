import React, { useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, type Variants } from 'framer-motion';
import {
  Search, Eye, X, Truck, Package, CheckCircle, Download, RefreshCw,
} from 'lucide-react';
import { useBuyerOrders, statusMeta } from './buyerLive';
import { toast } from './ui';
import { downloadCsv } from '../../system/csv';
import {
  CheckAllBar,
  CheckAllCheckbox,
  CheckAllStatus,
  Checkbox,
  useSelection,
} from '../selection';

const EASE = [0.16, 1, 0.3, 1] as [number, number, number, number];

const container: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const item: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

type OrderTab =
  | 'all' | 'PENDING' | 'ACCEPTED' | 'CONFIRMED' | 'PROCESSING'
  | 'READY_FOR_PICKUP' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

const TABS: { key: OrderTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'ACCEPTED', label: 'Accepted' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'PROCESSING', label: 'Processing' },
  { key: 'READY_FOR_PICKUP', label: 'Ready' },
  { key: 'SHIPPED', label: 'In Transit' },
  { key: 'DELIVERED', label: 'Delivered' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const inrL = (n: number) => `₹${(n / 100000).toFixed(2)}L`;
const qty = (kg: number) => (kg >= 1000 ? `${(kg / 1000).toFixed(1)} T` : `${kg} kg`);

/** ISO timestamp or plain date → `12 Sep 2026`. Returns null for empty input. */
const fmtDate = (value?: string): string | null => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

/** Colour for the backend's settlement state. */
const payTone = (status?: string): string => {
  switch (String(status ?? '').toUpperCase()) {
    case 'PAID': return 'text-emerald-600';
    case 'PROCESSING': return 'text-amber-600';
    case 'FAILED': return 'text-red-600';
    case 'REFUNDED': return 'text-violet-600';
    default: return 'text-foreground-muted';
  }
};

const BuyerOrders: React.FC = () => {
  const orders = useBuyerOrders();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<OrderTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      const tabOk = activeTab === 'all' || o.status === activeTab;
      const textOk =
        !q ||
        o.id.toLowerCase().includes(q) ||
        (o.orderNumber ?? '').toLowerCase().includes(q) ||
        o.crop.toLowerCase().includes(q) ||
        o.sellerName.toLowerCase().includes(q);
      return tabOk && textOk;
    });
  }, [orders, activeTab, searchQuery]);

  const stats = useMemo(
    () => ({
      total: orders.length,
      pending: orders.filter((o) => o.status === 'PENDING').length,
      inTransit: orders.filter((o) => ['PROCESSING', 'READY_FOR_PICKUP', 'SHIPPED'].includes(o.status)).length,
      delivered: orders.filter((o) => o.status === 'DELIVERED').length,
      totalValue: orders.reduce((s, o) => s + o.totalAmount, 0),
    }),
    [orders],
  );

  const selected = orders.find((o) => o.id === selectedId) ?? null;

  // Check-all selection over the currently filtered rows. `allIds` is the full
  // order list so a selection made under one tab survives a tab switch.
  const filteredIds = useMemo(() => filtered.map((o) => o.id), [filtered]);
  const allOrderIds = useMemo(() => orders.map((o) => o.id), [orders]);
  const {
    selected: selectedIds,
    selectedSet,
    summary,
    toggle: toggleOne,
    toggleAll,
    clear: clearSelection,
    invert: invertSelection,
  } = useSelection({ ids: filteredIds, allIds: allOrderIds });

  const handleRowCheck = useCallback(
    (id: string, next: boolean) => {
      if (next !== selectedSet.has(id)) toggleOne(id);
    },
    [selectedSet, toggleOne],
  );

  const refresh = () => {
    setRefreshing(true);
    window.setTimeout(() => setRefreshing(false), 700);
  };

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-5">
      {/* ------------------------------- header ------------------------------- */}
      <motion.div variants={item} className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-foreground">Order Management</h1>
          <p className="mt-0.5 text-xs text-foreground-secondary">
            Track and manage every order placed on the marketplace.
          </p>
        </div>
        <motion.button
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.97 }}
          onClick={refresh}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-medium text-foreground shadow-card transition-colors hover:border-brand-primary/50 hover:text-brand-deep sm:self-auto"
        >
          <motion.span animate={refreshing ? { rotate: 360 } : { rotate: 0 }} transition={{ duration: 0.7, ease: 'linear' }} className="inline-flex">
            <RefreshCw className="h-4 w-4" />
          </motion.span>
          Refresh
        </motion.button>
      </motion.div>

      {/* -------------------------------- stats ------------------------------- */}
      <motion.div variants={item} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total Orders', value: String(stats.total), tone: 'text-foreground' },
          { label: 'Pending', value: String(stats.pending), tone: 'text-amber-600' },
          { label: 'In Transit', value: String(stats.inTransit), tone: 'text-indigo-600' },
          { label: 'Total Value', value: inrL(stats.totalValue), tone: 'text-brand-primary' },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-border bg-white p-4">
            <p className="text-xs text-foreground-secondary">{s.label}</p>
            <p className={`mt-1 font-mono text-lg font-bold ${s.tone}`}>{s.value}</p>
          </div>
        ))}
      </motion.div>

      {/* -------------------------------- tabs -------------------------------- */}
      <motion.div variants={item} className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((tab) => {
          const count = tab.key === 'all' ? orders.length : orders.filter((o) => o.status === tab.key).length;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`relative shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'border-brand-primary bg-brand-primary text-white'
                  : 'border-border bg-white text-foreground-secondary hover:border-brand-primary/50'
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </motion.div>

      {/* ------------------------------- search ------------------------------- */}
      <motion.div variants={item} className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
        <input
          type="text"
          placeholder="Search by order ID, crop, or seller..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="h-10 w-full rounded-xl border border-border bg-white pl-10 pr-4 text-sm text-foreground placeholder:text-foreground-muted focus:border-brand-primary focus:outline-none"
        />
      </motion.div>

      {/* ---------------------- check-all selection bar ----------------------- */}
      <motion.div variants={item} className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <CheckAllCheckbox
            summary={summary}
            onToggleAll={toggleAll}
            noun="orders"
            testId="orders-check-all"
          />
          <span className="text-xs text-foreground-secondary" data-testid="orders-rowcount">
            {filtered.length} of {orders.length} orders shown
          </span>
          {summary.hidden > 0 && (
            <span className="text-xs text-amber-700" data-testid="orders-hidden">
              {summary.hidden} selected outside this view
            </span>
          )}
        </div>

        <CheckAllStatus
          summary={summary}
          selectedIds={selectedIds}
          idPrefix="orders-check-all"
          testId="orders-check-all-status"
        />

        <CheckAllBar
          summary={summary}
          noun="order"
          onClear={clearSelection}
          onInvert={invertSelection}
          idPrefix="orders-check-all"
          testId="orders-check-all-bar"
          actions={
            <>
              <button
                onClick={() => {
                  const picked = filtered.filter((o) => selectedSet.has(o.id));
                  if (!picked.length) {
                    toast.error('Select at least one order to export.');
                    return;
                  }
                  const saved = downloadCsv(
                    picked,
                    [
                      { header: 'Order', value: (o) => o.orderNumber ?? o.id },
                      { header: 'Crop', value: (o) => o.crop },
                      { header: 'Variety', value: (o) => o.variety ?? '' },
                      { header: 'Quantity', value: (o) => o.quantity },
                      { header: 'Seller', value: (o) => o.sellerName },
                      { header: 'Status', value: (o) => o.status },
                      { header: 'Payment', value: (o) => o.paymentStatus ?? '' },
                      { header: 'Total (INR)', value: (o) => o.totalAmount },
                      { header: 'Delivery', value: (o) => o.deliveryLocation },
                      { header: 'ETA', value: (o) => o.eta ?? '' },
                      { header: 'Ordered', value: (o) => o.orderedAt },
                    ],
                    'buyer-orders-selection.csv',
                  );
                  toast.success(`Exported ${saved} order${saved === 1 ? '' : 's'}.`);
                  clearSelection();
                }}
                className="h-8 rounded-lg border border-border bg-white px-3 text-xs font-medium text-foreground hover:border-brand-primary"
                data-testid="orders-bulk-export"
              >
                Export
              </button>
              <button
                onClick={() => {
                  const picked = filtered.filter((o) => selectedSet.has(o.id));
                  if (!picked.length) {
                    toast.error('Select at least one order to track.');
                    return;
                  }
                  // Tracking lives on the traceability screen, which reads the
                  // same store — so this opens the real shipment history.
                  navigate('/buyer/traceability');
                }}
                className="h-8 rounded-lg bg-brand-deep px-3 text-xs font-medium text-white hover:bg-brand-primary"
                data-testid="orders-bulk-track"
              >
                Track all
              </button>
            </>
          }
        />
      </motion.div>

      {/* -------------------------------- table -------------------------------- */}
      <motion.div variants={item} className="overflow-hidden rounded-2xl border border-border bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-background text-[10px] uppercase tracking-wider text-foreground-secondary">
                <th className="w-10 px-4 py-3">
                  <Checkbox
                    checked={summary.all}
                    indeterminate={summary.some}
                    onChange={toggleAll}
                    label={`Select all ${filtered.length} orders`}
                    size="sm"
                    testId="orders-head-checkbox"
                  />
                </th>
                <th className="px-5 py-3 font-medium">Order</th>
                <th className="px-5 py-3 font-medium">Crop</th>
                <th className="hidden px-5 py-3 font-medium md:table-cell">Quantity</th>
                <th className="hidden px-5 py-3 font-medium lg:table-cell">Supplier</th>
                <th className="hidden px-5 py-3 font-medium sm:table-cell">Delivery</th>
                <th className="px-5 py-3 text-center font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Amount</th>
                <th className="px-5 py-3 text-center font-medium">Payment</th>
                <th className="px-5 py-3 text-center font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-5 py-10 text-center text-sm text-foreground-secondary">
                    No orders found.
                  </td>
                </tr>
              ) : (
                filtered.map((order, i) => {
                  const m = statusMeta(order.status);
                  const checked = selectedSet.has(order.id);
                  return (
                    <motion.tr
                      key={order.id}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.4, delay: Math.min(i, 10) * 0.035, ease: EASE }}
                      className={`transition-colors ${checked ? 'bg-brand-subtle/70' : 'hover:bg-background'}`}
                      data-testid="order-row"
                      data-row-id={order.id}
                      data-checked={checked ? 'true' : 'false'}
                    >
                      <td className="w-10 px-4 py-3">
                        <Checkbox
                          checked={checked}
                          onChange={(next) => handleRowCheck(order.id, next)}
                          label={`Select order ${order.orderNumber || order.id}`}
                          testId={`order-check-${order.id}`}
                        />
                      </td>
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-foreground">{order.orderNumber || order.id}</td>
                      <td className="px-5 py-3 text-foreground">
                        {order.crop}
                        {order.variety ? (
                          <span className="ml-1.5 text-[10px] text-foreground-muted">{order.variety}</span>
                        ) : null}
                      </td>
                      <td className="hidden px-5 py-3 font-mono text-xs text-foreground-secondary md:table-cell">
                        {qty(order.quantity)}
                      </td>
                      <td className="hidden px-5 py-3 text-foreground-secondary lg:table-cell">{order.sellerName}</td>
                      <td className="hidden px-5 py-3 text-xs text-foreground-secondary sm:table-cell">
                        {fmtDate(order.deliveryDate) ?? fmtDate(order.eta) ?? '—'}
                      </td>
                      <td className="px-5 py-3 text-center">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${m.chip}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
                          {m.label}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="font-mono text-xs font-medium text-foreground">
                          {inrL(order.totalAmount)}
                        </div>
                        {/* Transport is charged separately by the backend; showing
                            the total alone hid where the money went. */}
                        {order.transportCost ? (
                          <div className="font-mono text-[10px] text-foreground-muted">
                            incl. {inr(order.transportCost)} freight
                          </div>
                        ) : null}
                      </td>
                      <td className="px-5 py-3 text-center" data-payment-status={order.paymentStatus ?? ''}>
                        <span className={`text-[10px] font-medium ${payTone(order.paymentStatus)}`}>
                          {order.paymentStatus ?? 'PENDING'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-center">
                        <button
                          onClick={() => setSelectedId(order.id)}
                          aria-label={`View ${order.id}`}
                          className="grid h-7 w-7 place-items-center rounded-lg bg-brand-subtle text-brand-deep transition-colors hover:bg-brand-primary hover:text-white"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </motion.tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* ----------------------------- detail modal ---------------------------- */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedId(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ duration: 0.28, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white shadow-float"
            >
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <div>
                  <h3 className="font-display text-base font-bold text-foreground">Order {selected.id}</h3>
                  <p className="text-xs text-foreground-secondary">Placed on {selected.orderedAt}</p>
                </div>
                <button
                  onClick={() => setSelectedId(null)}
                  aria-label="Close"
                  className="grid h-8 w-8 place-items-center rounded-full bg-background text-foreground-secondary transition-colors hover:bg-border"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 p-5">
                <div className="flex items-center justify-between gap-3">
                  {(() => {
                    const m = statusMeta(selected.status);
                    return (
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${m.chip}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
                        {m.label}
                      </span>
                    );
                  })()}
                  <span className="font-mono text-2xl font-bold text-foreground">{inrL(selected.totalAmount)}</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-sm">
                  {[
                    { label: 'Crop', value: `${selected.crop} (${selected.variety})` },
                    { label: 'Quantity', value: `${selected.quantity.toLocaleString('en-IN')} ${selected.unit}`, mono: true },
                    { label: 'Supplier', value: selected.sellerName },
                    { label: 'Quality', value: `${selected.quality} Grade`, mono: true },
                    { label: 'Price/q', value: inr(selected.pricePerUnit), mono: true },
                    { label: 'Tracking', value: selected.trackingId || 'Not shipped', mono: true },
                  ].map((f) => (
                    <div key={f.label} className="rounded-xl bg-background px-3 py-2.5">
                      <span className="block text-[11px] text-foreground-secondary">{f.label}</span>
                      <span className={`font-medium text-foreground ${f.mono ? 'font-mono' : ''}`}>{f.value}</span>
                    </div>
                  ))}
                </div>

                {/* Timeline — driven by the real status history in the store */}
                <div>
                  <span className="mb-2 block text-[10px] font-medium uppercase tracking-wide text-foreground-secondary">
                    Order Timeline
                  </span>
                  {selected.timeline.length === 0 ? (
                    <p className="rounded-xl bg-background px-3 py-3 text-xs text-foreground-secondary">
                      Status history will appear here as the seller progresses the order.
                    </p>
                  ) : (
                    <ol className="space-y-2">
                      {selected.timeline.map((step, i) => (
                        <motion.li
                          key={`${step.status}-${i}`}
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.35, delay: i * 0.06, ease: EASE }}
                          className="flex items-start gap-2.5"
                        >
                          <div className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-500">
                            <CheckCircle className="h-3 w-3 text-white" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-foreground">{statusMeta(step.status).label}</p>
                            {step.note && <p className="truncate text-[11px] text-foreground-secondary">{step.note}</p>}
                          </div>
                          <span className="shrink-0 text-[10px] text-foreground-muted">{step.timestamp.slice(0, 10)}</span>
                        </motion.li>
                      ))}
                    </ol>
                  )}
                </div>

                <div className="flex gap-2">
                  {selected.trackingId && (
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setSelectedId(null)}
                      className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-brand-primary text-sm font-semibold text-white transition-colors hover:bg-brand-deep"
                    >
                      <Truck className="h-4 w-4" /> Track Shipment
                    </motion.button>
                  )}
                  <button
                    onClick={() => setSelectedId(null)}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-medium text-foreground transition-colors hover:border-brand-primary/50"
                  >
                    <Download className="h-4 w-4" /> Invoice
                  </button>
                </div>

                {!selected.trackingId && (
                  <p className="flex items-center gap-2 rounded-xl bg-background px-3 py-2.5 text-[11px] text-foreground-secondary">
                    <Package className="h-3.5 w-3.5 shrink-0" />
                    Tracking appears once the seller dispatches this order.
                  </p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default BuyerOrders;
