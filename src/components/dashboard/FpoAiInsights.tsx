import React, { useState } from 'react';
import {
  Brain, TrendingUp, TrendingDown, AlertTriangle, CheckCircle,
  ArrowRight, Package, Users, IndianRupee, Calendar, Target,
  Lightbulb, BarChart3, ShoppingCart,
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  BarChart, Bar, Cell,
} from 'recharts';
import { AI_INSIGHTS, DEMAND_FORECAST_DATA, AGGREGATION_DATA, INVENTORY } from './fpoData';

const PRIORITY_CONFIG: Record<string, { color: string; bg: string; icon: React.ReactNode }> = {
  high: { color: 'text-red-700', bg: 'bg-red-50 border-red-200', icon: <AlertTriangle className="w-4 h-4 text-red-600" /> },
  medium: { color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200', icon: <TrendingUp className="w-4 h-4 text-amber-600" /> },
  low: { color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200', icon: <Lightbulb className="w-4 h-4 text-blue-600" /> },
};

const FpoAiInsights: React.FC = () => {
  const [selectedInsight, setSelectedInsight] = useState<typeof AI_INSIGHTS[0] | null>(null);

  const demandChartData = DEMAND_FORECAST_DATA.map(d => ({
    crop: d.crop,
    current: d.current,
    forecast: d.forecast,
  }));

  const recommendedCrops = [
    { crop: 'Pomegranate', reason: 'High export demand, 15% premium expected', confidence: 92, action: 'Increase procurement' },
    { crop: 'Grapes', reason: 'EU organic certification adds 30% premium', confidence: 88, action: 'Get certification' },
    { crop: 'Tomato', reason: 'Processing demand surge in Mumbai-Pune belt', confidence: 85, action: 'Create bulk listing' },
  ];

  const recommendedBuyers = [
    { buyer: 'FreshMart Foods', match: 95, volume: 'High', reliability: 'Excellent' },
    { buyer: 'GreenBasket', match: 92, volume: 'Medium', reliability: 'Excellent' },
    { buyer: 'AgroTrade India', match: 88, volume: 'High', reliability: 'Good' },
    { buyer: 'Spice Garden', match: 78, volume: 'Medium', reliability: 'Good' },
  ];

  const inventoryRisks = INVENTORY.filter(i => i.status === 'Low Stock' || i.storageType === 'Cold').map(i => ({
    crop: i.crop,
    risk: i.status === 'Low Stock' ? 'Stock depletion' : 'Shelf life expiry',
    severity: i.status === 'Low Stock' ? 'high' : 'medium',
    daysLeft: i.storageType === 'Cold' ? Math.floor(Math.random() * 7) + 3 : null,
    action: i.status === 'Low Stock' ? 'Procure from members' : 'Expedite dispatch',
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">AI Insights</h2>
          <p className="text-sm text-foreground-secondary mt-1">Demand forecasts, recommendations, and risk alerts</p>
        </div>
        <button onClick={() => alert('Refreshing AI insights...')} className="px-4 py-2.5 bg-brand-deep text-white rounded-lg text-sm font-medium hover:bg-brand-primary transition-colors shadow-sm flex items-center gap-2">
          <Brain className="w-4 h-4" /> Refresh Insights
        </button>
      </div>

      {/* AI Insight Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {AI_INSIGHTS.map((insight) => (
          <div
            key={insight.id}
            onClick={() => setSelectedInsight(insight)}
            className={`bg-white rounded-2xl border shadow-card p-5 cursor-pointer hover:shadow-lg transition-shadow ${PRIORITY_CONFIG[insight.priority].bg}`}
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                {PRIORITY_CONFIG[insight.priority].icon}
                <span className={`text-[10px] font-bold uppercase tracking-wider ${PRIORITY_CONFIG[insight.priority].color}`}>
                  {insight.priority} priority
                </span>
              </div>
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/80 text-foreground-secondary capitalize">
                {insight.type}
              </span>
            </div>
            <h3 className="font-semibold text-foreground mb-2">{insight.title}</h3>
            <p className="text-sm text-foreground-secondary line-clamp-3">{insight.message}</p>
            {insight.action && (
              <button className="mt-3 text-xs font-medium text-brand-deep flex items-center gap-1 hover:underline">
                {insight.action} <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Demand Forecast Chart */}
      <div className="bg-white rounded-2xl p-5 border border-border/70 shadow-card">
        <h3 className="font-bold text-foreground mb-4 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-brand-deep" /> Price Forecast — Current vs Predicted</h3>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={demandChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="crop" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v}`} />
              <Tooltip contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, fontSize: 12 }}
                formatter={(v: any) => [`₹${v}/q`]} />
              <Bar dataKey="current" fill="#9CCB45" radius={[4, 4, 0, 0]} name="Current Price" />
              <Bar dataKey="forecast" fill="#3F6B3F" radius={[4, 4, 0, 0]} name="Forecast Price" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recommended Crops + Recommended Buyers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recommended Crops */}
        <div className="bg-white rounded-2xl p-5 border border-border/70 shadow-card">
          <h3 className="font-bold text-foreground mb-4 flex items-center gap-2"><Target className="w-4 h-4 text-emerald-600" /> Recommended Crops</h3>
          <div className="space-y-3">
            {recommendedCrops.map((item) => (
              <div key={item.crop} className="p-3 rounded-xl bg-[#F5F6EF] border border-border/40">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-foreground">{item.crop}</span>
                  <span className="text-xs font-bold text-emerald-600">{item.confidence}% confidence</span>
                </div>
                <p className="text-xs text-foreground-secondary mb-2">{item.reason}</p>
                <button onClick={() => alert(`Action: ${item.action}`)} className="text-xs font-medium text-brand-deep flex items-center gap-1 hover:underline">
                  {item.action} <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Recommended Buyers */}
        <div className="bg-white rounded-2xl p-5 border border-border/70 shadow-card">
          <h3 className="font-bold text-foreground mb-4 flex items-center gap-2"><Users className="w-4 h-4 text-blue-600" /> Recommended Buyers</h3>
          <div className="space-y-3">
            {recommendedBuyers.map((item) => (
              <div key={item.buyer} className="p-3 rounded-xl bg-[#F5F6EF] border border-border/40">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-foreground">{item.buyer}</span>
                  <span className="text-xs font-bold text-blue-600">{item.match}% match</span>
                </div>
                <div className="flex items-center gap-3 text-xs text-foreground-secondary">
                  <span>Volume: {item.volume}</span>
                  <span>Reliability: {item.reliability}</span>
                </div>
                <button onClick={() => alert(`Contacting ${item.buyer}...`)} className="mt-2 text-xs font-medium text-brand-deep flex items-center gap-1 hover:underline">
                  Contact Buyer <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Inventory Risk Alerts + Wastage Prediction */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Inventory Risk Alerts */}
        <div className="bg-white rounded-2xl p-5 border border-border/70 shadow-card">
          <h3 className="font-bold text-foreground mb-4 flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-500" /> Inventory Risk Alerts</h3>
          <div className="space-y-3">
            {inventoryRisks.length === 0 ? (
              <p className="text-sm text-foreground-muted text-center py-4">No active risk alerts</p>
            ) : inventoryRisks.map((risk, i) => (
              <div key={i} className={`p-3 rounded-xl border ${
                risk.severity === 'high' ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200'
              }`}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-foreground">{risk.crop}</span>
                  <span className={`text-[10px] font-bold uppercase ${
                    risk.severity === 'high' ? 'text-red-600' : 'text-amber-600'
                  }`}>{risk.severity}</span>
                </div>
                <p className="text-xs text-foreground-secondary">{risk.risk}</p>
                {risk.daysLeft && (
                  <p className="text-xs text-amber-600 font-medium mt-1">⏱ {risk.daysLeft} days shelf life remaining</p>
                )}
                <button onClick={() => alert(`Action: ${risk.action}`)} className="mt-2 text-xs font-medium text-brand-deep flex items-center gap-1 hover:underline">
                  {risk.action} <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Wastage Prediction */}
        <div className="bg-white rounded-2xl p-5 border border-border/70 shadow-card">
          <h3 className="font-bold text-foreground mb-4 flex items-center gap-2"><Package className="w-4 h-4 text-violet-500" /> Wastage Prediction</h3>
          <div className="space-y-4">
            {[
              { crop: 'Grapes', risk: 8, status: 'High', reason: 'Cold storage shelf life: 5 days' },
              { crop: 'Tomato', risk: 5, status: 'Medium', reason: 'Ethylene sensitivity in Batch-111' },
              { crop: 'Onion', risk: 3, status: 'Low', reason: 'Ventilation improvement needed' },
              { crop: 'Pomegranate', risk: 1, status: 'Minimal', reason: 'Optimal cold storage conditions' },
            ].map((item) => (
              <div key={item.crop}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-foreground">{item.crop}</span>
                  <span className={`text-xs font-medium ${
                    item.risk > 6 ? 'text-red-600' : item.risk > 3 ? 'text-amber-600' : 'text-emerald-600'
                  }`}>{item.risk}% wastage risk</span>
                </div>
                <div className="h-2 bg-[#EEF3E8] rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${
                    item.risk > 6 ? 'bg-red-500' : item.risk > 3 ? 'bg-amber-500' : 'bg-emerald-500'
                  }`} style={{ width: `${item.risk * 10}%` }} />
                </div>
                <p className="text-[10px] text-foreground-secondary mt-1">{item.reason}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Best Selling Time Recommendations */}
      <div className="bg-white rounded-2xl p-5 border border-border/70 shadow-card">
        <h3 className="font-bold text-foreground mb-4 flex items-center gap-2"><Calendar className="w-4 h-4 text-indigo-500" /> Best Selling Time Recommendations</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { crop: 'Pomegranate', window: 'Oct - Dec', reason: 'Festive season demand', premium: '+15-20%' },
            { crop: 'Grapes', window: 'Nov - Jan', reason: 'Winter premium pricing', premium: '+10-12%' },
            { crop: 'Tomato', window: 'Sep - Oct', reason: 'Pre-monsoon supply gap', premium: '+18-22%' },
            { crop: 'Onion', window: 'Sep - Nov', reason: 'Kharif harvest gap', premium: '+12-15%' },
          ].map((item) => (
            <div key={item.crop} className="p-4 rounded-xl bg-gradient-to-br from-indigo-50 to-white border border-indigo-100">
              <h4 className="font-semibold text-foreground mb-1">{item.crop}</h4>
              <p className="text-xs text-indigo-600 font-medium mb-2">{item.window}</p>
              <p className="text-xs text-foreground-secondary mb-2">{item.reason}</p>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                {item.premium}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Insight Detail Modal */}
      {selectedInsight && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={() => setSelectedInsight(null)}>
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-border flex justify-between items-center">
              <div className="flex items-center gap-2">
                {PRIORITY_CONFIG[selectedInsight.priority].icon}
                <h3 className="text-lg font-semibold text-foreground">{selectedInsight.title}</h3>
              </div>
              <button onClick={() => setSelectedInsight(null)} className="w-8 h-8 rounded-full bg-[#F5F6EF] flex items-center justify-center">
                <span className="text-foreground-muted text-sm">✕</span>
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-2">
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${PRIORITY_CONFIG[selectedInsight.priority].bg} ${PRIORITY_CONFIG[selectedInsight.priority].color}`}>
                  {selectedInsight.priority} priority
                </span>
                <span className="text-xs text-foreground-secondary capitalize">{selectedInsight.type}</span>
              </div>
              <p className="text-sm text-foreground leading-relaxed">{selectedInsight.message}</p>
              {selectedInsight.action && (
                <button onClick={() => { alert(`Action: ${selectedInsight.action}`); setSelectedInsight(null); }} className="w-full h-10 rounded-xl bg-brand-deep text-white text-sm font-medium hover:bg-brand-primary flex items-center justify-center gap-2">
                  {selectedInsight.action} <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FpoAiInsights;
