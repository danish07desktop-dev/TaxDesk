import { ShieldCheck } from 'lucide-react';
import type { AppRoute } from '../types/invoice';

const CURRENT_YEAR = new Date().getFullYear();

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="no-print border-t border-[#C8D6CE] bg-[#E6F2EC]/60">
      <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-3">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0B3B2E]">
                <img src="/zyrobill-icon.svg" alt="" className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <span className="font-editorial text-xl font-semibold text-[#13221C]">
            ZyroBill
              </span>
            </button>
            <p className="text-xs leading-relaxed text-slate-600 max-w-sm">
              Editorial-grade GST &amp; TDS invoicing crafted for Indian freelancers, consultants, and independent design &amp; engineering studios.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0F4C3A]/20 bg-[#CFE5DA] px-3 py-1 text-[11.5px] font-semibold text-[#0B3B2E]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Account data is user-scoped; guest work stays in this tab.
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <div className="font-ledger text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              Product
            </div>
            <ul className="space-y-2 text-[13px] font-medium text-slate-700">
              <li>
                <button type="button" onClick={() => onNavigate('/')} className="hover:text-[#0B3B2E] cursor-pointer">
                  Editorial Overview
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/invoices')} className="hover:text-[#0B3B2E] cursor-pointer">
                  Invoice Studio
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/rate-calculator')} className="hover:text-[#0B3B2E] cursor-pointer">
                  Rate Lab &amp; 44ADA
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/guides')} className="hover:text-[#0B3B2E] cursor-pointer">
                  GST &amp; TDS Guides
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-2.5">
            <div className="font-ledger text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              ZyroBill Pro Roadmap
            </div>
            <ul className="space-y-2 text-[13px] font-medium text-slate-700">
              <li>
                <button type="button" onClick={() => onNavigate('/pricing')} className="hover:text-[#0B3B2E] cursor-pointer">
                  Remove watermark &amp; custom domain
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/pricing')} className="hover:text-[#0B3B2E] cursor-pointer">
                  One-click CA CSV / GSTR-1 Export
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/pricing')} className="hover:text-[#0B3B2E] cursor-pointer">
                  Saved Clients &amp; Recurring Retainers
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-[#C8D6CE] pt-5 flex flex-col gap-3 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>© {CURRENT_YEAR} ZyroBill. Made for India's independent professionals.</span>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2">
            <button
              type="button"
              onClick={() => onNavigate('/privacy')}
              className="hover:text-[#0B3B2E]"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/terms')}
              className="hover:text-[#0B3B2E]"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/refund')}
              className="hover:text-[#0B3B2E]"
            >
              Cancellation Policy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="hover:text-[#0B3B2E]"
            >
              Contact
            </button>
          </nav>
          <span className="font-ledger text-xs">Supabase account storage • Guest session only</span>
        </div>
      </div>
    </footer>
  );
}
