import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from './ui/Logo';

const SocialIcon: React.FC<{ children: React.ReactNode; label: string }> = ({ children, label }) => (
  <a href="#" aria-label={label} className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-brand-fresh hover:text-brand-dark transition-colors">
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">{children}</svg>
  </a>
);

const columns = [
  {
    title: 'PLATFORM',
    links: [
      { label: 'Marketplace', to: '/marketplace' },
      { label: 'AI Insights', to: '/ai-insights' },
      { label: 'Traceability', to: '/traceability' },
      { label: 'How It Works', to: '/how-it-works' },
    ],
  },
  {
    title: 'FOR FARMERS',
    links: [
      { label: 'Join KisanNexus', to: '/register?role=farmer' },
      { label: 'My Farm', to: '/farmer/farm' },
      { label: 'AI Assistant', to: '/farmer/assistant' },
      { label: 'Market Prices', to: '/ai-insights' },
    ],
  },
  {
    title: 'FOR BUYERS',
    links: [
      { label: 'Marketplace', to: '/marketplace' },
      { label: 'Bulk Procurement', to: '/buyer/bulk-procurement' },
      { label: 'Suppliers', to: '/buyer/suppliers' },
      { label: 'Orders', to: '/buyer/orders' },
    ],
  },
  {
    title: 'COMPANY',
    links: [
      { label: 'About', to: '/about' },
      { label: 'Contact', to: '/contact' },
      { label: 'Careers', to: '/about' },
      { label: 'Privacy', to: '/about' },
    ],
  },
];

export const Footer: React.FC = () => {
  return (
    <footer className="mt-24 bg-brand-dark text-white/80">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8 py-16">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-10">
          <div className="col-span-2 lg:col-span-2">
            <Logo light size={34} />
            <p className="mt-4 text-sm text-white/60 leading-relaxed max-w-xs">
              AI-powered agricultural marketplace connecting farmers, FPOs and buyers with transparent pricing and intelligent supply chains.
            </p>
            <div className="mt-6 flex items-center gap-3">
              <SocialIcon label="LinkedIn"><path d="M4.98 3.5a2.5 2.5 0 11-.02 5 2.5 2.5 0 01.02-5zM3 9h4v12H3zM9 9h3.8v1.7h.05c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.78 2.65 4.78 6.1V21h-4v-5.4c0-1.3-.02-3-1.8-3-1.8 0-2.08 1.4-2.08 2.85V21H9z"/></SocialIcon>
              <SocialIcon label="Instagram"><path d="M12 2.2c3.2 0 3.6 0 4.85.07 1.17.05 1.8.25 2.23.42.56.22.96.48 1.38.9.42.42.68.82.9 1.38.17.42.37 1.06.42 2.23.06 1.25.07 1.65.07 4.85s0 3.6-.07 4.85c-.05 1.17-.25 1.8-.42 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.17-1.06.37-2.23.42-1.25.06-1.65.07-4.85.07s-3.6 0-4.85-.07c-1.17-.05-1.8-.25-2.23-.42a3.7 3.7 0 01-1.38-.9 3.7 3.7 0 01-.9-1.38c-.17-.42-.37-1.06-.42-2.23C2.2 15.6 2.2 15.2 2.2 12s0-3.6.07-4.85c.05-1.17.25-1.8.42-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.17 1.06-.37 2.23-.42C8.4 2.2 8.8 2.2 12 2.2zm0 3.2A6.6 6.6 0 1018.6 12 6.6 6.6 0 0012 5.4zm0 10.9A4.3 4.3 0 1116.3 12 4.3 4.3 0 0112 16.3zm6.85-11.1a1.54 1.54 0 11-1.54-1.54 1.54 1.54 0 011.54 1.54z"/></SocialIcon>
              <SocialIcon label="X"><path d="M18.9 2H22l-7.5 8.6L23 22h-6.8l-5.3-7-6.1 7H1.7l8-9.2L1 2h7l4.8 6.4zM17.7 20h1.7L7.4 4H5.6z"/></SocialIcon>
              <SocialIcon label="GitHub"><path d="M12 2a10 10 0 00-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.1-1.47-1.1-1.47-.9-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.5 9.5 0 015 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.94.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0012 2z"/></SocialIcon>
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h4 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 mb-4">
                {col.title}
              </h4>
              <ul className="space-y-2.5 text-sm">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link to={l.to} className="text-white/65 hover:text-brand-fresh transition-colors">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-14 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/45">
          <p>© 2026 KisanNexus. Built for a smarter agricultural ecosystem.</p>
          <div className="flex items-center gap-5">
            <span>ISO 9001:2015</span>
            <span>Made for Indian Farmers</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
