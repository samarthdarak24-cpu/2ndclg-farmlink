import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, MapPin, Sparkles, BarChart3 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { PRICE_TREND_DATA } from '../../data/mockData';
import { Reveal } from '../ui/Reveal';
import { SectionHeading } from '../ui/SectionHeading';

const chartData = PRICE_TREND_DATA.map((d) => ({ month: d.month.replace(' (Est)', ''), v: d.KisanNexus }));
const previousPrice = chartData.at(-2)?.v ?? 0;
const latestPrice = chartData.at(-1)?.v ?? 0;
const priceChangePct = previousPrice ? ((latestPrice - previousPrice) / previousPrice) * 100 : 0;
const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export const MarketIntelligence: React.FC = () => (
  <section className="py-24 sm:py-32 bg-background">
    <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
      <Reveal>
        <SectionHeading
          label="Market Intelligence"
          title={<>See where the<br />market is moving.</>}
          subtitle="Live multi-mandi analytics turn fragmented price signals into clear, actionable decisions."
        />
      </Reveal>

      <div className="mt-12 grid lg:grid-cols-12 gap-6">
        <Reveal className="lg:col-span-5">
          <div className="glass-card rounded-3xl p-6 sm:p-8 h-full">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-brand-primary" />
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-brand-primary">Price Trend</span>
              </div>
              <span className="text-xs font-bold text-brand-deep">Tomato</span>
            </div>
            <div className="flex items-baseline gap-2 mb-1">
              <span className="text-foreground-secondary line-through text-sm">₹{inr.format(previousPrice)}</span>
              <span className="font-display font-extrabold text-2xl text-brand-deep font-mono">₹{inr.format(latestPrice)}</span>
              <span className="text-brand-primary font-semibold text-sm">{priceChangePct >= 0 ? '+' : ''}{priceChangePct.toFixed(1)}%</span>
            </div>
            <div className="h-44 mt-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
                  <XAxis dataKey="month" stroke="#8A938A" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="#8A938A" fontSize={10} tickLine={false} axisLine={false} domain={[2000, 3100]} />
                  <Tooltip
                    contentStyle={{ background: '#fff', border: '1px solid rgba(30,50,30,0.12)', borderRadius: 12, fontSize: 12 }}
                    formatter={(v: any) => [`₹${v}`, 'KisanNexus']}
                  />
                  <Bar dataKey="v" radius={[6, 6, 0, 0]}>
                    {chartData.map((_, i) => (
                      <Cell key={i} fill={i === chartData.length - 1 ? '#9CCB45' : '#D7E0CC'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Reveal>

        <div className="lg:col-span-7 grid sm:grid-cols-2 gap-6">
          <Reveal delay={0.1}>
            <div className="glass-card rounded-3xl p-6 h-full">
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp className="w-4 h-4 text-brand-primary" />
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-brand-primary">Demand</span>
              </div>
              <div className="font-display font-extrabold text-3xl text-brand-deep">Onion</div>
              <div className="mt-2 inline-flex items-center gap-1 text-brand-primary font-semibold">
                Demand ↑ 18%
              </div>
              <p className="mt-3 text-sm text-foreground-secondary leading-relaxed">
                Festive and export tailwinds pushing procurement interest across Western corridors.
              </p>
            </div>
          </Reveal>

          <Reveal delay={0.16}>
            <div className="glass-card rounded-3xl p-6 h-full">
              <div className="flex items-center gap-2 mb-3">
                <MapPin className="w-4 h-4 text-brand-primary" />
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-brand-primary">Regional Opportunity</span>
              </div>
              <div className="font-display font-extrabold text-3xl text-brand-deep">Nashik</div>
              <div className="mt-2 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-brand-fresh/20 text-brand-deep text-[12px] font-bold">
                Tomato Demand: HIGH
              </div>
              <p className="mt-3 text-sm text-foreground-secondary leading-relaxed">
                Institutional buyers actively sourcing Grade A within 250 km radius.
              </p>
            </div>
          </Reveal>

          <Reveal delay={0.22} className="sm:col-span-2">
            <div className="rounded-3xl bg-brand-deep text-white p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-5">
              <Sparkles className="w-8 h-8 text-brand-fresh shrink-0" />
              <p className="text-base sm:text-lg leading-relaxed">
                <span className="font-semibold text-brand-fresh">AI Recommendation:</span> High tomato demand is expected in your region. Consider listing your produce within the next 7 days.
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  </section>
);
