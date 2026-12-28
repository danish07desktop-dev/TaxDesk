import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  Crown,
  FileSpreadsheet,
  Repeat,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type { AppRoute } from '../types/invoice';

interface PricingPageProps {
  onNavigate: (route: AppRoute) => void;
  onNotify: (text: string, tone?: 'success' | 'info' | 'tax' | 'amber') => void;
}

const WAITLIST_KEY = 'taxdesk_pro_waitlist_v1';

export function PricingPage({ onNavigate, onNotify }: PricingPageProps) {
  const [email, setEmail] = useState('');
  const [joined, setJoined] = useState<boolean>(() => {
    try {
      return Boolean(window.localStorage.getItem(WAITLIST_KEY));
    } catch {
      return false;
    }
  });

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !cleaned.includes('@')) {
      onNotify('Please enter a valid email address.', 'amber');
      return;
    }
    try {
      window.localStorage.setItem(WAITLIST_KEY, cleaned);
    } catch {
      // ignore storage errors
    }
    setJoined(true);
    setEmail('');
    onNotify('Added to TaxDesk Pro early-access waitlist (stored locally)!', 'success');
  };

  return (
    <div className="no-print animate-page-enter">
      {/* Dark Contrast Header */}
      <section className="obsidian-panel text-white py-14 sm:py-16">
        <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8 text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1 font-ledger text-[10.5px] font-semibold uppercase tracking-widest text-[#86EFAC]">
            <Crown className="h-3.5 w-3.5" />
            Simple, Honest Pricing
          </div>
          <h1 className="font-editorial text-4xl sm:text-5xl font-medium tracking-tight">
            Free forever for solo invoicing.
            <br />
            <em className="italic text-[#86EFAC] font-normal">Pro built for CA-ready studios.</em>
          </h1>
          <p className="mx-auto max-w-xl text-sm sm:text-base text-slate-300 leading-relaxed">
            No lock-in, no mandatory accounts. Upgrade later only if you want multi-client directories, automated CA CSV/GSTR-1 exports, and watermark-free branding.
          </p>
        </div>
      </section>

      {/* Pricing Cards */}
      <section className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8 -mt-8 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* Free Tier */}
          <div className="surface-card rounded-3xl p-8 flex flex-col justify-between gap-8">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-ledger text-[10.5px] font-semibold uppercase tracking-widest text-slate-500">
                  Core Utility
                </span>
                <span className="rounded-full border border-[#16A34A]/30 bg-[#16A34A]/10 px-2.5 py-0.5 font-ledger text-[10px] font-bold text-[#0F5132]">
                  AVAILABLE NOW
                </span>
              </div>
              <h2 className="mt-3 font-editorial text-3xl font-medium text-[#0B131E]">Free Forever</h2>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="font-ledger text-4xl font-bold text-[#0B131E]">₹0</span>
                <span className="text-sm text-slate-500">/ forever · no card needed</span>
              </div>

              <ul className="mt-7 space-y-3 text-sm text-slate-700">
                {[
                  'Unlimited GST & TDS invoices in browser',
                  'Auto CGST/SGST vs IGST vs 0% Export LUT',
                  '3 A4 templates (Classic, Minimal, CA Tax Sheet)',
                  'Dynamic scannable UPI QR code for INR payouts',
                  'Indian Lakh/Crore amount in words',
                  'Rate Lab + Section 44ADA comparison',
                  '100% private localStorage drafts & logo',
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-[#0F5132] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/invoices')}
              className="btn-press w-full flex items-center justify-center gap-2 rounded-full bg-[#0F5132] py-3 text-sm font-semibold text-white hover:bg-[#0B3F27] cursor-pointer"
            >
              Open Invoice Studio
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* Pro Tier */}
          <div className="obsidian-panel rounded-3xl p-8 text-white flex flex-col justify-between gap-8 border border-white/10 shadow-2xl">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-ledger text-[10.5px] font-semibold uppercase tracking-widest text-[#86EFAC]">
                  TaxDesk Pro
                </span>
                <span className="rounded-full border border-[#B45309]/50 bg-[#B45309]/20 px-2.5 py-0.5 font-ledger text-[10px] font-bold text-[#FCD34D]">
                  EARLY ACCESS
                </span>
              </div>
              <h2 className="mt-3 font-editorial text-3xl font-medium">Studio &amp; CA Suite</h2>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="font-ledger text-4xl font-bold">₹299</span>
                <span className="text-sm text-slate-400">/ month (planned launch price)</span>
              </div>

              <ul className="mt-7 space-y-3 text-sm text-slate-200">
                {[
                  { icon: Sparkles, text: 'Remove “Made with TaxDesk” footer watermark' },
                  { icon: FileSpreadsheet, text: 'One-click CA CSV / Excel & GSTR-1 export' },
                  { icon: Users, text: 'Saved Clients Directory & auto-fill GSTINs' },
                  { icon: Repeat, text: 'Recurring monthly retainers & reminders' },
                  { icon: ShieldCheck, text: 'Optional encrypted cloud sync across devices' },
                ].map((feat) => {
                  const Icon = feat.icon;
                  return (
                    <li key={feat.text} className="flex items-start gap-2.5">
                      <Icon className="h-4 w-4 text-[#86EFAC] shrink-0 mt-0.5" />
                      <span>{feat.text}</span>
                    </li>
                  );
                })}
              </ul>
            </div>

            {joined ? (
              <div className="rounded-2xl border border-[#16A34A]/40 bg-[#16A34A]/15 px-4 py-3.5 text-center text-sm font-medium text-[#86EFAC]">
                You’re on the Pro early-access waitlist!
              </div>
            ) : (
              <form onSubmit={handleJoin} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@studio.in"
                  className="flex-1 rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#86EFAC]"
                  aria-label="Email for Pro waitlist"
                />
                <button
                  type="submit"
                  className="btn-press rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#0B131E] hover:bg-[#F6F5F0] cursor-pointer shrink-0"
                >
                  Join Waitlist
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
