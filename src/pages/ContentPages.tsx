import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { SectionLabel } from '../components/ui/SectionHeading';
import { FinalCTA } from '../components/sections/FinalCTA';
import { MarketplacePreview } from '../components/sections/MarketplacePreview';
import { AIIntelligence } from '../components/sections/AIIntelligence';
import { MarketIntelligence } from '../components/sections/MarketIntelligence';
import { GovSchemes } from '../components/sections/GovSchemes';
import { HowItWorks } from '../components/sections/HowItWorks';
import { FPOAggregation } from '../components/sections/FPOAggregation';
import { AIMatching } from '../components/sections/AIMatching';
import { SmartLogistics } from '../components/sections/SmartLogistics';
import { TraceabilitySection } from '../components/sections/TraceabilitySection';
import { FarmerExperience } from '../components/sections/FarmerExperience';
import { BuyerExperience } from '../components/sections/BuyerExperience';
import { FeaturesGrid } from '../components/sections/FeaturesGrid';
import { Testimonials } from '../components/sections/Testimonials';
import { TrustStrip } from '../components/sections/TrustStrip';

const PageHeader: React.FC<{ label: string; title: string; subtitle: string }> = ({ label, title, subtitle }) => (
  <section className="pt-32 sm:pt-36 pb-10 bg-radial-sage">
    <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="max-w-3xl">
        <SectionLabel className="mb-4">{label}</SectionLabel>
        <h1 className="font-display font-extrabold tracking-tight text-foreground leading-[1.04] text-[2.5rem] sm:text-[3.5rem] lg:text-[4rem]">
          {title}
        </h1>
        <p className="mt-5 text-lg text-foreground-secondary leading-relaxed">{subtitle}</p>
      </motion.div>
    </div>
  </section>
);

export const MarketplacePage: React.FC = () => (
  <div className="bg-background">
    <PageHeader label="Marketplace" title="The farm-direct exchange." subtitle="Verified batches from farmers and FPOs across India — transparent pricing, lab-checked quality, full traceability." />
    <MarketplacePreview />
    <MarketIntelligence />
    <FinalCTA />
  </div>
);

export const AIInsightsPage: React.FC = () => (
  <div className="bg-background">
    <PageHeader label="AI Insights" title="Intelligence that moves with the market." subtitle="Demand forecasts, fair-price predictions and crop quality assessment — all in one place." />
    <AIIntelligence />
    <MarketIntelligence />
    <GovSchemes />
    <FinalCTA />
  </div>
);

export const HowItWorksPage: React.FC = () => (
  <div className="bg-background">
    <PageHeader label="How It Works" title="From farm to buyer, without friction." subtitle="Six coordinated steps connect supply and demand with intelligence at every stage." />
    <HowItWorks />
    <FPOAggregation />
    <AIMatching />
    <FinalCTA />
  </div>
);

export const AboutPage: React.FC = () => (
  <div className="bg-background">
    <PageHeader label="About KisanNexus" title="Connecting farms to better markets." subtitle="We build the data and trust layer for Indian agricultural commerce — for farmers, FPOs and buyers alike." />
    <TrustStrip />
    <FeaturesGrid />
    <Testimonials />
    <FinalCTA />
  </div>
);

export const TraceabilityPage: React.FC = () => (
  <div className="bg-background">
    <PageHeader label="Traceability" title="Know where your food comes from." subtitle="Every batch carries an immutable digital passport — origin, quality assays and cold-chain telemetry." />
    <TraceabilitySection />
    <SmartLogistics />
    <FinalCTA />
  </div>
);

export const FarmersPage: React.FC = () => (
  <div className="bg-background">
    <PageHeader label="For Farmers" title="Built for farmers. Designed for simplicity." subtitle="Find buyers, know your price and sell with confidence — all from a calm, mobile-first dashboard." />
    <FarmerExperience />
    <MarketplacePreview />
    <AIMatching />
    <FinalCTA />
  </div>
);

export const BuyersPage: React.FC = () => (
  <div className="bg-background">
    <PageHeader label="For Buyers" title="Procurement made intelligent." subtitle="Source verified produce with clear pricing, quality reports and reliable delivery." />
    <BuyerExperience />
    <MarketplacePreview />
    <FinalCTA />
  </div>
);

export const FpoPage: React.FC = () => (
  <div className="bg-background">
    <PageHeader label="For FPOs" title="Small farms. Collective strength." subtitle="Aggregate member produce, manage packhouses and fulfill large institutional orders." />
    <FPOAggregation />
    <AIMatching />
    <MarketplacePreview />
    <FinalCTA />
  </div>
);

export const ContactPage: React.FC = () => (
  <div className="bg-background">
    <PageHeader label="Contact" title="Let's talk about your harvest." subtitle="Reach the KisanNexus team for partnerships, onboarding or support." />
    <section className="pb-20">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
        <div className="glass-card rounded-[2rem] p-8 sm:p-12 max-w-3xl mx-auto">
          <form className="grid sm:grid-cols-2 gap-5" onSubmit={(e) => e.preventDefault()}>
            {[['Full Name', 'text'], ['Email', 'email'], ['Phone', 'tel'], ['Organization', 'text']].map(([l, t]) => (
              <div key={l}>
                <label className="text-xs font-semibold text-foreground-secondary">{l}</label>
                <input type={t} className="mt-1.5 w-full h-12 px-4 rounded-xl bg-white border border-border focus:outline-none focus:border-brand-fresh focus:ring-2 focus:ring-brand-fresh/30" />
              </div>
            ))}
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-foreground-secondary">Message</label>
              <textarea rows={4} className="mt-1.5 w-full p-4 rounded-xl bg-white border border-border focus:outline-none focus:border-brand-fresh focus:ring-2 focus:ring-brand-fresh/30" />
            </div>
            <div className="sm:col-span-2">
              <button className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-brand-deep text-white font-semibold hover:bg-[#1c2e24] transition-all">
                Send Message <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </form>
          <div className="mt-8 pt-6 border-t border-border flex items-center gap-4 text-sm text-foreground-secondary">
            <span>Toll-Free Kisan Helpdesk</span>
            <a href="mailto:support@KisanNexus.in" className="text-brand-deep font-semibold hover:underline">support@KisanNexus.in</a>
          </div>
        </div>
      </div>
    </section>
    <FinalCTA />
  </div>
);
