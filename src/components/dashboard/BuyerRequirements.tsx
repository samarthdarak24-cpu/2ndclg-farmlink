import React, { useMemo, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Plus, X, Check, Clock, TrendingUp, ChevronRight, MessageSquare,
  MapPin, Package, Calendar, RefreshCw, Sparkles, Inbox,
} from 'lucide-react';
import { db, emit, nextId } from '../../system/store';
import { useSystem } from '../../system/SystemContext';
import { useBuyerRequirements, type RfqRow, type OfferRow } from './buyerLive';
import { currentBuyerId } from './buyerLive';
import {
  CheckAllBar, CheckAllCheckbox, CheckAllStatus, Checkbox, useSelection,
} from '../selection';

const EASE = [0.16, 1, 0.3, 1] as [number, number, number, number];

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06, delayChildren: 0.04 } },
};
const item = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
};
const lift = { y: -3, transition: { duration: 0.2, ease: EASE } };

const CROPS = ['Tomato', 'Onion', 'Wheat', 'Pomegranate', 'Potato', 'Soybean', 'Cotton'];

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const qty = (n: number) => Math.round(n).toLocaleString('en-IN');

const EMPTY_FORM = {
  crop: '',
  variety: '',
  quantity: '',
  unit: 'KG',
  qualityRequired: 'A',
  targetPrice: '',
  deliveryLocation: '',
  deliveryDate: '',
  recurring: false,
  packaging: '',
  description: '',
};

const BuyerRequirements: React.FC = () => {
  const { version } = useSystem();
  const { rfqs, offers } = useBuyerRequirements();

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedRfq, setSelectedRfq] = useState<RfqRow | null>(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);

  // Accept / reject / negotiate are UI-level decisions for now; they are held
  // here so the buyer's review state survives re-renders.
  const [reviewState, setReviewState] = useState<Record<string, OfferRow['status']>>({});

  const offersWithState = useMemo(
    () => offers.map((o) => ({ ...o, status: reviewState[o.id] ?? o.status })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [offers, reviewState, version],
  );

  const stats = useMemo(() => {
    const open = rfqs.filter((r) => r.status === 'OPEN').length;
    const pending = offersWithState.filter((o) => o.status === 'PENDING').length;
    const accepted = offersWithState.filter((o) => o.status === 'ACCEPTED').length;
    const avg = offersWithState.length
      ? Math.round(offersWithState.reduce((s, o) => s + o.matchScore, 0) / offersWithState.length)
      : 0;
    return { open, total: offersWithState.length, pending, accepted, avg };
  }, [rfqs, offersWithState]);

  // Check-all selection over the published RFQs. Every RFQ is selectable so a
  // buyer can pause, close or re-broadcast a batch in one action.
  const rfqIds = useMemo(() => rfqs.map((r) => r.id), [rfqs]);
  const {
    selected: selectedIds,
    selectedSet,
    summary,
    toggle: toggleOne,
    toggleAll,
    clear: clearSelection,
    invert: invertSelection,
  } = useSelection({ ids: rfqIds });

  const handleRfqCheck = useCallback(
    (id: string, next: boolean) => {
      if (next !== selectedSet.has(id)) toggleOne(id);
    },
    [selectedSet, toggleOne],
  );

  const notify = (text: string) => {
    setToast({ id: Date.now(), text });
    window.setTimeout(() => setToast(null), 2600);
  };

  const handleCreateRfq = () => {
    if (!formData.crop || !formData.quantity || !formData.targetPrice) {
      setFormError('Crop, quantity and target price are required.');
      return;
    }
    const id = nextId('RFQ');
    db.requirements.push({
      id,
      buyerId: currentBuyerId(),
      buyerName: 'FreshRoots',
      buyerLocation: formData.deliveryLocation || 'Mumbai APMC',
      crop: formData.crop,
      variety: formData.variety || 'Any',
      quantity: Number(formData.quantity),
      unit: formData.unit,
      quality: formData.qualityRequired,
      maxPrice: Number(formData.targetPrice),
      deliveryDate: formData.deliveryDate,
      deliveryLocation: formData.deliveryLocation || 'Mumbai APMC',
      packaging: formData.packaging,
      recurring: formData.recurring,
      description: formData.description,
      status: 'Open',
      postedDate: new Date().toISOString().slice(0, 10),
    });
    emit();
    setFormData(EMPTY_FORM);
    setFormError('');
    setShowCreateForm(false);
    notify('Requirement published — matching FPOs have been notified.');
  };

  const setOfferStatus = (offerId: string, status: OfferRow['status'], message: string) => {
    setReviewState((prev) => ({ ...prev, [offerId]: status }));
    notify(message);
  };

  const rfqOffers = selectedRfq
    ? offersWithState.filter((o) => o.rfqId === selectedRfq.id)
    : [];

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
      {/* Header */}
      <motion.div variants={item} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">Procurement Requirements</h2>
          <p className="text-sm text-foreground-secondary mt-0.5">
            Publish RFQs and review quotations matched against live FPO stock
          </p>
        </div>
        <motion.button
          whileHover={lift}
          whileTap={{ scale: 0.97 }}
          onClick={() => setShowCreateForm(true)}
          className="h-10 px-4 rounded-xl bg-brand-deep text-white text-sm font-medium hover:bg-brand-primary shadow-sm flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" /> Create Requirement
        </motion.button>
      </motion.div>

      {/* Stats */}
      <motion.div variants={container} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Active RFQs', value: stats.open, icon: Package, tone: 'text-brand-primary' },
          { label: 'Matched Offers', value: stats.total, icon: Inbox, tone: 'text-foreground' },
          { label: 'Pending Review', value: stats.pending, icon: Clock, tone: 'text-amber-600' },
          { label: 'Avg Match Score', value: `${stats.avg}%`, icon: TrendingUp, tone: 'text-emerald-600' },
        ].map((s) => (
          <motion.div
            key={s.label}
            variants={item}
            whileHover={lift}
            className="rounded-2xl border border-border/70 bg-white p-4 shadow-card"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-foreground-secondary">{s.label}</span>
              <s.icon className={`w-4 h-4 ${s.tone}`} />
            </div>
            <div className={`text-xl font-bold font-mono ${s.tone}`}>{s.value}</div>
          </motion.div>
        ))}
      </motion.div>

      {/* Active Requirements */}
      <motion.section variants={item} className="rounded-2xl border border-border/70 bg-white shadow-card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/60">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Active Requirements</h3>
            <p className="text-xs text-foreground-muted mt-0.5">
              {rfqs.length} published · {stats.open} open for quotation
            </p>
          </div>
          <CheckAllCheckbox
            summary={summary}
            onToggleAll={toggleAll}
            noun="requirements"
            testId="requirements-check-all"
          />
        </div>

        {/* Check-all selection state: raw tri-state, counts and live ids. */}
        <div className="px-5 pt-4">
          <CheckAllStatus
            summary={summary}
            selectedIds={selectedIds}
            idPrefix="requirements-check-all"
            testId="requirements-check-all-status"
          />
        </div>

        <div className="px-5 pt-3">
          <CheckAllBar
            summary={summary}
            noun="requirement"
            onClear={clearSelection}
            onInvert={invertSelection}
            idPrefix="requirements-check-all"
            testId="requirements-check-all-bar"
            actions={
              <button
                onClick={() => { notify(`Closing ${summary.count} requirement(s)`); clearSelection(); }}
                className="h-8 rounded-lg bg-brand-deep px-3 text-xs font-medium text-white hover:bg-brand-primary"
                data-testid="requirements-bulk-close"
              >
                Close selected
              </button>
            }
          />
        </div>

        <div className="divide-y divide-border/50">
          {rfqs.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <Package className="w-8 h-8 mx-auto mb-2 text-foreground-muted opacity-40" />
              <p className="text-sm text-foreground-secondary">No requirements yet.</p>
              <p className="text-xs text-foreground-muted mt-1">
                Publish an RFQ and FPOs with matching stock will be able to quote.
              </p>
            </div>
          ) : (
            rfqs.map((rfq, i) => {
              const checked = selectedSet.has(rfq.id);
              return (
              <motion.div
                key={rfq.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i, 8) * 0.04, duration: 0.4, ease: EASE }}
                className={`px-5 py-4 transition-colors ${checked ? 'bg-brand-subtle/60' : 'hover:bg-background-secondary/60'}`}
                data-testid="requirement-row"
                data-row-id={rfq.id}
                data-checked={checked ? 'true' : 'false'}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <Checkbox
                      checked={checked}
                      onChange={(next) => handleRfqCheck(rfq.id, next)}
                      label={`Select requirement ${rfq.id}`}
                      testId={`requirement-check-${rfq.id}`}
                      className="mt-0.5"
                    />
                    <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-semibold text-foreground">
                        {rfq.crop} <span className="text-foreground-secondary font-normal">— {rfq.variety}</span>
                      </h4>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 ring-1 ring-sky-200">
                        {rfq.id}
                      </span>
                      {rfq.recurring && (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-brand-subtle text-brand-deep ring-1 ring-brand-fresh/30 flex items-center gap-1">
                          <RefreshCw className="w-2.5 h-2.5" /> Recurring
                        </span>
                      )}
                    </div>
                    {rfq.description && (
                      <p className="text-xs text-foreground-secondary mt-1 line-clamp-1">{rfq.description}</p>
                    )}
                  </div>
                  <span
                    className={`text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
                      rfq.status === 'OPEN'
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        : rfq.status === 'QUOTED'
                          ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                          : 'bg-slate-50 text-slate-600 ring-1 ring-slate-200'
                    }`}
                  >
                    {rfq.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 mt-3">
                  <div>
                    <span className="text-[10px] text-foreground-muted block">Quantity</span>
                    <span className="text-xs font-mono font-medium text-foreground">{qty(rfq.quantity)} {rfq.unit}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-foreground-muted block">Target Price</span>
                    <span className="text-xs font-mono font-medium text-brand-primary">{inr(rfq.targetPrice)}/q</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-foreground-muted block">Delivery</span>
                    <span className="text-xs font-mono font-medium text-foreground">{rfq.deliveryDate || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-foreground-muted block">Matches</span>
                    <span className="text-xs font-mono font-medium text-foreground">{rfq.responses}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/50">
                  <div className="flex items-center gap-2 text-xs text-foreground-secondary min-w-0">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">{rfq.deliveryLocation}</span>
                  </div>
                  <button
                    onClick={() => setSelectedRfq(rfq)}
                    className="text-xs text-brand-primary font-medium flex items-center gap-1 hover:underline shrink-0"
                  >
                    View Offers <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
                </div>
              </motion.div>
              );
            })
          )}
        </div>
      </motion.section>

      {/* Matched Quotations */}
      <motion.section variants={item} className="rounded-2xl border border-border/70 bg-white shadow-card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/60">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Matched Quotations</h3>
            <p className="text-xs text-foreground-muted mt-0.5">
              Live lots from FPOs and farmers that answer your open RFQs
            </p>
          </div>
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 ring-1 ring-violet-200 flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> AI matched
          </span>
        </div>

        <div className="divide-y divide-border/50">
          {offersWithState.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <Inbox className="w-8 h-8 mx-auto mb-2 text-foreground-muted opacity-40" />
              <p className="text-sm text-foreground-secondary">No matching lots yet.</p>
              <p className="text-xs text-foreground-muted mt-1">
                Offers appear automatically when a listing matches your crop, price and quality.
              </p>
            </div>
          ) : (
            offersWithState.map((offer, i) => (
              <motion.div
                key={offer.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i, 8) * 0.04, duration: 0.4, ease: EASE }}
                className="px-5 py-4"
              >
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-semibold text-foreground">{offer.sellerName}</h4>
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full ring-1 ${
                          offer.matchScore >= 90
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                            : offer.matchScore >= 75
                              ? 'bg-amber-50 text-amber-700 ring-amber-200'
                              : 'bg-slate-50 text-slate-600 ring-slate-200'
                        }`}
                      >
                        {offer.matchScore}% Match
                      </span>
                      {offer.status !== 'PENDING' && (
                        <span
                          className={`text-[10px] font-medium px-2 py-0.5 rounded-full ring-1 ${
                            offer.status === 'ACCEPTED'
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                              : offer.status === 'NEGOTIATING'
                                ? 'bg-sky-50 text-sky-700 ring-sky-200'
                                : 'bg-rose-50 text-rose-700 ring-rose-200'
                          }`}
                        >
                          {offer.status}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-foreground-secondary mt-0.5">
                      {offer.sellerLocation} · {offer.crop} · RFQ {offer.rfqId}
                    </p>
                  </div>
                  <span className="text-sm font-mono font-bold text-brand-primary shrink-0">
                    {inr(offer.pricePerUnit)}/q
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3">
                  <div>
                    <span className="text-[10px] text-foreground-muted block">Quantity</span>
                    <span className="text-xs font-mono font-medium text-foreground">{qty(offer.quantity)} {offer.unit}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-foreground-muted block">Quality</span>
                    <span className="text-xs font-mono font-medium text-foreground">Grade {offer.quality}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-foreground-muted block">Delivery</span>
                    <span className="text-xs font-mono font-medium text-foreground">{offer.deliveryDate || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-foreground-muted block">Listed</span>
                    <span className="text-xs font-mono font-medium text-foreground">{offer.submittedAt || '—'}</span>
                  </div>
                </div>

                {offer.notes && (
                  <p className="text-xs text-foreground-secondary mt-3 italic">“{offer.notes}”</p>
                )}

                <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-border/50">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setOfferStatus(offer.id, 'ACCEPTED', `Offer from ${offer.sellerName} accepted.`)}
                    className="h-8 px-4 rounded-lg bg-brand-deep text-white text-xs font-medium hover:bg-brand-primary flex items-center gap-1.5"
                  >
                    <Check className="w-3 h-3" /> Accept
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setOfferStatus(offer.id, 'NEGOTIATING', 'Negotiation request sent.')}
                    className="h-8 px-4 rounded-lg border border-border text-xs font-medium text-foreground hover:border-brand-fresh flex items-center gap-1.5"
                  >
                    <MessageSquare className="w-3 h-3" /> Negotiate
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setOfferStatus(offer.id, 'REJECTED', 'Offer rejected.')}
                    className="h-8 px-4 rounded-lg border border-border text-xs font-medium text-rose-600 hover:border-rose-300 flex items-center gap-1.5"
                  >
                    <X className="w-3 h-3" /> Reject
                  </motion.button>
                </div>
              </motion.div>
            ))
          )}
        </div>
      </motion.section>

      {/* Create Requirement Modal */}
      <AnimatePresence>
        {showCreateForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCreateForm(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ duration: 0.3, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white rounded-2xl shadow-float max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-border/60">
                <h3 className="text-base font-semibold text-foreground">Create Procurement Requirement</h3>
                <button
                  onClick={() => setShowCreateForm(false)}
                  className="w-8 h-8 rounded-full bg-background-secondary grid place-items-center text-foreground-secondary hover:bg-border/40"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-5 py-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-foreground-secondary block mb-1">Crop *</label>
                    <select
                      value={formData.crop}
                      onChange={(e) => setFormData({ ...formData, crop: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh"
                    >
                      <option value="">Select crop</option>
                      {CROPS.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-foreground-secondary block mb-1">Variety</label>
                    <input
                      value={formData.variety}
                      onChange={(e) => setFormData({ ...formData, variety: e.target.value })}
                      placeholder="e.g. Hybrid Roma"
                      className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-foreground-secondary block mb-1">Quantity (kg) *</label>
                    <input
                      type="number"
                      value={formData.quantity}
                      onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                      placeholder="5000"
                      className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-foreground-secondary block mb-1">Quality Required</label>
                    <select
                      value={formData.qualityRequired}
                      onChange={(e) => setFormData({ ...formData, qualityRequired: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh"
                    >
                      <option value="A+">A+ (Premium)</option>
                      <option value="A">A (Standard)</option>
                      <option value="B">B (Basic)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-foreground-secondary block mb-1">Target Price (₹/q) *</label>
                    <input
                      type="number"
                      value={formData.targetPrice}
                      onChange={(e) => setFormData({ ...formData, targetPrice: e.target.value })}
                      placeholder="2800"
                      className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-foreground-secondary block mb-1">Delivery Date</label>
                    <input
                      type="date"
                      value={formData.deliveryDate}
                      onChange={(e) => setFormData({ ...formData, deliveryDate: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-foreground-secondary block mb-1">Delivery Location</label>
                    <input
                      value={formData.deliveryLocation}
                      onChange={(e) => setFormData({ ...formData, deliveryLocation: e.target.value })}
                      placeholder="Mumbai APMC"
                      className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-foreground-secondary block mb-1">Packaging</label>
                    <input
                      value={formData.packaging}
                      onChange={(e) => setFormData({ ...formData, packaging: e.target.value })}
                      placeholder="20kg Crates"
                      className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.recurring}
                    onChange={(e) => setFormData({ ...formData, recurring: e.target.checked })}
                    className="w-4 h-4 rounded border-border text-brand-primary focus:ring-brand-primary"
                  />
                  <span className="text-sm text-foreground">Recurring order</span>
                </label>

                <div>
                  <label className="text-xs text-foreground-secondary block mb-1">Description</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Additional requirements or notes..."
                    className="w-full h-20 px-3 py-2 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh resize-none"
                  />
                </div>

                {formError && (
                  <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">{formError}</p>
                )}

                <div className="rounded-xl bg-brand-subtle px-3 py-2.5 text-xs text-brand-deep flex items-start gap-2">
                  <TrendingUp className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>Your RFQ is matched against live FPO and farmer stock on price, quantity coverage and grade.</span>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => { setShowCreateForm(false); setFormError(''); }}
                    className="flex-1 h-10 rounded-xl border border-border text-sm font-medium text-foreground hover:border-brand-fresh"
                  >
                    Cancel
                  </button>
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={handleCreateRfq}
                    className="flex-1 h-10 rounded-xl bg-brand-deep text-white text-sm font-medium hover:bg-brand-primary"
                  >
                    Publish RFQ
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* RFQ Offers Modal */}
      <AnimatePresence>
        {selectedRfq && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedRfq(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ duration: 0.3, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl bg-white rounded-2xl shadow-float max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-start justify-between px-5 py-4 border-b border-border/60">
                <div>
                  <h3 className="text-base font-semibold text-foreground">Offers for {selectedRfq.crop}</h3>
                  <p className="text-xs text-foreground-secondary mt-0.5">
                    {selectedRfq.id} · {qty(selectedRfq.quantity)} {selectedRfq.unit} · Target {inr(selectedRfq.targetPrice)}/q
                  </p>
                </div>
                <button
                  onClick={() => setSelectedRfq(null)}
                  className="w-8 h-8 rounded-full bg-background-secondary grid place-items-center text-foreground-secondary hover:bg-border/40"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-5 py-5 space-y-3">
                {rfqOffers.length === 0 ? (
                  <div className="text-center py-10">
                    <Clock className="w-8 h-8 mx-auto mb-2 text-foreground-muted opacity-40" />
                    <p className="text-sm text-foreground-secondary">No matching lots yet.</p>
                    <p className="text-xs text-foreground-muted mt-1">
                      Offers appear as soon as an FPO lists {selectedRfq.crop} within your target price.
                    </p>
                  </div>
                ) : (
                  rfqOffers.map((offer) => (
                    <div key={offer.id} className="rounded-xl border border-border/70 p-4">
                      <div className="flex items-center justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <h4 className="text-sm font-semibold text-foreground truncate">{offer.sellerName}</h4>
                          <span
                            className={`text-[10px] font-medium px-2 py-0.5 rounded-full ring-1 shrink-0 ${
                              offer.matchScore >= 90
                                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                                : 'bg-amber-50 text-amber-700 ring-amber-200'
                            }`}
                          >
                            {offer.matchScore}% Match
                          </span>
                        </div>
                        <span className="text-sm font-mono font-bold text-brand-primary shrink-0">
                          {inr(offer.pricePerUnit)}/q
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs mb-2">
                        <div>
                          <span className="text-foreground-muted">Qty:</span>{' '}
                          <span className="font-mono text-foreground">{qty(offer.quantity)} {offer.unit}</span>
                        </div>
                        <div>
                          <span className="text-foreground-muted">Grade:</span>{' '}
                          <span className="font-mono text-foreground">{offer.quality}</span>
                        </div>
                        <div>
                          <span className="text-foreground-muted">Delivery:</span>{' '}
                          <span className="font-mono text-foreground">{offer.deliveryDate || '—'}</span>
                        </div>
                      </div>

                      {offer.notes && (
                        <p className="text-xs text-foreground-secondary italic mb-3">“{offer.notes}”</p>
                      )}

                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => {
                            setOfferStatus(offer.id, 'ACCEPTED', `Offer from ${offer.sellerName} accepted.`);
                            setSelectedRfq(null);
                          }}
                          className="h-8 px-4 rounded-lg bg-brand-deep text-white text-xs font-medium hover:bg-brand-primary"
                        >
                          Accept
                        </button>
                        <button
                          onClick={() => setOfferStatus(offer.id, 'NEGOTIATING', 'Negotiation request sent.')}
                          className="h-8 px-4 rounded-lg border border-border text-xs font-medium text-foreground hover:border-brand-fresh"
                        >
                          Negotiate
                        </button>
                        <button
                          onClick={() => setOfferStatus(offer.id, 'REJECTED', 'Offer rejected.')}
                          className="h-8 px-4 rounded-lg border border-border text-xs font-medium text-rose-600 hover:border-rose-300"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-xl bg-brand-deep text-white text-sm shadow-float flex items-center gap-2"
          >
            <Check className="w-4 h-4 text-brand-fresh" /> {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default BuyerRequirements;
