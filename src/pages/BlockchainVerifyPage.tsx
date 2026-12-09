import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Shield, Search, CheckCircle, FileText, Award, Activity, RefreshCw,
  AlertTriangle, CreditCard, Copy, Plus, Download, Link2, Layers, X, Loader2,
} from 'lucide-react';
import { httpBlockchain } from '../system/http';
import { downloadDocument } from '../system/api-client';
import { DashboardLayout } from '../components/dashboard/DashboardLayout';

interface TraceJourney {
  stage: string;
  location: string;
  timestamp: string;
  verified: boolean;
  hash: string;
  actor: string;
}

interface TraceRecord {
  id: string;
  batchCode: string;
  product: string;
  farmerId: string;
  farmerName: string;
  origin: string;
  harvestDate: string;
  qualityGrade: string;
  currentHolder: string;
  verified?: boolean;
  journey: TraceJourney[];
  certifications: { name: string; issuer: string; validUntil: string; certificateNumber?: string }[];
  nftCertId?: string;
  consumerViews: number;
  trustScore: number;
  createdAt: string;
}

interface Contract {
  id: string;
  name: string;
  type: string;
  status: string;
  executions: number;
  totalValue: number;
  parties?: string[];
  reference?: string;
  blockNumber?: number;
  conditions: { name: string; status: string; progress: number }[];
  createdAt: string;
}

interface PaymentBlockchainRecord {
  id: string;
  orderId: string;
  cropName?: string;
  transactionHash: string;
  amount: number;
  escrowStatus: 'NONE' | 'HELD' | 'RELEASED' | 'REFUNDED';
  deliveryStatus: string;
  blockNumber: number;
  timestamp: string;
  verified: boolean;
  parties: string[];
}

interface LedgerCertificate {
  id: string;
  scanId: string;
  listingId?: string | null;
  certificateNumber: string;
  verificationHash: string;
  status: string;
  issuedAt: string;
  cropName: string;
  grade: string;
  overallScore: number;
  farmerName: string;
  blockNumber?: number | null;
  pdfUrl: string;
}

interface ChainBlockRecord {
  id: string;
  entityType: string;
  entityId: string;
  hash: string;
  previousHash?: string | null;
  blockNumber: number;
  timestamp: string;
  status: string;
}

export const BlockchainVerifyPage: React.FC<{ role?: string }> = ({ role = 'farmer' }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'provenance' | 'contracts' | 'payments' | 'certification' | 'verify'>('overview');
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState<any>(null);
  const [chainIntegrity, setChainIntegrity] = useState<{ valid: boolean; brokenAt?: number; totalBlocks?: number } | null>(null);
  const [traces, setTraces] = useState<TraceRecord[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [contractFilter, setContractFilter] = useState<'ALL' | 'PAYMENT_ESCROW' | 'QUALITY_GUARANTEE'>('ALL');
  const [selectedTrace, setSelectedTrace] = useState<TraceRecord | null>(null);
  const [paymentRecords, setPaymentRecords] = useState<PaymentBlockchainRecord[]>([]);
  const [certificates, setCertificates] = useState<LedgerCertificate[]>([]);
  const [recentBlocks, setRecentBlocks] = useState<ChainBlockRecord[]>([]);

  // Unified search / verification state
  const [searchCode, setSearchCode] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [lookupResult, setLookupResult] = useState<any>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<string>('');

  // Create Batch & Log Event modals (Farmer / FPO / Admin)
  const canWriteTrace = role === 'farmer' || role === 'fpo' || role === 'admin';
  const [showCreateBatch, setShowCreateBatch] = useState(false);
  const [batchForm, setBatchForm] = useState({
    product: 'Tomato',
    origin: 'Nashik, Maharashtra',
    quantity: '25',
    unit: 'qtl',
    qualityGrade: 'A',
    harvestDate: new Date().toISOString().slice(0, 10),
  });
  const [creatingBatch, setCreatingBatch] = useState(false);
  const [batchError, setBatchError] = useState('');

  const [showAddEvent, setShowAddEvent] = useState(false);
  const [eventForm, setEventForm] = useState({
    eventType: 'QUALITY_CHECKED',
    location: '',
    description: '',
  });
  const [addingEvent, setAddingEvent] = useState(false);
  const [eventError, setEventError] = useState('');

  const copyValue = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => null);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, traceRes, contractRes, paymentRes, certRes, recRes, verifyRes] = await Promise.allSettled([
        httpBlockchain.getDashboard(),
        httpBlockchain.getTraces(),
        httpBlockchain.getContracts(),
        httpBlockchain.getPayments(),
        httpBlockchain.getCertificates(),
        httpBlockchain.getRecords(),
        httpBlockchain.verifyChain(),
      ]);

      if (dashRes.status === 'fulfilled' && dashRes.value?.success) {
        setDashboard(dashRes.value.data);
        if (dashRes.value.data?.chainIntegrity) {
          setChainIntegrity(dashRes.value.data.chainIntegrity);
        }
      }
      if (traceRes.status === 'fulfilled' && traceRes.value?.success) {
        const list = traceRes.value.data || [];
        setTraces(list);
        setSelectedTrace((prev) => (prev ? (list.find((t: TraceRecord) => t.id === prev.id) ?? list[0] ?? null) : (list[0] ?? null)));
      }
      if (contractRes.status === 'fulfilled' && contractRes.value?.success) {
        setContracts(contractRes.value.data || []);
      }
      if (paymentRes.status === 'fulfilled' && paymentRes.value?.success) {
        setPaymentRecords(paymentRes.value.data || []);
      }
      if (certRes.status === 'fulfilled' && certRes.value?.success) {
        setCertificates(certRes.value.data || []);
      }
      if (recRes.status === 'fulfilled' && recRes.value?.success) {
        const raw = Array.isArray(recRes.value.data) ? recRes.value.data : [];
        setRecentBlocks(raw.slice(0, 8));
      }
      if (verifyRes.status === 'fulfilled' && verifyRes.value?.success) {
        const v = verifyRes.value.data ?? verifyRes.value;
        if (typeof v?.valid === 'boolean') setChainIntegrity(v);
      }
    } catch {
      // Keep whatever loaded successfully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const runLookup = async (queryInput?: string) => {
    const q = (queryInput ?? searchCode).trim();
    if (!q) return;
    setSearchCode(q);
    setSearching(true);
    setSearchError('');
    try {
      const res = await httpBlockchain.lookup(q);
      if (!res?.success || !res?.data?.found) {
        setLookupResult(null);
        setSearchError(res?.message || `No batch, certificate, order, or block hash matched "${q}".`);
        setActiveTab('verify');
        return;
      }
      setLookupResult(res.data);
      if (res.data.trace) {
        setSelectedTrace(res.data.trace);
      }
      if (res.data.chainIntegrity) {
        setChainIntegrity(res.data.chainIntegrity);
      }
      setActiveTab('verify');
    } catch (err) {
      setLookupResult(null);
      setSearchError(err instanceof Error ? err.message : 'Verification lookup failed.');
      setActiveTab('verify');
    } finally {
      setSearching(false);
    }
  };

  const handleVerifyIntegrity = async () => {
    const res = await httpBlockchain.verifyChain();
    const v = res?.data ?? res;
    if (typeof v?.valid === 'boolean') {
      setChainIntegrity(v);
      setBanner(
        v.valid
          ? `Cryptographic chain audit passed across ${v.totalBlocks ?? dashboard?.totalBlocks ?? 0} blocks.`
          : `Chain integrity warning at block #${v.brokenAt ?? '?'}.`,
      );
    }
  };

  const handleCreateBatch = async () => {
    if (!batchForm.product.trim() || !batchForm.origin.trim()) {
      setBatchError('Crop name and origin location are required.');
      return;
    }
    setCreatingBatch(true);
    setBatchError('');
    try {
      const res = await httpBlockchain.createTrace({
        product: batchForm.product.trim(),
        origin: batchForm.origin.trim(),
        quantity: Math.max(1, Number(batchForm.quantity) || 10),
        unit: batchForm.unit,
        qualityGrade: batchForm.qualityGrade,
        harvestDate: batchForm.harvestDate,
      });
      if (!res?.success) {
        throw new Error(res?.message || 'Could not create trace batch.');
      }
      setShowCreateBatch(false);
      await loadData();
      setActiveTab('provenance');
      setBanner(`Batch ${res.data?.batchCode ?? ''} recorded on the blockchain.`);
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : 'Could not create trace batch.');
    } finally {
      setCreatingBatch(false);
    }
  };

  const handleAddEvent = async () => {
    if (!selectedTrace || !eventForm.description.trim()) {
      setEventError('Select a batch and enter an event description.');
      return;
    }
    setAddingEvent(true);
    setEventError('');
    try {
      const res = await httpBlockchain.addTraceEvent(selectedTrace.batchCode, {
        eventType: eventForm.eventType,
        location: eventForm.location.trim() || selectedTrace.currentHolder || selectedTrace.origin,
        description: eventForm.description.trim(),
      });
      if (!res?.success) {
        throw new Error(res?.message || 'Could not log stage event.');
      }
      setShowAddEvent(false);
      setEventForm({ eventType: 'QUALITY_CHECKED', location: '', description: '' });
      await loadData();
      setBanner(`Logged ${eventForm.eventType} onto ${selectedTrace.batchCode} with SHA-256 block proof.`);
    } catch (err) {
      setEventError(err instanceof Error ? err.message : 'Could not log stage event.');
    } finally {
      setAddingEvent(false);
    }
  };

  const handleVerifySelectedBatch = async (batchCode: string) => {
    const res = await httpBlockchain.verifyTrace(batchCode);
    if (res?.success && res.data) {
      setBanner(
        res.data.verified
          ? `Batch ${batchCode} verified: all ${res.data.stagesCount} stage hashes & chain blocks are intact.`
          : `Batch ${batchCode} has pending/unverified stage hashes.`,
      );
      await loadData();
    }
  };

  const filteredContracts = contractFilter === 'ALL'
    ? contracts
    : contracts.filter((c) => c.type === contractFilter);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: Activity },
    { id: 'provenance', label: 'Provenance', icon: Search },
    { id: 'contracts', label: 'Contracts', icon: FileText },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'certification', label: 'Certs', icon: Award },
    { id: 'verify', label: 'Verify', icon: Shield },
  ] as const;

  const isChainValid = chainIntegrity ? chainIntegrity.valid : true;

  return (
    <DashboardLayout role={role}>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="font-display font-bold text-2xl text-foreground">Blockchain Verify</h1>
          <p className="text-foreground-secondary text-sm">
            SHA-256 immutable supply chain traceability, quality certificates, and escrow proofs
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleVerifyIntegrity}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors ${
              isChainValid
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                : 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${isChainValid ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
            {isChainValid
              ? `Chain Intact · ${chainIntegrity?.totalBlocks ?? dashboard?.totalBlocks ?? 0} Blocks`
              : `Integrity Alert · Block #${chainIntegrity?.brokenAt ?? '?'}`}
          </button>
          {canWriteTrace && (
            <button
              type="button"
              onClick={() => { setBatchError(''); setShowCreateBatch(true); }}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-brand-fresh text-brand-dark text-xs font-semibold hover:bg-[#8cba36]"
            >
              <Plus size={14} /> New Batch
            </button>
          )}
        </div>
      </div>

      {banner && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 flex items-center justify-between gap-3">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner('')} className="opacity-70 hover:opacity-100">
            <X size={15} />
          </button>
        </div>
      )}

      <div className="mb-6 flex items-center justify-between flex-wrap gap-4">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm transition-all ${
                activeTab === tab.id
                  ? 'bg-brand-deep text-white shadow-lg'
                  : 'bg-white border border-border text-foreground-secondary hover:bg-brand-sage/10'
              }`}
            >
              <tab.icon size={16} />
              {tab.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground-secondary" />
            <input
              value={searchCode}
              onChange={(e) => setSearchCode(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && runLookup()}
              placeholder="Batch code, cert ID, order # or hash..."
              className="h-10 pl-9 pr-4 rounded-xl bg-white border border-border text-foreground text-sm focus:outline-none focus:border-brand-fresh w-72"
            />
          </div>
          <button
            onClick={() => runLookup()}
            disabled={searching}
            className="h-10 px-5 rounded-xl bg-brand-deep text-white font-semibold text-sm hover:bg-[#1c2e24] transition-colors disabled:opacity-60"
          >
            {searching ? 'Checking…' : 'Track'}
          </button>
          <button
            onClick={loadData}
            className="flex items-center gap-2 h-10 px-4 rounded-xl bg-white border border-border text-foreground-secondary text-sm font-semibold hover:bg-brand-sage/10 transition-all"
            title="Refresh blockchain data"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {activeTab === 'overview' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {[
              { label: 'Chain Blocks', value: dashboard?.totalBlocks ?? 0, icon: Layers, color: 'text-purple-600', bg: 'bg-purple-50' },
              { label: 'Trace Batches', value: dashboard?.totalBatches ?? traces.length, icon: Shield, color: 'text-blue-600', bg: 'bg-blue-50' },
              { label: 'Certificates', value: dashboard?.totalCertificates ?? certificates.length, icon: Award, color: 'text-emerald-600', bg: 'bg-emerald-50' },
              { label: 'Contracts', value: contracts.length, icon: FileText, color: 'text-amber-600', bg: 'bg-amber-50' },
              { label: 'Avg Trust Score', value: `${dashboard?.avgTrustScore ?? 0}%`, icon: CheckCircle, color: 'text-brand-deep', bg: 'bg-brand-sage/10' },
            ].map((kpi, i) => (
              <div key={i} className={`${kpi.bg} rounded-2xl p-5 border border-transparent`}>
                <kpi.icon size={20} className={kpi.color} />
                <p className="text-2xl font-black text-foreground mt-2">{kpi.value}</p>
                <p className="text-xs font-medium text-foreground-secondary">{kpi.label}</p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-border">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-foreground text-lg">Recent Traceability Batches</h3>
                <span className="text-xs text-foreground-secondary">{traces.length} batches in scope</span>
              </div>
              <div className="space-y-3">
                {traces.slice(0, 6).map((t) => {
                  const verifiedBatch = Boolean(t.verified ?? (t.journey?.length > 0 && t.journey.every((j) => j.verified)));
                  return (
                    <div
                      key={t.id}
                      className="flex items-center justify-between p-4 rounded-xl border border-border/60 hover:bg-background-secondary/40 transition-colors cursor-pointer"
                      onClick={() => { setSelectedTrace(t); setActiveTab('provenance'); }}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                          <Shield size={20} className="text-blue-600" />
                        </div>
                        <div>
                          <p className="font-bold text-foreground">{t.product}</p>
                          <p className="text-xs text-foreground-secondary font-mono">
                            {t.batchCode} • {t.farmerName} • Grade {t.qualityGrade}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-foreground-secondary">
                          {t.journey?.length ?? 0} stage{(t.journey?.length ?? 0) === 1 ? '' : 's'}
                        </span>
                        <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                          verifiedBatch
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}>
                          {verifiedBatch ? 'VERIFIED' : 'IN PROGRESS'}
                        </span>
                      </div>
                    </div>
                  );
                })}
                {traces.length === 0 && (
                  <div className="text-center py-10">
                    <Shield size={40} className="mx-auto mb-3 text-foreground-secondary opacity-30" />
                    <p className="text-foreground-secondary font-medium">No trace batches yet for this account</p>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-border">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-foreground text-lg">Latest Chain Blocks</h3>
                <button
                  type="button"
                  onClick={handleVerifyIntegrity}
                  className="text-xs font-semibold text-brand-deep hover:underline"
                >
                  Audit Chain
                </button>
              </div>
              <div className="space-y-2.5">
                {recentBlocks.length === 0 ? (
                  <p className="text-xs text-foreground-secondary py-6 text-center">No blocks recorded yet.</p>
                ) : recentBlocks.map((b) => (
                  <div
                    key={b.id}
                    onClick={() => runLookup(b.hash)}
                    className="p-3 rounded-xl border border-border/60 hover:border-brand-fresh cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-brand-deep">Block #{b.blockNumber}</span>
                      <span className="px-2 py-0.5 rounded bg-background-secondary text-[10px] font-semibold text-foreground-secondary">
                        {b.entityType}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-foreground-muted mt-1 truncate">
                      {b.hash}
                    </div>
                    <div className="text-[10px] text-foreground-secondary mt-0.5">
                      {new Date(b.timestamp).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {activeTab === 'provenance' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          {traces.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl p-4 border border-border">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-xs font-semibold text-foreground-secondary">Select Batch:</span>
                <select
                  value={selectedTrace?.id ?? ''}
                  onChange={(e) => setSelectedTrace(traces.find((t) => t.id === e.target.value) ?? null)}
                  className="h-9 px-3 rounded-xl border border-border bg-white text-sm font-mono"
                >
                  {traces.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.batchCode} · {t.product} ({t.farmerName})
                    </option>
                  ))}
                </select>
              </div>
              {selectedTrace && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyValue(selectedTrace.batchCode, selectedTrace.batchCode)}
                    className="h-9 px-3 rounded-xl border border-border text-xs font-semibold hover:border-brand-fresh flex items-center gap-1.5"
                  >
                    <Copy size={13} />
                    {copiedKey === selectedTrace.batchCode ? 'Copied' : 'Copy Code'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVerifySelectedBatch(selectedTrace.batchCode)}
                    className="h-9 px-3 rounded-xl border border-border text-xs font-semibold text-brand-deep hover:border-brand-fresh flex items-center gap-1.5"
                  >
                    <Shield size={13} /> Verify Hashes
                  </button>
                  {canWriteTrace && (
                    <button
                      type="button"
                      onClick={() => {
                        setEventError('');
                        setEventForm({
                          eventType: 'QUALITY_CHECKED',
                          location: selectedTrace.currentHolder || selectedTrace.origin,
                          description: '',
                        });
                        setShowAddEvent(true);
                      }}
                      className="h-9 px-3.5 rounded-xl bg-brand-deep text-white text-xs font-semibold hover:bg-[#1c2e24] flex items-center gap-1.5"
                    >
                      <Plus size={13} /> Log Stage Event
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {selectedTrace ? (
            <div className="bg-white rounded-2xl p-6 border border-border">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="font-black text-xl text-foreground">{selectedTrace.product}</h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-brand-fresh/15 text-brand-primary text-xs font-bold">
                      Grade {selectedTrace.qualityGrade}
                    </span>
                    {selectedTrace.nftCertId && (
                      <button
                        type="button"
                        onClick={() => runLookup(selectedTrace.nftCertId)}
                        className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-mono font-semibold hover:bg-emerald-100"
                      >
                        {selectedTrace.nftCertId}
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-foreground-secondary font-mono mt-1">
                    {selectedTrace.batchCode} · Farmer: {selectedTrace.farmerName} · Origin: {selectedTrace.origin}
                  </p>
                </div>
                <div className="flex items-center gap-5">
                  <div className="text-right">
                    <p className="text-2xl font-black text-emerald-600">{selectedTrace.trustScore}%</p>
                    <p className="text-xs text-foreground-secondary">Trust Score</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-foreground">{(selectedTrace.consumerViews ?? 0).toLocaleString()}</p>
                    <p className="text-xs text-foreground-secondary">Verify Views</p>
                  </div>
                </div>
              </div>

              {(selectedTrace.journey ?? []).length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-foreground-secondary">
                  No stage events logged for this batch yet. Use <strong>Log Stage Event</strong> above to record harvest, grading, or dispatch proofs.
                </div>
              ) : (
                <div className="relative pl-8">
                  <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-border" />
                  <div className="space-y-5">
                    {(selectedTrace.journey ?? []).map((step, i) => (
                      <div key={i} className="relative">
                        <div className={`absolute -left-4 w-8 h-8 rounded-full flex items-center justify-center ${step.verified ? 'bg-emerald-500' : 'bg-amber-500'}`}>
                          {step.verified ? <CheckCircle size={16} className="text-white" /> : <AlertTriangle size={16} className="text-white" />}
                        </div>
                        <div className="bg-background-secondary/40 border border-border/60 rounded-xl p-4 ml-2">
                          <div className="flex items-center justify-between mb-1">
                            <h4 className="font-bold text-foreground">{step.stage}</h4>
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${step.verified ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                              {step.verified ? 'HASH VERIFIED' : 'LOCAL EVENT'}
                            </span>
                          </div>
                          <p className="text-sm text-foreground-secondary">{step.location}</p>
                          <p className="text-xs text-foreground-secondary mt-1">{step.actor} • {new Date(step.timestamp).toLocaleString()}</p>
                          <div className="flex items-center gap-2 mt-1.5">
                            <span className="text-xs font-mono text-foreground-muted">{step.hash.slice(0, 32)}...</span>
                            <button
                              type="button"
                              onClick={() => copyValue(`step-${i}`, step.hash)}
                              className="text-[10px] text-brand-deep hover:underline"
                            >
                              {copiedKey === `step-${i}` ? 'Copied' : 'Copy hash'}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-16 text-center border border-border">
              <Search size={48} className="mx-auto mb-4 text-foreground-secondary opacity-30" />
              <p className="text-foreground-secondary font-medium">Enter a batch code or click a record in Overview</p>
            </div>
          )}
        </motion.div>
      )}

      {activeTab === 'contracts' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <div className="flex gap-2 flex-wrap">
            {([
              ['ALL', `All (${contracts.length})`],
              ['PAYMENT_ESCROW', `Payment Escrow (${contracts.filter((c) => c.type === 'PAYMENT_ESCROW').length})`],
              ['QUALITY_GUARANTEE', `Quality Guarantee (${contracts.filter((c) => c.type === 'QUALITY_GUARANTEE').length})`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setContractFilter(key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                  contractFilter === key
                    ? 'bg-brand-deep text-white'
                    : 'bg-white border border-border text-foreground-secondary hover:text-foreground'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filteredContracts.length === 0 && (
            <div className="bg-white rounded-2xl p-16 text-center border border-border">
              <FileText size={40} className="mx-auto mb-3 text-foreground-secondary opacity-30" />
              <p className="text-foreground-secondary font-medium">No contracts yet</p>
              <p className="text-xs text-foreground-secondary mt-1">
                Escrow agreements and quality guarantees appear here once an order is placed or a certificate is issued.
              </p>
            </div>
          )}
          {filteredContracts.map((c) => (
            <div key={c.id} className="bg-white rounded-2xl p-6 border border-border">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${c.status === 'ACTIVE' ? 'bg-blue-100' : c.status === 'DISPUTED' ? 'bg-red-100' : 'bg-emerald-100'}`}>
                    <FileText size={20} className={c.status === 'ACTIVE' ? 'text-blue-600' : c.status === 'DISPUTED' ? 'text-red-600' : 'text-emerald-600'} />
                  </div>
                  <div>
                    <h4 className="font-black text-foreground">{c.name}</h4>
                    <p className="text-xs text-foreground-secondary font-mono">
                      {c.id}
                      {c.parties?.length ? ` · ${c.parties.join(' ↔ ')}` : ''}
                      {c.blockNumber ? ` · Block #${c.blockNumber}` : ''}
                    </p>
                  </div>
                </div>
                <span className={`text-xs font-bold px-3 py-1 rounded-xl ${
                  c.status === 'ACTIVE' ? 'bg-blue-100 text-blue-700'
                    : c.status === 'DISPUTED' ? 'bg-red-100 text-red-700'
                      : 'bg-emerald-100 text-emerald-700'
                }`}>
                  {c.status}
                </span>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                {c.conditions.map((cond, i) => (
                  <div key={i} className={`p-3 rounded-xl ${cond.status === 'met' ? 'bg-emerald-50 border border-emerald-200' : 'bg-background-secondary/50 border border-border/50'}`}>
                    <p className="text-xs font-semibold text-foreground-secondary mb-1.5">{cond.name}</p>
                    <div className="h-1.5 bg-border rounded-full overflow-hidden">
                      <div className={`h-full ${cond.status === 'met' ? 'bg-emerald-500' : 'bg-blue-500'} rounded-full`} style={{ width: `${cond.progress}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex gap-6 text-sm">
                  <div><span className="font-bold text-foreground">{c.executions}</span> <span className="text-foreground-secondary">executions</span></div>
                  {c.totalValue > 0 && (
                    <div><span className="font-bold text-emerald-600">₹{c.totalValue.toLocaleString('en-IN')}</span> <span className="text-foreground-secondary">escrow value</span></div>
                  )}
                </div>
                {c.reference && (
                  <button
                    type="button"
                    onClick={() => runLookup(c.reference)}
                    className="text-xs font-semibold text-brand-deep hover:underline flex items-center gap-1"
                  >
                    <Link2 size={13} /> Inspect Proof
                  </button>
                )}
              </div>
            </div>
          ))}
        </motion.div>
      )}

      {activeTab === 'payments' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <div className="bg-white rounded-2xl p-6 border border-border">
            <h3 className="font-bold text-foreground text-lg mb-2">Payment Escrow on Blockchain</h3>
            <p className="text-sm text-foreground-secondary mb-6">
              Track payment status, escrow state, counterparties, and SHA-256 block proofs for all scoped orders.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/60 bg-background-secondary/40 text-foreground-secondary text-xs uppercase tracking-wider">
                    <th className="py-3 px-4 text-left">Order ID</th>
                    <th className="py-3 px-4 text-left">Crop &amp; Parties</th>
                    <th className="py-3 px-4 text-left">Amount</th>
                    <th className="py-3 px-4 text-left">Escrow</th>
                    <th className="py-3 px-4 text-left">Delivery</th>
                    <th className="py-3 px-4 text-left">Hash</th>
                    <th className="py-3 px-4 text-left">Block</th>
                    <th className="py-3 px-4 text-left">Verified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {paymentRecords.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-sm text-foreground-secondary">
                        No payment proofs yet — pay for an order to record it on the ledger.
                      </td>
                    </tr>
                  )}
                  {paymentRecords.map((p) => (
                    <tr key={p.id} className="hover:bg-background-secondary/30 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-brand-deep">
                        <button type="button" onClick={() => runLookup(p.orderId)} className="hover:underline">
                          {p.orderId}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-foreground text-xs">{p.cropName || 'Produce'}</div>
                        <div className="text-[11px] text-foreground-secondary">{p.parties.join(' → ')}</div>
                      </td>
                      <td className="py-3 px-4 font-mono">₹{p.amount.toLocaleString('en-IN')}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${
                          p.escrowStatus === 'RELEASED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                          p.escrowStatus === 'HELD' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                          p.escrowStatus === 'REFUNDED' ? 'bg-gray-50 text-gray-600 border-gray-200' :
                          'bg-amber-50 text-amber-700 border-amber-200'
                        }`}>{p.escrowStatus}</span>
                      </td>
                      <td className="py-3 px-4 text-xs">{p.deliveryStatus}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-foreground-muted">{p.transactionHash.slice(0, 18)}...</span>
                          <button
                            type="button"
                            onClick={() => copyValue(p.id, p.transactionHash)}
                            className="w-6 h-6 rounded bg-white border border-border flex items-center justify-center hover:border-brand-fresh"
                            title="Copy transaction hash"
                          >
                            <Copy className="w-3 h-3 text-foreground-secondary" />
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">{p.blockNumber ? `#${p.blockNumber}` : '—'}</td>
                      <td className="py-3 px-4">
                        {p.verified ? <CheckCircle className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-amber-600" />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {activeTab === 'certification' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="bg-white rounded-2xl p-6 border border-border">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="font-bold text-foreground text-lg">Quality Certificates on Chain</h3>
                <p className="text-xs text-foreground-secondary mt-0.5">
                  SHA-256 verified quality certificates issued from vision scans and inspections
                </p>
              </div>
              <span className="text-xs font-mono text-foreground-secondary">{certificates.length} certificates</span>
            </div>
            <div className="space-y-4">
              {certificates.length > 0 ? certificates.map((cert) => (
                <div key={cert.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-emerald-50/50 border border-emerald-200">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
                      <Award size={24} className="text-emerald-700" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-black text-foreground">{cert.cropName} · Grade {cert.grade}</h4>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-xs font-mono font-semibold text-emerald-700">
                          {cert.certificateNumber}
                        </span>
                        {cert.blockNumber && (
                          <span className="text-[11px] font-mono text-foreground-secondary">Block #{cert.blockNumber}</span>
                        )}
                      </div>
                      <p className="text-xs text-foreground-secondary mt-1">
                        Farmer: {cert.farmerName} · Score {cert.overallScore}/100 · Issued {new Date(cert.issuedAt).toLocaleDateString('en-IN')}
                      </p>
                      <p className="text-[11px] font-mono text-foreground-muted mt-1">
                        Hash: {cert.verificationHash.slice(0, 36)}...
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadDocument(cert.pdfUrl, `quality-certificate-${cert.certificateNumber}.pdf`)}
                      className="h-9 px-3.5 rounded-xl border border-border bg-white text-xs font-semibold text-foreground hover:border-brand-fresh flex items-center gap-1.5"
                    >
                      <Download size={14} /> PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => runLookup(cert.certificateNumber)}
                      className="h-9 px-3.5 rounded-xl bg-brand-deep text-white text-xs font-semibold hover:bg-[#1c2e24] flex items-center gap-1.5"
                    >
                      <Shield size={14} /> Verify
                    </button>
                  </div>
                </div>
              )) : (
                <div className="text-center py-12">
                  <Award size={40} className="mx-auto mb-3 text-foreground-secondary opacity-30" />
                  <p className="text-foreground-secondary font-medium">No certifications found</p>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}

      {activeTab === 'verify' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="bg-white rounded-2xl p-6 border border-border max-w-2xl mx-auto">
            <h3 className="font-black text-xl text-foreground mb-2">Verify Supply Chain Authenticity</h3>
            <p className="text-sm text-foreground-secondary mb-6">
              Enter a Batch Code (`KNX-TMT-2026-...`), Certificate ID (`KNX-QC-...` / `CERT-...`), Order Number (`KNX-...`), or SHA-256 Block Hash
            </p>
            <div className="flex gap-3 mb-6">
              <input
                value={searchCode}
                onChange={(e) => setSearchCode(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && runLookup()}
                placeholder="e.g., KNX-TMT-2026-01000 or KNX-QC-2026-00144"
                className="flex-1 h-12 px-4 rounded-xl bg-background-secondary/30 border border-border text-foreground font-mono text-sm focus:outline-none focus:border-brand-fresh"
              />
              <button
                onClick={() => runLookup()}
                disabled={searching}
                className="h-12 px-6 rounded-xl bg-brand-deep text-white font-bold hover:bg-[#1c2e24] transition-colors disabled:opacity-60"
              >
                {searching ? 'Verifying…' : 'Verify'}
              </button>
            </div>

            {searchError && (
              <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2.5 mb-4">
                <AlertTriangle size={18} className="shrink-0" />
                <span>{searchError}</span>
              </div>
            )}

            {lookupResult && (
              <div className={`p-5 rounded-2xl border ${lookupResult.verified ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3">
                    {lookupResult.verified
                      ? <CheckCircle className="text-emerald-600" size={24} />
                      : <AlertTriangle className="text-amber-600" size={24} />}
                    <div>
                      <h4 className={`font-black ${lookupResult.verified ? 'text-emerald-800' : 'text-amber-800'}`}>
                        {lookupResult.verified ? 'Cryptographically Verified' : 'Recorded (Pending Full Verification)'}
                      </h4>
                      <p className="text-xs font-mono text-foreground-secondary">
                        Match type: {lookupResult.lookupType} · Query: {lookupResult.query}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white text-xs font-mono font-semibold border border-border">
                    {lookupResult.chainIntegrity?.valid ? 'Chain Intact' : 'Chain Alert'}
                  </span>
                </div>

                {lookupResult.trace && (
                  <div className="bg-white/90 rounded-xl p-4 mb-3 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-foreground-secondary">Batch / Product:</span>
                      <span className="font-bold text-foreground">{lookupResult.trace.batchCode} — {lookupResult.trace.product}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-foreground-secondary">Farmer &amp; Origin:</span>
                      <span className="text-foreground">{lookupResult.trace.farmerName} · {lookupResult.trace.origin}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-foreground-secondary">Trust Score &amp; Stages:</span>
                      <span className="font-mono font-bold text-emerald-700">{lookupResult.trace.trustScore}% · {lookupResult.trace.journey?.length ?? 0} stages</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setSelectedTrace(lookupResult.trace); setActiveTab('provenance'); }}
                      className="text-xs font-semibold text-brand-deep hover:underline pt-1"
                    >
                      View Full Provenance Timeline →
                    </button>
                  </div>
                )}

                {lookupResult.certificate && (
                  <div className="bg-white/90 rounded-xl p-4 mb-3 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-foreground-secondary">Certificate:</span>
                      <span className="font-mono font-bold text-foreground">{lookupResult.certificate.certificateNumber}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-foreground-secondary">Crop &amp; Grade:</span>
                      <span className="font-semibold">{lookupResult.certificate.cropName} · Grade {lookupResult.certificate.grade} ({lookupResult.certificate.overallScore}/100)</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-foreground-secondary">Hash:</span>
                      <span className="font-mono text-xs">{lookupResult.certificate.verificationHash.slice(0, 28)}...</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadDocument(lookupResult.certificate.pdfUrl, `quality-certificate-${lookupResult.certificate.certificateNumber}.pdf`)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-deep hover:underline pt-1"
                    >
                      <Download size={13} /> Download Official Certificate PDF
                    </button>
                  </div>
                )}

                {lookupResult.order && (
                  <div className="bg-white/90 rounded-xl p-4 mb-3 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-foreground-secondary">Order:</span>
                      <span className="font-mono font-bold">{lookupResult.order.orderNumber} ({lookupResult.order.status})</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-foreground-secondary">Parties:</span>
                      <span>{lookupResult.order.buyerName} ↔ {lookupResult.order.sellerName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-foreground-secondary">Escrow / Amount:</span>
                      <span className="font-mono">{lookupResult.order.escrowStatus} · ₹{Number(lookupResult.order.totalAmount || 0).toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                )}

                {lookupResult.record && (
                  <div className="bg-white/90 rounded-xl p-4 text-xs font-mono space-y-1">
                    <div className="font-semibold text-foreground">
                      Block #{lookupResult.record.blockNumber} · {lookupResult.record.entityType}
                    </div>
                    <div className="text-foreground-secondary truncate">Hash: {lookupResult.record.hash}</div>
                    {lookupResult.record.previousHash && (
                      <div className="text-foreground-muted truncate">Prev: {lookupResult.record.previousHash}</div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* Create Traceability Batch Modal */}
      {showCreateBatch && (
        <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => !creatingBatch && setShowCreateBatch(false)}>
          <div className="bg-white rounded-3xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-lg text-foreground">Create Traceability Batch</h3>
              <button type="button" onClick={() => setShowCreateBatch(false)} className="text-foreground-muted"><X size={18} /></button>
            </div>
            <div className="space-y-3 text-sm">
              <label className="block">
                <span className="text-xs font-semibold text-foreground-secondary">Crop</span>
                <input value={batchForm.product} onChange={(e) => setBatchForm({ ...batchForm, product: e.target.value })} className="mt-1 w-full h-10 px-3 rounded-xl border border-border" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-foreground-secondary">Origin Location</span>
                <input value={batchForm.origin} onChange={(e) => setBatchForm({ ...batchForm, origin: e.target.value })} className="mt-1 w-full h-10 px-3 rounded-xl border border-border" />
              </label>
              <div className="grid grid-cols-3 gap-2">
                <label className="block">
                  <span className="text-xs font-semibold text-foreground-secondary">Quantity</span>
                  <input type="number" min={1} value={batchForm.quantity} onChange={(e) => setBatchForm({ ...batchForm, quantity: e.target.value })} className="mt-1 w-full h-10 px-3 rounded-xl border border-border" />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-foreground-secondary">Unit</span>
                  <select value={batchForm.unit} onChange={(e) => setBatchForm({ ...batchForm, unit: e.target.value })} className="mt-1 w-full h-10 px-3 rounded-xl border border-border bg-white">
                    <option value="qtl">qtl</option>
                    <option value="kg">kg</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-foreground-secondary">Grade</span>
                  <select value={batchForm.qualityGrade} onChange={(e) => setBatchForm({ ...batchForm, qualityGrade: e.target.value })} className="mt-1 w-full h-10 px-3 rounded-xl border border-border bg-white">
                    <option value="A+">A+</option>
                    <option value="A">A</option>
                    <option value="B+">B+</option>
                    <option value="B">B</option>
                    <option value="C">C</option>
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-semibold text-foreground-secondary">Harvest Date</span>
                <input type="date" value={batchForm.harvestDate} onChange={(e) => setBatchForm({ ...batchForm, harvestDate: e.target.value })} className="mt-1 w-full h-10 px-3 rounded-xl border border-border" />
              </label>
              {batchError && <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs">{batchError}</div>}
              <button
                type="button"
                onClick={handleCreateBatch}
                disabled={creatingBatch}
                className="w-full h-11 rounded-full bg-brand-fresh text-brand-dark font-semibold hover:bg-[#8cba36] flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {creatingBatch && <Loader2 size={15} className="animate-spin" />}
                Create &amp; Hash on Chain
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Log Stage Event Modal */}
      {showAddEvent && selectedTrace && (
        <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => !addingEvent && setShowAddEvent(false)}>
          <div className="bg-white rounded-3xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-lg text-foreground">Log Stage on {selectedTrace.batchCode}</h3>
              <button type="button" onClick={() => setShowAddEvent(false)} className="text-foreground-muted"><X size={18} /></button>
            </div>
            <div className="space-y-3 text-sm">
              <label className="block">
                <span className="text-xs font-semibold text-foreground-secondary">Stage Event</span>
                <select value={eventForm.eventType} onChange={(e) => setEventForm({ ...eventForm, eventType: e.target.value })} className="mt-1 w-full h-10 px-3 rounded-xl border border-border bg-white">
                  <option value="QUALITY_CHECKED">QUALITY_CHECKED</option>
                  <option value="AGGREGATED">AGGREGATED</option>
                  <option value="PACKED">PACKED</option>
                  <option value="PICKED_UP">PICKED_UP</option>
                  <option value="IN_TRANSIT">IN_TRANSIT</option>
                  <option value="SHIPPED">SHIPPED</option>
                  <option value="DELIVERED">DELIVERED</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-foreground-secondary">Location</span>
                <input value={eventForm.location} onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })} placeholder="e.g. Nashik Packhouse" className="mt-1 w-full h-10 px-3 rounded-xl border border-border" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-foreground-secondary">Description</span>
                <textarea value={eventForm.description} onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })} rows={2} placeholder="e.g. Graded Grade A+ and sealed in 25kg crates" className="mt-1 w-full p-3 rounded-xl border border-border text-sm" />
              </label>
              {eventError && <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs">{eventError}</div>}
              <button
                type="button"
                onClick={handleAddEvent}
                disabled={addingEvent}
                className="w-full h-11 rounded-full bg-brand-deep text-white font-semibold hover:bg-[#1c2e24] flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {addingEvent && <Loader2 size={15} className="animate-spin" />}
                Hash &amp; Append Event
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};
