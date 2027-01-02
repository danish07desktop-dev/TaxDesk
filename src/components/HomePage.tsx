import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Calculator,
  Check,
  ClipboardList,
  CreditCard,
  FileCheck2,
  Globe2,
  Lock,
  Mail,
  QrCode,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type { AppRoute, TaxMode } from '../types/invoice';
import { formatCurrency } from '../utils/formatters';

interface HomePageProps {
  onNavigate: (route: AppRoute) => void;
  onLaunchWithTaxMode: (mode: TaxMode) => void;
}

const TAX_PREVIEW_MODES: Array<{
  mode: TaxMode;
  label: string;
  routeTag: string;
  badge: string;
  subtotal: number;
  taxLines: Array<{ label: string; amount: number }>;
  tds: number;
  currency: 'INR' | 'USD';
  words: string;
  note: string;
}> = [
  {
    mode: 'intra',
    label: 'Intra-State',
    routeTag: 'Karnataka (29) → Karnataka (29)',
    badge: 'CGST + SGST Split',
    subtotal: 120000,
    taxLines: [
      { label: 'CGST @ 9%', amount: 10800 },
      { label: 'SGST @ 9%', amount: 10800 },
    ],
    tds: 12000,
    currency: 'INR',
    words: 'One Lakh Twenty-Nine Thousand Six Hundred Rupees Only',
    note: 'Same state supply automatically splits 18% GST into equal 9% CGST and 9% SGST lines.',
  },
  {
    mode: 'inter',
    label: 'Inter-State',
    routeTag: 'Karnataka (29) → Maharashtra (27)',
    badge: 'IGST Applied',
    subtotal: 120000,
    taxLines: [{ label: 'IGST @ 18%', amount: 21600 }],
    tds: 12000,
    currency: 'INR',
    words: 'One Lakh Twenty-Nine Thousand Six Hundred Rupees Only',
    note: 'Different Indian state applies full 18% IGST while Section 194J TDS stays strictly on the ₹1,20,000 subtotal.',
  },
  {
    mode: 'export',
    label: 'Export (LUT)',
    routeTag: 'India → United States',
    badge: '0% Zero-Rated LUT',
    subtotal: 2400,
    taxLines: [{ label: 'GST (Export under LUT)', amount: 0 }],
    tds: 0,
    currency: 'USD',
    words: 'Two Thousand Four Hundred Dollars Only',
    note: 'Foreign clients trigger 0% GST automatically, reveal the LUT ARN field, and add the statutory export declaration.',
  },
];

export function HomePage({ onNavigate, onLaunchWithTaxMode }: HomePageProps) {
  const [previewMode, setPreviewMode] = useState<TaxMode>('inter');
  const activePreview = TAX_PREVIEW_MODES.find((m) => m.mode === previewMode) || TAX_PREVIEW_MODES[1];
  const previewTaxSum = activePreview.taxLines.reduce((acc, l) => acc + l.amount, 0);
  const previewTotal = activePreview.subtotal + previewTaxSum;
  const previewNet = previewTotal - activePreview.tds;
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [cardTilt, setCardTilt] = useState({ x: 0, y: 0, active: false });

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPrefersReducedMotion(mediaQuery.matches);
    update();
    mediaQuery.addEventListener('change', update);
    return () => mediaQuery.removeEventListener('change', update);
  }, []);

  const handleCardMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 7;
    const y = ((event.clientY - rect.top) / rect.height - 0.5) * -7;
    setCardTilt({ x, y, active: true });
  };

  const resetCardTilt = () => setCardTilt({ x: 0, y: 0, active: false });

  return (
    <div className="animate-page-enter">
      {/* Layer 0: Rich Obsidian Slate Editorial Hero */}
      <section className="obsidian-panel hero-obsidian relative overflow-hidden text-white">
        <div className="mx-auto max-w-[1400px] px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.09] px-3.5 py-1 text-xs font-medium text-[#D6ECE1] shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_12px_32px_-18px_rgba(0,0,0,0.45)] hero-glass-pill hero-stagger hero-stagger-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#CFE5DA]" />
                Built for Indian Freelancers, Studios &amp; Consultants
              </div>

              <h1 className="font-display text-[2.65rem] leading-[1.02] sm:text-5xl lg:text-[3.75rem] font-semibold tracking-[-0.04em] text-[#FFFFFF] hero-stagger hero-stagger-2">
                <span className="block"><span className="hero-type-accent">Invoicing</span> made simple.</span>
                <span className="block">No <span className="hero-type-accent">GST</span> or <span className="hero-type-accent">TDS</span> expertise needed.</span>
              </h1>

              <p className="max-w-xl text-base sm:text-[1.05rem] leading-relaxed text-[#D6ECE1] hero-stagger hero-stagger-3">
                Create professional invoices, let ZyroBill calculate <span className="hero-copy-emphasis">CGST/SGST vs IGST</span> and <span className="hero-copy-emphasis">TDS</span> automatically, track payments with
                <span className="hero-copy-emphasis"> advance and balance due</span>, and share a clean PDF with your client — or export a <span className="hero-copy-emphasis">CA-ready CSV</span> at year-end.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1 hero-stagger hero-stagger-4">
                <button
                  type="button"
                  id="hero-open-studio"
                  onClick={() => onNavigate('/invoices')}
                  className="btn-press hero-cta-primary group inline-flex items-center gap-2 rounded-full bg-[#FFFFFF] px-6 py-3 text-sm font-semibold text-[#0F4C3A] shadow-lg shadow-black/10 hover:bg-white cursor-pointer"
                >
                  Create Free Invoice
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
                <button
                  type="button"
                  id="hero-open-ratelab"
                  onClick={() => onNavigate('/rate-calculator')}
                  className="btn-press hero-cta-secondary group inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/5 px-5 py-3 text-sm font-semibold text-white hover:bg-white/15 cursor-pointer"
                >
                  <Calculator className="h-4 w-4 text-[#D6ECE1] transition-transform duration-200 group-hover:scale-105" />
                  Try Rate Lab
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 text-xs text-[#D6ECE1] hero-stagger hero-stagger-5">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-[#D6ECE1]" />
                  Guest work stays in this tab
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-[#D6ECE1]" />
                  No signup required
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <FileCheck2 className="h-3.5 w-3.5 text-[#D6ECE1]" />
                  Single-page A4 PDF
                </span>
              </div>
            </div>

            {/* Right Floating Tilted A4 Preview Card */}
            <div className="lg:col-span-6 flex justify-center lg:justify-end">
              <div className="relative w-full max-w-[440px] hero-stagger hero-stagger-6 hero-card-float">
                {/* Ambient glow behind tilted paper */}
                <div
                  className="pointer-events-none absolute -inset-4 rounded-[2rem] opacity-30"
                  style={{
                    background:
                      'radial-gradient(circle at 60% 40%, rgba(15, 76, 58, 0.42), rgba(15, 76, 58, 0.1) 60%, transparent 80%)',
                  }}
                />

                {/* Floating feature badges */}
                <div className="pointer-events-none absolute -top-6 right-0 hidden items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.08] px-3 py-1.5 text-[11px] font-medium text-[#D6ECE1] shadow-[0_12px_32px_-18px_rgba(0,0,0,0.55)] lg:flex hero-floating-badge hero-badge-1">
                  <Calculator className="h-3.5 w-3.5 text-[#D6ECE1]" />
                  GST Calculated
                </div>
                <div className="pointer-events-none absolute left-[-0.75rem] top-[34%] hidden items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.08] px-3 py-1.5 text-[11px] font-medium text-[#D6ECE1] shadow-[0_12px_32px_-18px_rgba(0,0,0,0.55)] lg:flex hero-floating-badge hero-badge-2">
                  <CreditCard className="h-3.5 w-3.5 text-[#D6ECE1]" />
                  Payment Tracked
                </div>
                <div className="pointer-events-none absolute bottom-[-1rem] right-0 hidden items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.08] px-3 py-1.5 text-[11px] font-medium text-[#D6ECE1] shadow-[0_12px_32px_-18px_rgba(0,0,0,0.55)] lg:flex hero-floating-badge hero-badge-3">
                  <FileCheck2 className="h-3.5 w-3.5 text-[#D6ECE1]" />
                  A4 PDF Ready
                </div>
                <div className="pointer-events-none absolute bottom-[31%] left-[-0.75rem] hidden items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.08] px-3 py-1.5 text-[11px] font-medium text-[#D6ECE1] shadow-[0_12px_32px_-18px_rgba(0,0,0,0.55)] lg:flex hero-floating-badge hero-badge-4">
                  <Sparkles className="h-3.5 w-3.5 text-[#D6ECE1]" />
                  TDS Support
                </div>

                {/* Tilted Floating Paper */}
<div
                  onClick={() => onNavigate('/invoices')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && onNavigate('/invoices')}
                  onMouseMove={handleCardMove}
                  onMouseLeave={resetCardTilt}
                  className="relative cursor-pointer rounded-xl bg-white p-6 text-[#13221C] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.55),0_0_0_1px_rgba(255,255,255,0.12)] transition-transform duration-300 ease-out lg:rotate-[2.2deg] hover:lg:rotate-0 hover:-translate-y-1 hero-preview-card hero-card-depth"
                  style={
                    cardTilt.active
                      ? {
                          transform: `perspective(1100px) rotateX(${cardTilt.y}deg) rotateY(${cardTilt.x}deg) translateY(-6px)`,
                          boxShadow:
                            '0 40px 80px -20px rgba(0,0,0,0.62), 0 0 0 1px rgba(255,255,255,0.16)',
                        }
                      : undefined
                  }
                >
                  <div className="flex items-start justify-between border-b-2 border-[#0F4C3A] pb-3.5">
                    <div>
                      <div className="font-display text-lg font-semibold leading-tight text-[#13221C]">
                        Arjun Mehta Studio
                      </div>
                      <div className="mt-0.5 font-body text-[9.5px] text-slate-500">
                        GSTIN: 29ABCDE1234F1Z5 · KA (29)
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="inline-block rounded bg-[#0F4C3A] px-2 py-0.5 font-body text-[9px] font-semibold tracking-widest uppercase text-white">
                        Tax Invoice
                      </span>
                      <div className="mt-1 font-body text-xs font-semibold text-[#0B3B2E]">
                        #TXD-2026-001
                      </div>
                    </div>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between rounded-lg bg-[#E6F2EC] border border-[#C8D6CE] px-3 py-2 text-[10px]">
                    <div>
                      <div className="text-[8.5px] uppercase tracking-wider font-semibold text-slate-500">
                        Bill To
                      </div>
                      <div className="font-semibold text-[#13221C]">NovaStack Pvt Ltd · MH (27)</div>
                    </div>
                    <span className="rounded-full border border-[#0F4C3A]/20 bg-white px-2 py-0.5 font-body text-[9px] font-semibold text-[#0B3B2E] hero-shimmer">
                      IGST 18%
                    </span>
                  </div>

                  <div className="mt-3.5 space-y-2 text-[10.5px]">
                    <div className="flex justify-between border-b border-slate-100 pb-1.5">
                      <div>
                        <div className="font-semibold text-[#13221C]">Frontend Architecture</div>
                        <div className="font-body text-[9px] text-slate-500">SAC 998314 · 60 hrs × ₹1,500</div>
                      </div>
                      <div className="font-body font-semibold">₹90,000.00</div>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-1.5">
                      <div>
                        <div className="font-semibold text-[#13221C]">Design System Sprint</div>
                        <div className="font-body text-[9px] text-slate-500">SAC 998391 · 1 × ₹25,000</div>
                      </div>
                      <div className="font-body font-semibold">₹25,000.00</div>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-12 gap-3 items-end">
                    <div className="col-span-5 flex items-center gap-2 rounded-lg border border-slate-200 bg-[#E6F2EC]/70 p-2">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-white border border-slate-200">
                        <QrCode className="h-6 w-6 text-[#13221C]" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-body text-[8.5px] font-semibold uppercase text-[#0B3B2E]">
                          UPI Ready
                        </div>
                        <div className="truncate font-body text-[8px] text-slate-500">
                          arjun@okaxis
                        </div>
                      </div>
                    </div>

                    <div className="col-span-7 space-y-1 text-[10px]">
                      <div className="flex justify-between text-slate-500">
                        <span>Subtotal</span>
                        <span className="font-body text-slate-800">₹1,15,000.00</span>
                      </div>
                      <div className="flex justify-between text-slate-500">
                        <span>IGST (18%)</span>
                        <span className="font-body text-slate-800">₹20,700.00</span>
                      </div>
                      <div className="flex justify-between text-[#0F4C3A] font-medium">
                        <span>Less: TDS 194J</span>
                        <span className="font-body">-₹11,500.00</span>
                      </div>
                      <div className="flex justify-between rounded-md bg-[#0B3B2E] px-2.5 py-1.5 text-white mt-1.5 hero-shimmer">
                        <span className="text-[9px] uppercase tracking-wider font-semibold text-[#D6ECE1]">
                          Net Payable
                        </span>
                        <span className="font-body text-xs font-display font-bold">₹1,24,200.00</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Floating Accent Chip */}
                <div className="hidden sm:flex items-center gap-2 rounded-full border border-[#0F4C3A]/30 bg-[#E6F2EC] px-3.5 py-1.5 text-[11px] font-semibold text-[#0B3B2E] shadow-xl absolute -bottom-4 -left-6">
                  <Sparkles className="h-3.5 w-3.5 text-[#0F4C3A]" />
                  <span>Sec 194J TDS auto-computed on subtotal</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* What ZyroBill Does for You — 4 Feature Cards */}
      <section className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-10">
          <div className="max-w-2xl">
            <div className="font-body text-[11px] font-semibold uppercase tracking-widest text-[#0B3B2E] mb-2">
              What ZyroBill Does for You
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#13221C]">
              Simple invoicing, no jargon required.
            </h2>
          </div>
          <p className="text-sm text-slate-600 max-w-sm">
            Everything you need to bill clients and get paid — explained in plain language.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <article className="surface-card card-pop rounded-2xl p-7 flex flex-col justify-between gap-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#CFE5DA] text-[#0B3B2E] border border-[#0F4C3A]/15">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <h3 className="mt-5 font-display text-2xl font-medium text-[#13221C]">
                Smart Invoices
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Fill in your client and work details. ZyroBill handles GST, TDS, and line-item math automatically — no prior tax knowledge needed.
              </p>
            </div>
          </article>

          <article className="surface-card card-pop rounded-2xl p-7 flex flex-col justify-between gap-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F4C3A]/[0.09] text-[#0F4C3A] border border-[#0F4C3A]/20">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <h3 className="mt-5 font-display text-2xl font-medium text-[#13221C]">
                Partial Payments
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Every invoice clearly shows Due Date, Advance Received, and Balance Due — so you always know exactly what’s still owed.
              </p>
            </div>
          </article>

          <article className="surface-card card-pop rounded-2xl p-7 flex flex-col justify-between gap-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#CFE5DA] text-[#0B3B2E] border border-[#0F4C3A]/15">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <h3 className="mt-5 font-display text-2xl font-medium text-[#13221C]">
                One-Click CA Export
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Export a clean year-end CSV report with all your invoice totals and tax figures — no messy spreadsheets or manual sorting.
              </p>
            </div>
          </article>

          <article className="surface-card card-pop rounded-2xl p-7 flex flex-col justify-between gap-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F4C3A]/[0.09] text-[#0F4C3A] border border-[#0F4C3A]/20">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h3 className="mt-5 font-display text-2xl font-medium text-[#13221C]">
                Simple Leads CRM
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Track client inquiries, update stages, and convert any lead into a prefilled invoice draft with one click.
              </p>
            </div>
          </article>
        </div>
      </section>

      {/* How it Works — 3-Step Strip */}
      <section className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-10">
          <div className="max-w-2xl">
            <div className="font-body text-[11px] font-semibold uppercase tracking-widest text-[#0B3B2E] mb-2">
              How It Works
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#13221C]">
              Three steps to getting paid.
            </h2>
          </div>
          <p className="text-sm text-slate-600 max-w-sm">
            From first client message to invoice in your client’s inbox.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="surface-card rounded-2xl p-7 text-center">
            <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-[#0F4C3A] text-white mx-auto mb-4">
              <span className="font-display font-bold">1</span>
            </div>
            <h3 className="font-semibold text-lg text-[#13221C] mb-2">Add client &amp; work</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Enter your client’s name, email, and what you did. Choose your currency and tax rate — ZyroBill handles the rest.
            </p>
          </div>
          <div className="surface-card rounded-2xl p-7 text-center">
            <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-[#0F4C3A] text-white mx-auto mb-4">
              <span className="font-display font-bold">2</span>
            </div>
            <h3 className="font-semibold text-lg text-[#13221C] mb-2">Track payments &amp; taxes</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Record advance received, mark payments as partial or paid, and watch your balance due update automatically. Taxes are calculated for you.
            </p>
          </div>
          <div className="surface-card rounded-2xl p-7 text-center">
            <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-[#0F4C3A] text-white mx-auto mb-4">
              <span className="font-display font-bold">3</span>
            </div>
            <h3 className="font-semibold text-lg text-[#13221C] mb-2">Share PDF or export for CA</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Download a clean A4 PDF to share with your client, or export a CA-ready CSV at year-end. That’s it.
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Tax Mode Preview */}
      <section className="mx-auto max-w-[1400px] px-4 pb-16 sm:px-6 lg:px-8 lg:pb-20">
        <div className="surface-card rounded-3xl p-6 sm:p-10 lg:p-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-5 space-y-5">
              <div className="font-body text-[11px] font-semibold uppercase tracking-widest text-[#0B3B2E]">
                Live Tax Logic Preview
              </div>
              <h2 className="font-display text-3xl sm:text-[2.25rem] font-medium leading-tight text-[#13221C]">
                Toggle Domestic vs Export and watch the ledger adapt.
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                {activePreview.note}
              </p>

              {/* Mode Switcher */}
              <div className="flex flex-wrap gap-2 pt-1">
                {TAX_PREVIEW_MODES.map((m) => {
                  const active = previewMode === m.mode;
                  return (
                    <button
                      key={m.mode}
                      type="button"
                      onClick={() => setPreviewMode(m.mode)}
                      className={`btn-press inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold border cursor-pointer ${
                        active
                          ? m.mode === 'export'
                            ? 'bg-[#0F4C3A] text-white border-[#0F4C3A] shadow-sm'
                            : 'bg-[#0F4C3A] text-white border-[#0F4C3A] shadow-sm'
                          : 'bg-[#E6F2EC] text-slate-700 border-[#C8D6CE] hover:border-slate-900/20'
                      }`}
                    >
                      {m.mode === 'export' && <Globe2 className="h-3.5 w-3.5" />}
                      {m.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onLaunchWithTaxMode(previewMode)}
                className="btn-press inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B3B2E] hover:underline cursor-pointer pt-1"
              >
                Open this scenario in Invoice Studio
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>

            {/* Live Ledger Readout Card */}
            <div className="lg:col-span-7">
              <div
                key={previewMode}
                className="rounded-2xl border border-[#C8D6CE] bg-[#FFFFFF] p-6 sm:p-7 animate-fade-in"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-4">
                  <div>
                    <div className="font-body text-[10.5px] text-slate-500">
                      Supply Route
                    </div>
                    <div className="mt-0.5 text-sm font-display font-bold text-[#13221C]">
                      {activePreview.routeTag}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 font-body text-[10.5px] font-semibold border ${
                      previewMode === 'export'
                        ? 'bg-[#E6F2EC] text-[#0F4C3A] border-[#0F4C3A]/25'
                        : 'bg-[#CFE5DA] text-[#0B3B2E] border-[#0F4C3A]/20'
                    }`}
                  >
                    {activePreview.badge}
                  </span>
                </div>

                <div className="mt-4 divide-y divide-slate-200/70 text-sm">
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-600">Taxable Subtotal</span>
                    <span className="font-body font-semibold text-[#13221C]">
                      {formatCurrency(activePreview.subtotal, activePreview.currency)}
                    </span>
                  </div>
                  {activePreview.taxLines.map((line) => (
                    <div key={line.label} className="flex items-center justify-between py-2.5">
                      <span className={previewMode === 'export' ? 'text-[#0F4C3A] font-medium' : 'text-[#0B3B2E] font-medium'}>
                        {line.label}
                      </span>
                      <span className="font-body font-semibold text-[#13221C]">
                        {formatCurrency(line.amount, activePreview.currency)}
                      </span>
                    </div>
                  ))}
                  {activePreview.tds > 0 && (
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-[#0F4C3A] font-medium">Less: TDS @ 10% (u/s 194J)</span>
                      <span className="font-body font-semibold text-[#0F4C3A]">
                        -{formatCurrency(activePreview.tds, activePreview.currency)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-xl bg-[#0B3B2E] px-5 py-4 text-white">
                  <div>
                    <div className="font-body text-[9.5px] uppercase tracking-widest text-[#D6ECE1]">
                      Net Payable Amount
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">{activePreview.words}</div>
                  </div>
                  <div className="font-body text-2xl font-display font-bold tracking-tight">
                    {formatCurrency(previewNet, activePreview.currency)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dark Contrast Pro Roadmap Banner */}
      <section className="mx-auto max-w-[1400px] px-4 pb-20 sm:px-6 lg:px-8">
        <div className="obsidian-panel rounded-3xl px-6 py-12 sm:px-12 sm:py-14 text-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-1.5 font-body text-[10.5px] uppercase tracking-widest text-[#D6ECE1]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Free Forever Core · Pro Available
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-medium leading-tight">
              Need watermark-free PDFs, unlimited invoices, and email support?
            </h2>
            <p className="text-sm text-[#D6ECE1] leading-relaxed">
              Your client-side Invoice Studio and Rate Lab remain free. ZyroBill Pro removes the watermark and raises the saved-invoice limit, with email support.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/pricing')}
              className="btn-press inline-flex items-center gap-2 rounded-full border border-[#0F4C3A]/20 bg-white px-6 py-3 text-sm font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC] cursor-pointer"
            >
              View Pro plans
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
