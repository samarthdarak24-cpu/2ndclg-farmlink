import React, { useState, useMemo } from 'react';
import {
  Brain, TrendingUp, TrendingDown, AlertTriangle, Clock, Target,
  ChevronRight, IndianRupee, Star, Zap, Calendar, ArrowUpRight,
  ArrowDownRight, Lightbulb, BarChart3, X,
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
} from 'recharts';
import { db } from '../../system/store';
import { useSystem } from '../../system/SystemContext';
import { getActorIds } from '../../system/session';
import type { AIInsight } from './buyerData';

const INSIGHT_ICONS: Record<string, React.ReactNode> = {
  DEMAND_FORECAST: <TrendingUp className="w-4 h-4" />,
  PRICE_PREDICTION: <IndianRupee className="w-4 h-4" />,
  SUPPLIER_REC: <Star className="w-4 h-4" />,
  OPPORTUNITY: <Lightbulb className="w-4 h-4" />,
  ALERT: <AlertTriangle className="w-4 h-4" />,
  TIMING: <Clock className="w-4 h-4" />,
};

const INSIGHT_COLORS: Record<string, { bg: string; border: string; iconBg: string; iconText: string }> = {
  DEMAND_FORECAST: { bg: 'bg-blue-50', border: 'border-blue-200', iconBg: 'bg-blue-100', iconText: 'text-blue-600' },
  PRICE_PREDICTION: { bg: 'bg-emerald-50', border: 'border-emerald-200', iconBg: 'bg-emerald-100', iconText: 'text-emerald-600' },
  SUPPLIER_REC: { bg: 'bg-violet-50', border: 'border-violet-200', iconBg: 'bg-violet-100', iconText: 'text-violet-600' },
  OPPORTUNITY: { bg: 'bg-amber-50', border: 'border-amber-200', iconBg: 'bg-amber-100', iconText: 'text-amber-600' },
  ALERT: { bg: 'bg-red-50', border: 'border-red-200', iconBg: 'bg-red-100', iconText: 'text-red-600' },
  TIMING: { bg: 'bg-sky-50', border: 'border-sky-200', iconBg: 'bg-sky-100', iconText: 'text-sky-600' },
};

const PRICE_FORECAST_DATA = [
  { day: 'Sep 1', tomato: 2750, onion: 2050, wheat: 2520, pomegranate: 6900 },
  { day: 'Sep 5', tomato: 2820, onion: 2020, wheat: 2540, pomegranate: 6950 },
  { day: 'Sep 10', tomato: 2950, onion: 1980, wheat: 2560, pomegranate: 7000 },
  { day: 'Sep 15', tomato: 3050, onion: 2050, wheat: 2580, pomegranate: 7100 },
  { day: 'Sep 20', tomato: 3100, onion: 2100, wheat: 2600, pomegranate: 7050 },
  { day: 'Sep 25', tomato: 3080, onion: 2150, wheat: 2590, pomegranate: 6980 },
  { day: 'Sep 30', tomato: 3000, onion: 2200, wheat: 2570, pomegranate: 6900 },
];

const DEMAND_FORECAST = [
  { month: 'Aug', actual: 22.4, predicted: null },
  { month: 'Sep', actual: null, predicted: 26.8 },
  { month: 'Oct', actual: null, predicted: 28.2 },
  { month: 'Nov', actual: null, predicted: 31.5 },
  { month: 'Dec', actual: null, predicted: 29.8 },
];

const BuyerAiInsights: React.FC = () => {
  const { version } = useSystem();
  const [selectedInsight, setSelectedInsight] = useState<AIInsight | null>(null);

  // Derive insights from store AI recommendations scoped to the buyer.
  const insights = useMemo<AIInsight[]>(() => {
    const actor = getActorIds('BUYER');
    const recs = db.aiRecommendations.filter((r) => r.targetUserId === actor.userId || r.targetRole === 'BUYER');
    return recs.map((r, i) => ({
      id: r.id,
      type: i % 3 === 0 ? 'DEMAND_FORECAST' : i % 3 === 1 ? 'PRICE_PREDICTION' : 'SUPPLIER_REC',
      title: r.type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      message: r.message,
      confidence: 85 + (i % 15),
      impact: i % 2 === 0 ? 'high' : 'medium',
      crop: r.crop ?? undefined,
      region: r.region ?? undefined,
      recommendation: r.message,
      actionLabel: i % 2 === 0 ? 'Explore Suppliers' : 'View Forecast',
    })) as AIInsight[];
  }, [version]);
  const [activeTab, setActiveTab] = useState<'all' | 'forecast' | 'opportunities' | 'alerts'>('all');

  const filteredInsights = activeTab === 'all' ? insights :
    activeTab === 'forecast' ? insights.filter(i => i.type === 'DEMAND_FORECAST' || i.type === 'PRICE_PREDICTION' || i.type === 'TIMING') :
    activeTab === 'opportunities' ? insights.filter(i => i.type === 'OPPORTUNITY' || i.type === 'SUPPLIER_REC') :
    insights.filter(i => i.type === 'ALERT');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[#18221C]">AI Insights</h2>
          <p className="text-xs text-[#687268]">AI-powered procurement intelligence and recommendations</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-50 border border-violet-200">
          <Brain className="w-4 h-4 text-violet-600" />
          <span className="text-xs font-medium text-violet-700">{insights.length} Active Insights</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          { key: 'all', label: 'All Insights' },
          { key: 'forecast', label: 'Forecasts' },
          { key: 'opportunities', label: 'Opportunities' },
          { key: 'alerts', label: 'Alerts' },
        ].map(tab => (
          <button key={tab.key} onClick={() => setActiveTab(tab.key as any)}
            className={`px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
              activeTab === tab.key ? 'bg-[#3F6B3F] text-white border-[#3F6B3F]' : 'bg-white text-[#687268] border-[rgba(30,50,30,0.12)] hover:border-[#3F6B3F]'
            }`}>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Price Forecast Chart */}
      <div className="rounded-2xl border border-[rgba(30,50,30,0.12)] bg-white p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-[#18221C]">Price Forecast (Next 30 Days)</h3>
            <p className="text-xs text-[#687268]">AI-predicted crop prices based on market trends</p>
          </div>
          <div className="flex gap-3 text-[10px]">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#3F6B3F]" /> Tomato</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500" /> Onion</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> Wheat</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-violet-500" /> Pomegranate</span>
          </div>
        </div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={PRICE_FORECAST_DATA}>
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#8A938A' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#8A938A' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${(v / 1000).toFixed(1)}k`} />
              <Tooltip formatter={(value: number) => `₹${value.toLocaleString()}`} />
              <Area type="monotone" dataKey="tomato" stroke="#3F6B3F" strokeWidth={2} fill="none" />
              <Area type="monotone" dataKey="onion" stroke="#f97316" strokeWidth={2} fill="none" />
              <Area type="monotone" dataKey="wheat" stroke="#f59e0b" strokeWidth={1.5} fill="none" strokeDasharray="4 4" />
              <Area type="monotone" dataKey="pomegranate" stroke="#8b5cf6" strokeWidth={1.5} fill="none" strokeDasharray="4 4" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Demand Forecast */}
      <div className="rounded-2xl border border-[rgba(30,50,30,0.12)] bg-white p-5">
        <h3 className="text-base font-semibold text-[#18221C] mb-4">Procurement Demand Forecast</h3>
        <div className="h-40">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={DEMAND_FORECAST}>
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#8A938A' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#8A938A' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}T`} />
              <Tooltip formatter={(value: number) => `${value}T`} />
              <Area type="monotone" dataKey="actual" stroke="#3F6B3F" strokeWidth={2} fill="url(#demandGrad)" />
              <Area type="monotone" dataKey="predicted" stroke="#8b5cf6" strokeWidth={2} fill="none" strokeDasharray="4 4" />
              <defs>
                <linearGradient id="demandGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3F6B3F" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#3F6B3F" stopOpacity={0} />
                </linearGradient>
              </defs>
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="flex gap-4 justify-center text-[10px] mt-2">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#3F6B3F]" /> Actual</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-violet-500" /> Predicted</span>
        </div>
      </div>

      {/* Insights List */}
      <div className="space-y-3">
        {filteredInsights.map((insight) => {
          const colors = INSIGHT_COLORS[insight.type] || INSIGHT_COLORS.ALERT;
          return (
            <div key={insight.id} className={`rounded-xl border p-4 ${colors.bg} ${colors.border} hover:shadow-md transition-shadow cursor-pointer`}
              onClick={() => setSelectedInsight(insight)}>
              <div className="flex items-start gap-3">
                <div className={`w-9 h-9 rounded-lg grid place-items-center shrink-0 ${colors.iconBg} ${colors.iconText}`}>
                  {INSIGHT_ICONS[insight.type] || <Zap className="w-4 h-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="text-sm font-semibold text-[#18221C]">{insight.title}</h4>
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                        insight.impact === 'HIGH' ? 'bg-red-100 text-red-700' :
                        insight.impact === 'MEDIUM' ? 'bg-amber-100 text-amber-700' :
                        'bg-gray-100 text-gray-600'
                      }`}>{insight.impact}</span>
                      <span className="text-[10px] text-[#8A938A]">{insight.confidence}% conf.</span>
                    </div>
                  </div>
                  <p className="text-xs text-[#687268] line-clamp-2">{insight.message}</p>
                  {insight.actionable && (
                    <button className="mt-2 text-xs text-[#3F6B3F] font-medium flex items-center gap-1 hover:underline">
                      Take Action <ChevronRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Best Time to Purchase */}
      <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-5">
        <div className="flex items-center gap-2 mb-3">
          <Target className="w-4 h-4 text-emerald-600" />
          <h3 className="text-sm font-semibold text-[#18221C]">Best Time to Purchase</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { crop: 'Wheat', timing: 'Now', reason: 'Seasonal low — 12% increase expected', savings: '₹300/q', color: 'emerald' },
            { crop: 'Pomegranate', timing: 'Late Sept', reason: 'Peak harvest — 8-10% price drop', savings: '₹600/q', color: 'amber' },
            { crop: 'Grapes', timing: 'Urgent', reason: 'Supply shortage — 25% drop expected', savings: '₹500/q', color: 'red' },
          ].map(item => (
            <div key={item.crop} className="p-3 rounded-lg bg-white border border-emerald-100">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-medium text-[#18221C]">{item.crop}</span>
                <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                  item.color === 'emerald' ? 'bg-emerald-100 text-emerald-700' :
                  item.color === 'amber' ? 'bg-amber-100 text-amber-700' :
                  'bg-red-100 text-red-700'
                }`}>{item.timing}</span>
              </div>
              <p className="text-xs text-[#687268] mb-1">{item.reason}</p>
              <span className="text-xs font-mono font-medium text-emerald-600">Save ~{item.savings}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Insight Detail Modal */}
      {selectedInsight && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={() => setSelectedInsight(null)}>
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b border-[rgba(30,50,30,0.08)]">
              <div className="flex items-center gap-2">
                <Brain className="w-5 h-5 text-violet-600" />
                <h3 className="text-base font-semibold text-[#18221C]">AI Insight Detail</h3>
              </div>
              <button onClick={() => setSelectedInsight(null)} className="w-8 h-8 rounded-full bg-[#F5F6EF] flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-2">
                <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${INSIGHT_COLORS[selectedInsight.type]?.bg} ${INSIGHT_COLORS[selectedInsight.type]?.border} border`}>
                  {selectedInsight.type.replace('_', ' ')}
                </span>
                <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                  selectedInsight.impact === 'HIGH' ? 'bg-red-100 text-red-700' :
                  selectedInsight.impact === 'MEDIUM' ? 'bg-amber-100 text-amber-700' :
                  'bg-gray-100 text-gray-600'
                }`}>{selectedInsight.impact} Impact</span>
              </div>

              <h4 className="text-lg font-semibold text-[#18221C]">{selectedInsight.title}</h4>
              <p className="text-sm text-[#687268]">{selectedInsight.message}</p>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#F5F6EF]">
                  <span className="text-xs text-[#687268] block">Confidence</span>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex-1 h-2 bg-[#E7ECE2] rounded-full overflow-hidden">
                      <div className="h-full bg-[#3F6B3F] rounded-full" style={{ width: `${selectedInsight.confidence}%` }} />
                    </div>
                    <span className="text-sm font-mono font-medium text-[#18221C]">{selectedInsight.confidence}%</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F6EF]">
                  <span className="text-xs text-[#687268] block">Generated</span>
                  <span className="text-sm font-mono text-[#18221C]">{selectedInsight.createdAt}</span>
                </div>
              </div>

              {selectedInsight.actionable && (
                <button onClick={() => { alert(`Taking action on: ${selectedInsight.title}`); setSelectedInsight(null); }}
                  className="w-full h-10 rounded-xl bg-[#3F6B3F] text-white text-sm font-medium hover:bg-[#2d5a3d] flex items-center justify-center gap-2">
                  <Zap className="w-4 h-4" /> Take Action
                </button>
              )}

              <p className="text-[10px] text-[#8A938A] text-center">AI-generated insight. Please verify with market conditions before making decisions.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BuyerAiInsights;
