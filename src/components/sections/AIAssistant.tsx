import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, Send, Sparkles } from 'lucide-react';
import { Reveal } from '../ui/Reveal';
import { SectionHeading } from '../ui/SectionHeading';

const langs = ['English', 'हिंदी', 'मराठी'];

export const AIAssistant: React.FC = () => {
  const [lang, setLang] = useState('English');
  const [listening, setListening] = useState(false);

  return (
    <section className="py-24 sm:py-32 bg-background">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
        <Reveal>
          <SectionHeading
            label="Multilingual AI Assistant"
            title={<>Ask KisanNexus<br />anything.</>}
            subtitle="Voice-first, multilingual guidance for farmers — in the language they're most comfortable with."
          />
        </Reveal>

        <Reveal delay={0.1}>
          <div className="mt-12 max-w-3xl mx-auto glass-card rounded-[2rem] p-6 sm:p-8">
            {/* language control */}
            <div className="flex items-center justify-between mb-5">
              <div className="flex gap-1.5">
                {langs.map((l) => (
                  <button
                    key={l}
                    onClick={() => setLang(l)}
                    className={`text-[13px] px-3.5 py-1.5 rounded-full transition-all ${
                      lang === l ? 'bg-brand-deep text-white' : 'bg-white border border-border text-foreground-secondary'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-brand-primary">
                <Sparkles className="w-3.5 h-3.5" /> KisanNexus AI
              </span>
            </div>

            {/* chat */}
            <div className="space-y-4">
              <div className="flex justify-end">
                <div className="max-w-xs bg-brand-deep text-white text-sm rounded-2xl rounded-br-sm px-4 py-3">
                  Should I sell my tomatoes now?
                </div>
              </div>
              <div className="flex gap-3">
                <span className="w-8 h-8 rounded-full bg-brand-fresh/20 grid place-items-center text-brand-deep shrink-0">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div className="max-w-md bg-white border border-border text-sm rounded-2xl rounded-bl-sm px-4 py-3 text-foreground leading-relaxed">
                  Based on current demand and predicted price movement, waiting <strong>5–7 days</strong> may provide a better opportunity.
                </div>
              </div>
            </div>

            {/* input */}
            <div className="mt-6 flex items-center gap-2 rounded-full bg-white border border-border p-2 pl-5">
              <input
                placeholder="Type or speak your question..."
                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-foreground-muted focus:outline-none"
              />
              <button className="w-10 h-10 rounded-full bg-white border border-border grid place-items-center text-foreground-secondary hover:text-brand-deep transition-colors">
                <Send className="w-4 h-4" />
              </button>
              <button
                onClick={() => setListening((v) => !v)}
                className={`w-12 h-12 rounded-full grid place-items-center transition-all ${
                  listening ? 'bg-brand-fresh text-brand-dark' : 'bg-brand-deep text-white'
                }`}
              >
                <Mic className="w-5 h-5" />
              </button>
            </div>

            <AnimatePresence>
              {listening && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-3 flex items-center justify-center gap-1.5 h-10"
                >
                  {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                    <span
                      key={i}
                      className="w-1 bg-brand-fresh rounded-full animate-[wave_1s_ease-in-out_infinite]"
                      style={{ height: '40%', animationDelay: `${i * 0.1}s` }}
                    />
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </Reveal>
      </div>
    </section>
  );
};
