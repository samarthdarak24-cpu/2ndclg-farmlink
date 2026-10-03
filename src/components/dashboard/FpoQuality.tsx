import React, { useState, useMemo, useCallback } from 'react';
import { cropImage } from '../../system/cropImages';
import { toast } from './ui';
import {
  Upload, Camera, CheckCircle, XCircle, AlertTriangle, Award,
  FileText, Download, Eye, ChevronRight, X, ShieldCheck,
  RefreshCw, Clock,
} from 'lucide-react';
import { useFpoQuality, type QualityScanRow } from './fpoLive';
import { CheckAllBar, CheckAllStatus, Checkbox, useSelection } from '../selection';

const GRADE_CONFIG: Record<string, { color: string; bg: string; ring: string }> = {
  'A+': { color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200', ring: 'ring-emerald-500' },
  'A': { color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200', ring: 'ring-blue-500' },
  'B': { color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200', ring: 'ring-amber-500' },
  'C': { color: 'text-red-700', bg: 'bg-red-50 border-red-200', ring: 'ring-red-500' },
};

const FpoQuality: React.FC = () => {
  const [selectedScan, setSelectedScan] = useState<QualityScanRow | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanComplete, setScanComplete] = useState(false);

  // Scans are derived from the shared store's quality assessments for this FPO
  // and its member farmers, so a new assessment appears here without a reload.
  const scans = useFpoQuality();

  const handleScan = () => {
    setScanning(true);
    setTimeout(() => {
      setScanning(false);
      setScanComplete(true);
    }, 2000);
  };

  const verifiedScans = scans.filter(s => s.status === 'Verified');
  const pendingScans = scans.filter(s => s.status === 'Pending');

  // Check-all selection over the scan log. Every scan is selectable: bulk
  // actions here are report export and re-verification, so a whole-audit-trail
  // selection is the normal case rather than an edge one.
  const scanIds = useMemo(() => scans.map((s) => s.id), [scans]);
  const {
    selected: selectedIds,
    selectedSet,
    summary,
    toggle: toggleOne,
    toggleAll,
    clear: clearSelection,
    invert: invertSelection,
  } = useSelection({ ids: scanIds });

  const handleRowCheck = useCallback(
    (id: string, next: boolean) => {
      if (next !== selectedSet.has(id)) toggleOne(id);
    },
    [selectedSet, toggleOne],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Quality Verification</h2>
          <p className="text-sm text-foreground-secondary mt-1">AI-powered quality scanning and certification</p>
        </div>
        <button onClick={() => setShowUpload(true)} className="px-4 py-2.5 bg-brand-deep text-white rounded-lg text-sm font-medium hover:bg-brand-primary transition-colors shadow-sm flex items-center gap-2">
          <Camera className="w-4 h-4" /> New Quality Scan
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl p-4 border border-border/70 shadow-card">
          <div className="text-xs text-foreground-secondary mb-1">Total Scans</div>
          <div className="text-xl font-bold text-foreground">{scans.length}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-emerald-200 shadow-card">
          <div className="text-xs text-emerald-600 mb-1">Verified</div>
          <div className="text-xl font-bold text-emerald-700">{verifiedScans.length}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-amber-200 shadow-card">
          <div className="text-xs text-amber-600 mb-1">Pending</div>
          <div className="text-xl font-bold text-amber-700">{pendingScans.length}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-border/70 shadow-card">
          <div className="text-xs text-foreground-secondary mb-1">Avg Score</div>
          <div className="text-xl font-bold text-foreground">{scans.length ? Math.round(scans.reduce((s, q) => s + q.score, 0) / scans.length) : '--'}</div>
        </div>
      </div>

      {/* Upload / Scan Area */}
      <div className="bg-white rounded-2xl p-6 border border-border/70 shadow-card">
        <h3 className="font-bold text-foreground mb-4 flex items-center gap-2"><Camera className="w-4 h-4 text-brand-deep" /> AI Quality Scanner</h3>
        <div className="border-2 border-dashed border-border rounded-2xl p-8 text-center">
          {scanning ? (
            <div className="space-y-3">
              <RefreshCw className="w-10 h-10 text-brand-deep animate-spin mx-auto" />
              <p className="text-sm text-foreground-secondary">Analyzing crop sample...</p>
              <p className="text-xs text-foreground-muted">AI is checking color, size, defects, and moisture</p>
            </div>
          ) : scanComplete ? (
            <div className="space-y-3">
              <CheckCircle className="w-10 h-10 text-emerald-500 mx-auto" />
              <p className="text-sm font-medium text-foreground">Scan Complete!</p>
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 border border-emerald-200">
                <span className="text-sm font-bold text-emerald-700">Grade A+</span>
                <span className="text-xs text-emerald-600">Score: 94/100</span>
              </div>
              <div className="flex justify-center gap-2 mt-2">
                <button onClick={() => setScanComplete(false)} className="px-4 py-2 rounded-lg border border-border text-sm font-medium text-foreground hover:border-brand-fresh">Scan Another</button>
                <button onClick={() => { toast.success('Certificate generated!'); setScanComplete(false); }} className="px-4 py-2 rounded-lg bg-brand-deep text-white text-sm font-medium hover:bg-brand-primary">Generate Certificate</button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <Upload className="w-10 h-10 text-foreground-muted mx-auto" />
              <p className="text-sm text-foreground-secondary">Upload crop image for AI quality analysis</p>
              <p className="text-xs text-foreground-muted">Supports JPG, PNG up to 10MB</p>
              <div className="flex justify-center gap-2">
                <button onClick={handleScan} className="px-4 py-2 rounded-lg bg-brand-deep text-white text-sm font-medium hover:bg-brand-primary flex items-center gap-2">
                  <Camera className="w-4 h-4" /> Start Scan
                </button>
                <button onClick={() => setShowUpload(true)} className="px-4 py-2 rounded-lg border border-border text-sm font-medium text-foreground hover:border-brand-fresh flex items-center gap-2">
                  <Upload className="w-4 h-4" /> Upload Image
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Score Rings */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {scans.slice(0, 6).map((scan) => (
          <div key={scan.id} className="bg-white rounded-xl p-4 border border-border/70 shadow-card text-center">
            <div className={`w-16 h-16 mx-auto rounded-full ring-4 ${GRADE_CONFIG[scan.grade].ring} ring-opacity-20 grid place-items-center mb-2`}>
              <span className={`text-lg font-bold ${GRADE_CONFIG[scan.grade].color}`}>{scan.score}</span>
            </div>
            <p className="text-sm font-medium text-foreground">{scan.crop}</p>
            <p className="text-[10px] text-foreground-secondary">{scan.batchNo}</p>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium mt-1 border ${GRADE_CONFIG[scan.grade].bg} ${GRADE_CONFIG[scan.grade].color}`}>
              {scan.grade}
            </span>
          </div>
        ))}
      </div>

      {/* Check-all selection state: raw tri-state, counts and live ids, so the
          behaviour can be verified on screen without opening devtools. */}
      <CheckAllStatus
        summary={summary}
        selectedIds={selectedIds}
        idPrefix="fpo-quality-check-all"
        testId="fpo-quality-check-all-status"
      />

      <CheckAllBar
        summary={summary}
        noun="scan"
        onClear={clearSelection}
        onInvert={invertSelection}
        idPrefix="fpo-quality-check-all"
        testId="fpo-quality-check-all-bar"
        actions={
          <button
            onClick={() => { toast.success(`Exporting ${summary.count} quality report(s)`); clearSelection(); }}
            className="h-8 rounded-lg bg-brand-deep px-3 text-xs font-medium text-white hover:bg-brand-primary"
            data-testid="fpo-quality-bulk-export"
          >
            Export reports
          </button>
        }
      />

      {/* Quality History Table */}
      <div className="bg-white rounded-2xl border border-border/70 shadow-card overflow-hidden">
        <div className="p-5 border-b border-border flex justify-between items-center">
          <h3 className="font-bold text-foreground">Verification History</h3>
          <button onClick={() => toast.success('Exporting quality report...')} className="text-xs text-brand-deep font-medium hover:underline flex items-center gap-1">
            <Download className="w-3 h-3" /> Export Report
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-background-secondary text-foreground-secondary text-xs uppercase tracking-wider border-b border-border/60">
                <th className="p-4 font-medium whitespace-nowrap w-10">
                  <Checkbox
                    checked={summary.all}
                    indeterminate={summary.some}
                    onChange={toggleAll}
                    label={`Select all ${scans.length} scans`}
                    testId="fpo-quality-head-checkbox"
                  />
                </th>
                <th className="p-4 font-medium whitespace-nowrap">Scan ID</th>
                <th className="p-4 font-medium whitespace-nowrap">Crop</th>
                <th className="p-4 font-medium whitespace-nowrap">Batch</th>
                <th className="p-4 font-medium whitespace-nowrap">Grade</th>
                <th className="p-4 font-medium whitespace-nowrap">Score</th>
                <th className="p-4 font-medium whitespace-nowrap">Date</th>
                <th className="p-4 font-medium whitespace-nowrap">Status</th>
                <th className="p-4 font-medium whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-foreground-secondary">
              {scans.length === 0 ? (
                <tr><td colSpan={9} className="p-8 text-center text-sm">No scans recorded yet.</td></tr>
              ) : scans.map((scan) => {
                const checked = selectedSet.has(scan.id);
                return (
                <tr
                  key={scan.id}
                  className={`transition-colors ${checked ? 'bg-brand-subtle/70' : 'hover:bg-background-secondary/50'}`}
                  data-testid="fpo-quality-row"
                  data-row-id={scan.id}
                  data-checked={checked ? 'true' : 'false'}
                >
                  <td className="p-4 w-10">
                    <Checkbox
                      checked={checked}
                      onChange={(next) => handleRowCheck(scan.id, next)}
                      label={`Select scan ${scan.id}`}
                      testId={`fpo-quality-check-${scan.id}`}
                    />
                  </td>
                  <td className="p-4 font-medium text-foreground whitespace-nowrap">{scan.id}</td>
                  <td className="p-4 whitespace-nowrap text-sm">
                    <span className="flex items-center gap-2">
                      <img
                        src={cropImage(scan.crop, 120)}
                        alt={scan.crop}
                        loading="lazy"
                        className="w-8 h-8 rounded-md object-cover border border-border/70"
                      />
                      {scan.crop}
                    </span>
                  </td>
                  <td className="p-4 whitespace-nowrap text-sm">{scan.batchNo}</td>
                  <td className="p-4">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${GRADE_CONFIG[scan.grade].bg} ${GRADE_CONFIG[scan.grade].color}`}>
                      {scan.grade}
                    </span>
                  </td>
                  <td className="p-4 whitespace-nowrap text-sm font-mono">{scan.score}/100</td>
                  <td className="p-4 whitespace-nowrap text-sm">{scan.scanDate}</td>
                  <td className="p-4">
                    <span className={`inline-flex items-center gap-1 text-xs font-medium ${
                      scan.status === 'Verified' ? 'text-emerald-600' :
                      scan.status === 'Pending' ? 'text-amber-600' :
                      'text-red-600'
                    }`}>
                      {scan.status === 'Verified' ? <CheckCircle className="w-3 h-3" /> :
                       scan.status === 'Pending' ? <Clock className="w-3 h-3" /> :
                       <XCircle className="w-3 h-3" />}
                      {scan.status}
                    </span>
                  </td>
                  <td className="p-4">
                    <button onClick={() => setSelectedScan(scan)} className="w-8 h-8 rounded-lg border border-border flex items-center justify-center hover:border-brand-fresh">
                      <Eye className="w-3.5 h-3.5 text-foreground-secondary" />
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Scan Detail Modal */}
      {selectedScan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={() => setSelectedScan(null)}>
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-border flex justify-between items-center">
              <div>
                <h3 className="text-lg font-semibold text-foreground">Quality Report</h3>
                <p className="text-sm text-foreground-secondary">{selectedScan.crop} · {selectedScan.batchNo}</p>
              </div>
              <button onClick={() => setSelectedScan(null)} className="w-8 h-8 rounded-full bg-[#F5F6EF] flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              {/* Grade Display */}
              <div className="text-center p-4 rounded-xl bg-[#F5F6EF]">
                <div className={`w-20 h-20 mx-auto rounded-full ring-4 ${GRADE_CONFIG[selectedScan.grade].ring} ring-opacity-20 grid place-items-center mb-2`}>
                  <span className={`text-2xl font-bold ${GRADE_CONFIG[selectedScan.grade].color}`}>{selectedScan.score}</span>
                </div>
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold border ${GRADE_CONFIG[selectedScan.grade].bg} ${GRADE_CONFIG[selectedScan.grade].color}`}>
                  Grade {selectedScan.grade}
                </span>
              </div>

              {/* Metrics */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Freshness</span><span className="font-medium text-foreground">{selectedScan.freshness}/100</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Defects</span><span className="font-medium text-foreground">{selectedScan.defects}%</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Color</span><span className="font-medium text-foreground">{selectedScan.color}</span></div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]"><span className="text-xs text-foreground-secondary block">Size</span><span className="font-medium text-foreground">{selectedScan.size}</span></div>
              </div>

              {/* Confidence Bars */}
              <div>
                <h4 className="text-sm font-semibold text-foreground mb-3">Quality Metrics</h4>
                <div className="space-y-2">
                  {[
                    { label: 'Color Score', value: selectedScan.grade === 'A+' ? 95 : selectedScan.grade === 'A' ? 85 : 75 },
                    { label: 'Size Uniformity', value: selectedScan.grade === 'A+' ? 92 : selectedScan.grade === 'A' ? 82 : 70 },
                    { label: 'Defect-Free', value: 100 - selectedScan.defects * 10 },
                    { label: 'Freshness', value: selectedScan.grade === 'A+' ? 96 : selectedScan.grade === 'A' ? 88 : 78 },
                  ].map((metric) => (
                    <div key={metric.label}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-foreground-secondary">{metric.label}</span>
                        <span className="font-medium text-foreground">{metric.value}%</span>
                      </div>
                      <div className="h-2 bg-[#EEF3E8] rounded-full overflow-hidden">
                        <div className="h-full bg-brand-deep rounded-full" style={{ width: `${metric.value}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Certificate */}
              {selectedScan.certificateNo && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-emerald-700">Certificate Generated</p>
                    <p className="text-xs text-emerald-600">{selectedScan.certificateNo}</p>
                  </div>
                </div>
              )}

              <div className="flex gap-2">
                <button onClick={() => { toast.success('Downloading certificate...'); setSelectedScan(null); }} className="flex-1 h-10 rounded-xl border border-border text-sm font-medium text-foreground hover:border-brand-fresh flex items-center justify-center gap-2">
                  <Download className="w-4 h-4" /> Download Certificate
                </button>
                <button onClick={() => setSelectedScan(null)} className="flex-1 h-10 rounded-xl bg-brand-deep text-white text-sm font-medium hover:bg-brand-primary">Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={() => setShowUpload(false)}>
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-border flex justify-between items-center">
              <h3 className="text-lg font-semibold text-foreground">Upload Crop Image</h3>
              <button onClick={() => setShowUpload(false)} className="w-8 h-8 rounded-full bg-[#F5F6EF] flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="border-2 border-dashed border-border rounded-2xl p-8 text-center">
                <Upload className="w-8 h-8 text-foreground-muted mx-auto mb-2" />
                <p className="text-sm text-foreground-secondary">Drag & drop or click to upload</p>
                <p className="text-xs text-foreground-muted">JPG, PNG up to 10MB</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-foreground-secondary block mb-1">Crop</label>
                  <select className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh">
                    <option>Tomato</option><option>Onion</option><option>Wheat</option><option>Pomegranate</option><option>Grapes</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-foreground-secondary block mb-1">Batch No</label>
                  <input placeholder="BATCH-NK-117" className="w-full h-10 px-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:border-brand-fresh" />
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setShowUpload(false)} className="flex-1 h-10 rounded-xl border border-border text-sm font-medium text-foreground">Cancel</button>
                <button onClick={() => { setShowUpload(false); handleScan(); }} className="flex-1 h-10 rounded-xl bg-brand-deep text-white text-sm font-medium hover:bg-brand-primary">Start Scan</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FpoQuality;
