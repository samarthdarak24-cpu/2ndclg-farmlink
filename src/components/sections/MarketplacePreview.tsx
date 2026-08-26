import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Search, MapPin, ArrowUpRight, CheckCircle2, TrendingUp, Shield, Leaf, Star } from 'lucide-react';
import { CROP_PRODUCTS } from '../../data/mockData';
import { useApp } from '../../context/AppContext';
import { Reveal } from '../ui/Reveal';
import { SectionHeading } from '../ui/SectionHeading';

const filters = ['All', 'Vegetables', 'Grains', 'Cash Crops'];

export const MarketplacePreview: React.FC = () => {
  const { setSelectedProduct, setQuoteModalProduct } = useApp();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');

  const items = CROP_PRODUCTS.filter((c) => {
    const q = query.toLowerCase();
    const matchQ = !q || c.name.toLowerCase().includes(q) || c.location.toLowerCase().includes(q) || c.sellerName.toLowerCase().includes(q);
    const matchF =
      filter === 'All' ||
      (filter === 'Vegetables' && ['Tomato', 'Onion', 'Potato', 'Pomegranate'].includes(c.name)) ||
      (filter === 'Grains' && ['Wheat', 'Basmati Rice'].includes(c.name)) ||
      (filter === 'Cash Crops' && ['Cotton', 'Soybean', 'Sugarcane'].includes(c.name));
    return matchQ && matchF;
  }).slice(0, 6);

  return (
    <section className="relative py-24 sm:py-32 bg-background-secondary/40 overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute top-0 left-0 w-96 h-96 bg-brand-fresh/5 rounded-full blur-3xl" />
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-brand-primary/5 rounded-full blur-3xl" />
      
      <div className="relative max-w-[1320px] mx-auto px-5 sm:px-8">
        <Reveal>
          <SectionHeading
            label="Marketplace"
            title={<>Find the right produce.<br />At the right price.</>}
            subtitle="Browse verified batches from farmers and FPOs across India with transparent, lab-checked quality."
          />
        </Reveal>

        {/* Trust indicators */}
        <Reveal delay={0.05}>
          <div className="mt-8 flex flex-wrap items-center gap-6 justify-center lg:justify-start">
            <motion.div 
              className="flex items-center gap-2 text-sm"
              whileHover={{ scale: 1.05 }}
            >
              <div className="w-10 h-10 rounded-full bg-brand-fresh/10 flex items-center justify-center">
                <Shield className="w-5 h-5 text-brand-primary" />
              </div>
              <div>
                <div className="font-semibold text-foreground">Lab Verified</div>
                <div className="text-xs text-foreground-secondary">Quality Assured</div>
              </div>
            </motion.div>

            <motion.div 
              className="flex items-center gap-2 text-sm"
              whileHover={{ scale: 1.05 }}
            >
              <div className="w-10 h-10 rounded-full bg-brand-fresh/10 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-brand-primary" />
              </div>
              <div>
                <div className="font-semibold text-foreground">Fair Pricing</div>
                <div className="text-xs text-foreground-secondary">AI-Powered</div>
              </div>
            </motion.div>

            <motion.div 
              className="flex items-center gap-2 text-sm"
              whileHover={{ scale: 1.05 }}
            >
              <div className="w-10 h-10 rounded-full bg-brand-fresh/10 flex items-center justify-center">
                <Leaf className="w-5 h-5 text-brand-primary" />
              </div>
              <div>
                <div className="font-semibold text-foreground">Fresh Supply</div>
                <div className="text-xs text-foreground-secondary">Direct from Farm</div>
              </div>
            </motion.div>
          </div>
        </Reveal>

        <Reveal delay={0.1} className="mt-10 flex flex-col lg:flex-row lg:items-center gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-foreground-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search crops, farmers, FPOs..."
              className="w-full h-14 pl-12 pr-4 rounded-2xl bg-white border border-border text-sm text-foreground placeholder:text-foreground-muted focus:outline-none focus:border-brand-fresh focus:ring-2 focus:ring-brand-fresh/30 transition-all shadow-sm hover:shadow-md"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-foreground-muted hover:text-foreground"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex gap-2 flex-wrap">
            {filters.map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-5 py-3 rounded-full text-[13px] font-semibold transition-all ${
                  filter === f 
                    ? 'bg-brand-deep text-white shadow-md' 
                    : 'bg-white border border-border text-foreground-secondary hover:text-foreground hover:border-brand-fresh'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </Reveal>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item, i) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.06 }}
              className="glass-card rounded-3xl overflow-hidden group hover:shadow-xl transition-shadow duration-300"
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-brand-light">
                <img src={item.imageUrl} alt={item.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                <div className="absolute top-3 left-3 right-3 flex justify-between">
                  <span className="px-3 py-1.5 rounded-full bg-white/90 backdrop-blur-sm text-[11px] font-bold text-brand-deep flex items-center gap-1">
                    <Star className="w-3 h-3 fill-current" />
                    {item.grade}
                  </span>
                  <span className="px-3 py-1.5 rounded-full bg-brand-deep/85 backdrop-blur-sm text-white text-[10px] font-mono font-semibold">{item.variety}</span>
                </div>
                {/* Hover overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display font-bold text-lg text-foreground group-hover:text-brand-deep transition-colors">{item.name}</h3>
                  <div className="text-right shrink-0">
                    <div className="font-display font-extrabold text-brand-deep font-mono text-lg">₹{item.pricePerQuintal}</div>
                    <span className="text-[11px] text-foreground-secondary">/ Quintal</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-foreground-secondary mt-2">
                  <MapPin className="w-3.5 h-3.5 text-brand-primary shrink-0" />
                  {item.location}
                </div>
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/50 text-xs">
                  <span className="font-mono text-foreground-secondary font-medium">{item.quantityAvailable.toLocaleString()} KG</span>
                  <span className="inline-flex items-center gap-1 text-brand-primary font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Verified {item.sellerType}
                  </span>
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => setSelectedProduct(item)}
                    className="flex-1 py-2.5 rounded-full bg-white border border-border text-xs font-semibold hover:bg-brand-light hover:border-brand-fresh transition-all"
                  >
                    View Details
                  </button>
                  <button
                    onClick={() => setQuoteModalProduct(item)}
                    className="px-4 py-2.5 rounded-full bg-brand-deep text-white text-xs font-semibold hover:bg-[#1c2e24] inline-flex items-center gap-1 transition-all hover:shadow-md"
                  >
                    Procure <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};
