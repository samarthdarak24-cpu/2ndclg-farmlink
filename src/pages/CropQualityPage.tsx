import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Camera, Upload, Eye, Award, CheckCircle, AlertTriangle, RefreshCw, QrCode, Download, BarChart3, Star, TrendingUp } from 'lucide-react';
import { httpQuality } from '../system/http';
import { useSystem } from '../system/SystemContext';
import { DashboardLayout } from '../components/dashboard/DashboardLayout';
import { Loading } from '../components/ui/Loading';
import { ErrorState } from '../components/ui/ErrorState';

interface QualityScan {
  id: string;
  crop: string;
  variety: string;
  grade: string;
  score: number;
  colorQuality: number;
  sizeUniformity: number;
  freshnessScore: number;
  defects: { type: string; severity: 'Low' | 'Medium' | 'High'; count: number }[];
  damagePercent: number;
  recommendations: string[];
  imageUrl?: string;
  producedAt: string;
  blockchainHash?: string;
  certificateId?: string;
}

const gradeColors: Record<string, string> = {
  'A+': 'bg-emerald-500', 'A': 'bg-blue-500', 'B+': 'bg-amber-500', 'B': 'bg-red-500',
};

const gradeLabels: Record<string, string> = {
  'A+': 'Premium', 'A': 'Grade A', 'B+': 'Grade B+', 'B': 'Grade B',
};

export const CropQualityPage: React.FC = () => {
  const { currentUser } = useSystem();
  const [activeTab, setActiveTab] = useState('overview');
  const [scans, setScans] = useState<QualityScan[]>([]);
  const [selectedScan, setSelectedScan] = useState<QualityScan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);
  const [certGenerating, setCertGenerating] = useState(false);
  const [scanForm, setScanForm] = useState({ crop: 'Grapes', variety: 'Thompson Seedless' });
  const [certResult, setCertResult] = useState<any>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadScans = async () => {
    try {
      const res = await httpQuality.getScans();
      if (res.success) setScans(res.data || []);
    } catch { /* ignore */ } finally { setLoading(false); }
  };

  useEffect(() => { loadScans(); }, []);

  const handleScan = async () => {
    if (!scanForm.crop) return;
    setScanning(true);
    setError('');
    try {
      const res = await httpQuality.scan({ crop: scanForm.crop, variety: scanForm.variety });
      if (res.success) {
        setScans(prev => [res.data, ...prev]);
        setSelectedScan(res.data);
        setActiveTab('results');
      } else setError(res.message || 'Scan failed');
    } catch { setError('Network error'); }
    finally { setScanning(false); }
  };

  const handleGenerateCert = async (scanId: string) => {
    setCertGenerating(true);
    try {
      const res = await httpQuality.getCertificate(scanId);
      if (res.success) {
        setCertResult(res.data);
        setSelectedScan(res.data.scan);
        setScans(prev => prev.map(s => s.id === scanId ? res.data.scan : s));
      }
    } finally { setCertGenerating(false); }
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'scanner', label: 'AI Scanner', icon: Camera },
    { id: 'results', label: 'Scan Results', icon: Eye },
    { id: 'certificates', label: 'Certificates', icon: Award },
  ];

  const avgScore = scans.length ? Math.round(scans.reduce((s, x) => s + x.score, 0) / scans.length) : 0;
  const aPlusCount = scans.filter(s => s.grade === 'A+').length;
  const defectRate = scans.length ? Math.round((scans.filter(s => s.defects.length > 0).length / scans.length) * 100) : 0;

  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={loadScans} />;

  return (
    <DashboardLayout role="farmer">
      <div className="flex items-end justify-between mb-6">
        <div><h1 className="font-display font-bold text-2xl text-foreground">Quality Verify</h1><p className="text-foreground-secondary text-sm">AI-powered crop quality detection & blockchain certification</p></div>
      </div>
      <div className="mb-6 flex items-center justify-between">
        <div className="flex gap-3">
          {tabs.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm transition-all ${
                activeTab === tab.id
                  ? 'bg-brand-deep text-white shadow-lg'
                  : 'bg-white border border-border text-foreground-secondary hover:bg-brand-sage/10'
              }`}>
              <tab.icon size={16} />
              {tab.label}
            </button>
          ))}
        </div>
        <button onClick={loadScans} className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm bg-white border border-border text-foreground-secondary hover:bg-brand-sage/10 transition-all">
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'overview' && (
          <motion.div key="overview" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Avg Quality Score', value: `${avgScore}%`, icon: Star, color: 'from-emerald-500 to-emerald-600' },
                { label: 'Total Scans', value: scans.length, icon: Camera, color: 'from-blue-500 to-blue-600' },
                { label: 'A+ Grade', value: aPlusCount, icon: Award, color: 'from-purple-500 to-pink-500' },
                { label: 'Defect Rate', value: `${defectRate}%`, icon: AlertTriangle, color: 'from-amber-500 to-orange-500' },
              ].map((kpi, i) => (
                <div key={i} className="bg-white rounded-2xl p-6 border border-border shadow-sm">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${kpi.color} flex items-center justify-center text-white mb-4`}>
                    <kpi.icon size={24} />
                  </div>
                  <p className="text-3xl font-black text-foreground">{kpi.value}</p>
                  <p className="text-xs font-medium text-foreground-secondary mt-1">{kpi.label}</p>
                </div>
              ))}
            </div>
            <div className="bg-white rounded-2xl p-6 border border-border">
              <h3 className="font-bold text-lg text-foreground mb-4">Recent Scans</h3>
              <div className="space-y-3">
                {scans.slice(0, 5).map(scan => (
                  <div key={scan.id} className="flex items-center justify-between p-4 rounded-xl bg-surface hover:bg-brand-sage/5 transition-colors cursor-pointer"
                    onClick={() => { setSelectedScan(scan); setActiveTab('results'); }}>
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-lg ${gradeColors[scan.grade] || 'bg-gray-500'} flex items-center justify-center text-white font-black text-sm`}>
                        {scan.grade}
                      </div>
                      <div>
                        <p className="font-semibold text-foreground">{scan.crop}</p>
                        <p className="text-xs text-foreground-secondary">{scan.producedAt?.split('T')[0]}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-black text-foreground">{scan.score}%</p>
                      {scan.certificateId && <span className="text-xs text-emerald-600 font-semibold">✓ Certified</span>}
                    </div>
                  </div>
                ))}
                {scans.length === 0 && (
                  <div className="text-center py-8 text-foreground-secondary">
                    <Camera size={40} className="mx-auto mb-3 opacity-30" />
                    <p className="font-medium">No scans yet. Use the AI Scanner to get started.</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'scanner' && (
          <motion.div key="scanner" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-lg mx-auto">
            <div className="bg-white rounded-3xl p-10 border border-border shadow-sm text-center">
              <div className="w-24 h-24 bg-brand-sage/10 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Camera size={48} className="text-brand-deep" />
              </div>
              <h2 className="text-2xl font-black text-foreground mb-2">Quality Verify Scanner</h2>
              <p className="text-foreground-secondary text-sm mb-8">Upload crop images for instant AI quality analysis & blockchain certification</p>

              <div className="space-y-4 text-left mb-8">
                <div>
                  <label className="block text-sm font-semibold text-foreground-secondary mb-1.5">Crop Name *</label>
                  <select value={scanForm.crop} onChange={e => setScanForm(f => ({ ...f, crop: e.target.value }))}
                    className="w-full h-12 px-4 rounded-xl bg-surface border border-border text-foreground focus:outline-none focus:border-brand-fresh font-medium">
                    {['Grapes', 'Tomato', 'Wheat', 'Rice', 'Onion', 'Potato', 'Mango', 'Banana', 'Cotton', 'Soybean'].map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground-secondary mb-1.5">Variety</label>
                  <input value={scanForm.variety} onChange={e => setScanForm(f => ({ ...f, variety: e.target.value }))}
                    placeholder="e.g., Thompson Seedless"
                    className="w-full h-12 px-4 rounded-xl bg-surface border border-border text-foreground focus:outline-none focus:border-brand-fresh font-medium" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground-secondary mb-1.5">Image (optional)</label>
                  <div className="w-full h-28 rounded-xl border-2 border-dashed border-border flex items-center justify-center cursor-pointer hover:border-brand-fresh transition-colors"
                    onClick={() => fileRef.current?.click()}>
                    <div className="text-center">
                      <Upload size={24} className="mx-auto mb-2 text-foreground-secondary" />
                      <p className="text-sm text-foreground-secondary font-medium">Click to upload image</p>
                    </div>
                  </div>
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" />
                </div>
              </div>

              <button onClick={handleScan} disabled={scanning || !scanForm.crop}
                className="w-full h-14 rounded-2xl bg-brand-deep text-white font-bold text-base hover:bg-[#1c2e24] transition-colors flex items-center justify-center gap-3 disabled:opacity-50">
                {scanning ? <><RefreshCw size={20} className="animate-spin" /> Scanning...</> : <><Camera size={20} /> Run Quality Scan</>}
              </button>
            </div>
          </motion.div>
        )}

        {activeTab === 'results' && (
          <motion.div key="results" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            {selectedScan ? (
              <div className="space-y-6">
                <div className="bg-white rounded-3xl p-8 border border-border">
                  <div className="flex items-start justify-between mb-6">
                    <div>
                      <div className="flex items-center gap-3 mb-2">
                        <span className={`px-3 py-1.5 rounded-xl text-white font-black text-sm ${gradeColors[selectedScan.grade] || 'bg-gray-500'}`}>
                          Grade {selectedScan.grade}
                        </span>
                        <span className="text-sm text-foreground-secondary font-medium">{selectedScan.crop} — {selectedScan.variety}</span>
                      </div>
                      <h2 className="text-3xl font-black text-foreground">{selectedScan.score}<span className="text-xl text-foreground-secondary">/100</span></h2>
                      <p className="text-sm text-foreground-secondary font-medium mt-1">{gradeLabels[selectedScan.grade]} Quality</p>
                    </div>
                    {!selectedScan.certificateId && (
                      <button onClick={() => handleGenerateCert(selectedScan.id)} disabled={certGenerating}
                        className="flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 text-white font-bold hover:bg-emerald-600 transition-colors disabled:opacity-50">
                        {certGenerating ? <RefreshCw size={16} className="animate-spin" /> : <Shield size={16} />}
                        {certGenerating ? 'Generating...' : 'Generate Certificate'}
                      </button>
                    )}
                  </div>

                  {certResult && (
                    <div className="mb-6 p-5 rounded-2xl bg-emerald-50 border border-emerald-200">
                      <div className="flex items-center gap-3 mb-3">
                        <Shield className="text-emerald-600" size={24} />
                        <h3 className="font-black text-emerald-800 text-lg">Blockchain Certificate Generated</h3>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div><span className="font-semibold text-emerald-700">Certificate ID</span><br /><span className="font-mono text-emerald-900">{certResult.certificateId}</span></div>
                        <div><span className="font-semibold text-emerald-700">QR Code</span><br /><span className="font-mono text-emerald-900">{certResult.qrCode}</span></div>
                        <div className="col-span-2"><span className="font-semibold text-emerald-700">Hash</span><br /><span className="font-mono text-emerald-900 break-all text-xs">{certResult.blockchainHash}</span></div>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-4 mb-6">
                    {[
                      { label: 'Color Quality', value: selectedScan.colorQuality, color: 'bg-emerald-500' },
                      { label: 'Size Uniformity', value: selectedScan.sizeUniformity, color: 'bg-blue-500' },
                      { label: 'Freshness Score', value: selectedScan.freshnessScore, color: 'bg-purple-500' },
                    ].map(m => (
                      <div key={m.label} className="bg-surface rounded-xl p-4">
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-xs font-semibold text-foreground-secondary">{m.label}</span>
                          <span className="font-black text-foreground">{m.value}%</span>
                        </div>
                        <div className="h-2 bg-border rounded-full overflow-hidden">
                          <div className={`h-full ${m.color} rounded-full transition-all`} style={{ width: `${m.value}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>

                  {selectedScan.defects.length > 0 && (
                    <div className="mb-6">
                      <h4 className="font-bold text-foreground mb-3">Defects Found</h4>
                      <div className="space-y-2">
                        {selectedScan.defects.map((d, i) => (
                          <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-amber-50 border border-amber-200">
                            <AlertTriangle size={16} className="text-amber-600" />
                            <span className="font-medium text-amber-800 text-sm flex-1">{d.type}</span>
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${
                              d.severity === 'High' ? 'bg-red-100 text-red-700' :
                              d.severity === 'Medium' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
                            }`}>{d.severity}</span>
                            <span className="text-sm font-bold text-amber-700">{d.count}x</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedScan.recommendations.length > 0 && (
                    <div>
                      <h4 className="font-bold text-foreground mb-3">AI Recommendations</h4>
                      <div className="space-y-2">
                        {selectedScan.recommendations.map((r, i) => (
                          <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-brand-sage/10 border border-brand-sage/20">
                            <CheckCircle size={16} className="text-brand-fresh mt-0.5" />
                            <span className="text-sm font-medium text-foreground">{r}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-3xl p-16 text-center border border-border">
                <Camera size={48} className="mx-auto mb-4 text-foreground-secondary opacity-30" />
                <p className="text-foreground-secondary font-medium">Select a scan from the Overview tab to view details</p>
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'certificates' && (
          <motion.div key="certificates" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className="bg-white rounded-3xl p-8 border border-border">
              <h3 className="font-bold text-lg text-foreground mb-6">Blockchain Certificates</h3>
              <div className="space-y-4">
                {scans.filter(s => s.certificateId).map(scan => (
                  <div key={scan.id} className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-emerald-500 flex items-center justify-center">
                          <Shield className="text-white" size={24} />
                        </div>
                        <div>
                          <p className="font-black text-foreground text-lg">{scan.crop} — Grade {scan.grade}</p>
                          <p className="text-sm text-foreground-secondary font-mono">{scan.certificateId}</p>
                          <p className="text-xs text-foreground-secondary mt-1">Score: {scan.score}% • {scan.producedAt?.split('T')[0]}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-16 bg-white rounded-xl flex items-center justify-center border border-emerald-200">
                          <QrCode size={40} className="text-emerald-600" />
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 p-3 rounded-xl bg-white/80">
                      <p className="text-xs font-mono text-foreground-secondary break-all">{scan.blockchainHash}</p>
                    </div>
                  </div>
                ))}
                {scans.filter(s => s.certificateId).length === 0 && (
                  <div className="text-center py-12">
                    <Shield size={40} className="mx-auto mb-3 text-foreground-secondary opacity-30" />
                    <p className="font-medium text-foreground-secondary">No certificates yet. Complete a quality scan to generate one.</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
};
