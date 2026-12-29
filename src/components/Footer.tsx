import { ShieldCheck } from 'lucide-react';
import type { AppRoute } from '../types/invoice';

const CURRENT_YEAR = new Date().getFullYear();

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="no-print border-t border-slate-900/[0.08] bg-[#EFECE3]/60">
      <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-3">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0B131E]">
                <svg viewBox="0 0 32 32" className="h-4.5 w-4.5" aria-hidden="true">
                  <path d="M8 9.5h16v3.2h-6.3V23h-3.4V12.7H8V9.5z" fill="#F6F5F0" />
                  <circle cx="22.5" cy="21.5" r="2.6" fill="#16A34A" />
                </svg>
              </div>
              <span className="font-editorial text-xl font-semibold text-[#0B131E]">
                TaxDesk
              </span>
            </button>
            <p className="text-xs leading-relaxed text-slate-600 max-w-sm">
              Editorial-grade GST &amp; TDS invoicing crafted for Indian freelancers, consultants, and independent design &amp; engineering studios.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0F5132]/20 bg-[#0F5132]/[0.06] px-3 py-1 text-[11.5px] font-semibold text-[#0F5132]">
              <ShieldCheck className="h-3.5 w-3.5" />
              All data stays in your browser — 100% private.
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <div className="font-ledger text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              Product
            </div>
            <ul className="space-y-2 text-[13px] font-medium text-slate-700">
              <li>
                <button type="button" onClick={() => onNavigate('/')} className="hover:text-[#0F5132] cursor-pointer">
                  Editorial Overview
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/invoices')} className="hover:text-[#0F5132] cursor-pointer">
                  Invoice Studio
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/rate-calculator')} className="hover:text-[#0F5132] cursor-pointer">
                  Rate Lab &amp; 44ADA
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/guides')} className="hover:text-[#0F5132] cursor-pointer">
                  GST &amp; TDS Guides
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-2.5">
            <div className="font-ledger text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              TaxDesk Pro Roadmap
            </div>
            <ul className="space-y-2 text-[13px] font-medium text-slate-700">
              <li>
                <button type="button" onClick={() => onNavigate('/pricing')} className="hover:text-[#0F5132] cursor-pointer">
                  Remove watermark &amp; custom domain
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/pricing')} className="hover:text-[#0F5132] cursor-pointer">
                  One-click CA CSV / GSTR-1 Export
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/pricing')} className="hover:text-[#0F5132] cursor-pointer">
                  Saved Clients &amp; Recurring Retainers
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-slate-900/[0.08] pt-5 flex flex-col gap-3 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>© {CURRENT_YEAR} TaxDesk. Made for India’s independent professionals.</span>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2">
            <button
              type="button"
              onClick={() => onNavigate('/privacy-policy')}
              className="hover:text-[#0F5132]"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/terms-of-service')}
              className="hover:text-[#0F5132]"
            >
              Terms of Service
            </button>
          </nav>
          <span className="font-ledger text-xs">Zero tracking • LocalStorage only</span>
        </div>
      </div>
    </footer>
  );
}
