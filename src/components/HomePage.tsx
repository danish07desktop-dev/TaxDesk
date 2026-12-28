import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Calculator,
  Check,
  FileCheck2,
  Globe2,
  Layers,
  Lock,
  QrCode,
  ShieldCheck,
  Sparkles,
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

  return (
    <div className="animate-page-enter">
      {/* Layer 0: Rich Obsidian Slate Editorial Hero */}
      <section className="obsidian-panel relative overflow-hidden text-white">
        <div className="mx-auto max-w-[1400px] px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1 text-xs font-medium text-[#86EFAC]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
                Built for Indian Freelancers, Studios &amp; Consultants
              </div>

              <h1 className="font-editorial text-[2.65rem] leading-[1.06] sm:text-5xl lg:text-[3.75rem] font-medium tracking-tight text-[#F6F5F0]">
                Smart GST &amp; TDS invoicing, crafted like a{' '}
                <em className="italic text-[#86EFAC] font-normal">private ledger.</em>
              </h1>

              <p className="max-w-xl text-base sm:text-[1.05rem] leading-relaxed text-slate-300">
                Auto-calculate CGST/SGST vs IGST, deduct Section 194J &amp; 194C TDS on the taxable subtotal, convert totals to Indian Lakh/Crore words, and embed scannable UPI QR codes—all inside your browser.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  id="hero-open-studio"
                  onClick={() => onNavigate('/invoices')}
                  className="btn-press inline-flex items-center gap-2 rounded-full bg-[#16A34A] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-950/50 hover:bg-[#15803D] cursor-pointer"
                >
                  Open Invoice Studio
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  id="hero-open-ratelab"
                  onClick={() => onNavigate('/rate-calculator')}
                  className="btn-press inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.05] px-5 py-3 text-sm font-semibold text-white hover:bg-white/[0.1] cursor-pointer"
                >
                  <Calculator className="h-4 w-4 text-[#86EFAC]" />
                  Try Rate Lab
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-[#86EFAC]" />
                  100% browser private
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-[#86EFAC]" />
                  No signup required
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <FileCheck2 className="h-3.5 w-3.5 text-[#86EFAC]" />
                  Single-page A4 PDF
                </span>
              </div>
            </div>

            {/* Right Floating Tilted A4 Preview Card */}
            <div className="lg:col-span-6 flex justify-center lg:justify-end">
              <div className="relative w-full max-w-[440px]">
                {/* Ambient glow behind tilted paper */}
                <div
                  className="pointer-events-none absolute -inset-4 rounded-[2rem] opacity-45 blur-2xl"
                  style={{
                    background:
                      'radial-gradient(circle at 60% 40%, rgba(22, 163, 74, 0.45), rgba(15, 81, 50, 0.1) 60%, transparent 80%)',
                  }}
                />

                {/* Tilted Floating Paper */}
                <div
                  onClick={() => onNavigate('/invoices')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && onNavigate('/invoices')}
                  className="relative cursor-pointer rounded-xl bg-white p-6 text-[#0B131E] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.55),0_0_0_1px_rgba(255,255,255,0.12)] transition-transform duration-500 ease-out lg:rotate-[2.2deg] hover:rotate-0 hover:-translate-y-1"
                >
                  <div className="flex items-start justify-between border-b-2 border-[#0F5132] pb-3.5">
                    <div>
                      <div className="font-editorial text-lg font-semibold leading-tight text-[#0B131E]">
                        Arjun Mehta Studio
                      </div>
                      <div className="mt-0.5 font-ledger text-[9.5px] text-slate-500">
                        GSTIN: 29ABCDE1234F1Z5 · KA (29)
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="inline-block rounded bg-[#0F5132] px-2 py-0.5 font-ledger text-[9px] font-semibold tracking-widest uppercase text-white">
                        Tax Invoice
                      </span>
                      <div className="mt-1 font-ledger text-xs font-semibold text-[#0F5132]">
                        #TXD-2026-001
                      </div>
                    </div>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between rounded-lg bg-[#F6F5F0] border border-slate-900/[0.06] px-3 py-2 text-[10px]">
                    <div>
                      <div className="text-[8.5px] uppercase tracking-wider font-semibold text-slate-500">
                        Bill To
                      </div>
                      <div className="font-semibold text-[#0B131E]">NovaStack Pvt Ltd · MH (27)</div>
                    </div>
                    <span className="rounded-full border border-[#0F5132]/20 bg-white px-2 py-0.5 font-ledger text-[9px] font-semibold text-[#0F5132]">
                      IGST 18%
                    </span>
                  </div>

                  <div className="mt-3.5 space-y-2 text-[10.5px]">
                    <div className="flex justify-between border-b border-slate-100 pb-1.5">
                      <div>
                        <div className="font-semibold text-[#0B131E]">Frontend Architecture</div>
                        <div className="font-ledger text-[9px] text-slate-500">SAC 998314 · 60 hrs × ₹1,500</div>
                      </div>
                      <div className="font-ledger font-semibold">₹90,000.00</div>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-1.5">
                      <div>
                        <div className="font-semibold text-[#0B131E]">Design System Sprint</div>
                        <div className="font-ledger text-[9px] text-slate-500">SAC 998391 · 1 × ₹25,000</div>
                      </div>
                      <div className="font-ledger font-semibold">₹25,000.00</div>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-12 gap-3 items-end">
                    <div className="col-span-5 flex items-center gap-2 rounded-lg border border-slate-200 bg-[#F6F5F0]/70 p-2">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-white border border-slate-200">
                        <QrCode className="h-6 w-6 text-[#0B131E]" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-ledger text-[8.5px] font-semibold uppercase text-[#0F5132]">
                          UPI Ready
                        </div>
                        <div className="truncate font-ledger text-[8px] text-slate-500">
                          arjun@okaxis
                        </div>
                      </div>
                    </div>

                    <div className="col-span-7 space-y-1 text-[10px]">
                      <div className="flex justify-between text-slate-500">
                        <span>Subtotal</span>
                        <span className="font-ledger text-slate-800">₹1,15,000.00</span>
                      </div>
                      <div className="flex justify-between text-slate-500">
                        <span>IGST (18%)</span>
                        <span className="font-ledger text-slate-800">₹20,700.00</span>
                      </div>
                      <div className="flex justify-between text-[#B45309] font-medium">
                        <span>Less: TDS 194J</span>
                        <span className="font-ledger">-₹11,500.00</span>
                      </div>
                      <div className="flex justify-between rounded-md bg-[#0B131E] px-2.5 py-1.5 text-white mt-1.5">
                        <span className="text-[9px] uppercase tracking-wider font-semibold text-[#86EFAC]">
                          Net Payable
                        </span>
                        <span className="font-ledger text-xs font-bold">₹1,24,200.00</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Floating Accent Chip */}
                <div className="hidden sm:flex items-center gap-2 rounded-full border border-[#B45309]/30 bg-[#FFFBEB] px-3.5 py-1.5 text-[11px] font-semibold text-[#92400E] shadow-xl absolute -bottom-4 -left-6">
                  <Sparkles className="h-3.5 w-3.5 text-[#B45309]" />
                  <span>Sec 194J TDS auto-computed on subtotal</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why TaxDesk — 3-Card Bento Grid */}
      <section className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-10">
          <div className="max-w-2xl">
            <div className="font-ledger text-[11px] font-semibold uppercase tracking-widest text-[#0F5132] mb-2">
              Why TaxDesk
            </div>
            <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#0B131E]">
              Financial precision without enterprise bloat.
            </h2>
          </div>
          <p className="text-sm text-slate-600 max-w-sm">
            Designed around how Indian CAs, corporate accounts payable teams, and solo freelancers actually work.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <article className="surface-card rounded-2xl p-7 flex flex-col justify-between gap-6 transition-transform duration-200 hover:-translate-y-0.5">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F5132]/[0.08] text-[#0F5132] border border-[#0F5132]/15">
                <Layers className="h-5 w-5" />
              </div>
              <h3 className="mt-5 font-editorial text-2xl font-medium text-[#0B131E]">
                Zero-guesswork GST &amp; TDS engine
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Switches cleanly between CGST+SGST, IGST, and Export LUT 0% the instant you change state or country—and always calculates 194J/194C TDS strictly on the taxable subtotal.
              </p>
            </div>
            <div className="font-ledger text-[11px] text-[#0F5132] font-semibold border-t border-slate-100 pt-3">
              CBDT Circular No. 23/2017 compliant
            </div>
          </article>

          <article className="surface-card rounded-2xl p-7 flex flex-col justify-between gap-6 transition-transform duration-200 hover:-translate-y-0.5">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#B45309]/[0.09] text-[#B45309] border border-[#B45309]/20">
                <FileCheck2 className="h-5 w-5" />
              </div>
              <h3 className="mt-5 font-editorial text-2xl font-medium text-[#0B131E]">
                Three CA-approved A4 templates
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Switch effortlessly between <strong>Classic Ledger</strong>, <strong>Minimal Studio</strong>, and <strong>CA Tax Sheet</strong>—with Indian Lakh/Crore words and tabular ledger figures.
              </p>
            </div>
            <div className="font-ledger text-[11px] text-[#B45309] font-semibold border-t border-slate-100 pt-3">
              ₹1,24,200.00 · Print-isolated PDF
            </div>
          </article>

          <article className="surface-card rounded-2xl p-7 flex flex-col justify-between gap-6 transition-transform duration-200 hover:-translate-y-0.5">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B131E]/[0.07] text-[#0B131E] border border-[#0B131E]/15">
                <QrCode className="h-5 w-5" />
              </div>
              <h3 className="mt-5 font-editorial text-2xl font-medium text-[#0B131E]">
                Faster payouts with dynamic UPI QR
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Every INR invoice embeds a scannable QR code locked to the exact net payable amount after TDS, paired with a polite one-click WhatsApp payment note.
              </p>
            </div>
            <div className="font-ledger text-[11px] text-slate-600 font-semibold border-t border-slate-100 pt-3">
              upi://pay?am=exact_net_payable
            </div>
          </article>
        </div>
      </section>

      {/* Interactive Tax Mode Preview */}
      <section className="mx-auto max-w-[1400px] px-4 pb-16 sm:px-6 lg:px-8 lg:pb-20">
        <div className="surface-card rounded-3xl p-6 sm:p-10 lg:p-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-5 space-y-5">
              <div className="font-ledger text-[11px] font-semibold uppercase tracking-widest text-[#0F5132]">
                Live Tax Logic Preview
              </div>
              <h2 className="font-editorial text-3xl sm:text-[2.25rem] font-medium leading-tight text-[#0B131E]">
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
                            ? 'bg-[#B45309] text-white border-[#B45309] shadow-sm'
                            : 'bg-[#0F5132] text-white border-[#0F5132] shadow-sm'
                          : 'bg-[#F6F5F0] text-slate-700 border-slate-900/[0.08] hover:border-slate-900/20'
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
                className="btn-press inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F5132] hover:underline cursor-pointer pt-1"
              >
                Open this scenario in Invoice Studio
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>

            {/* Live Ledger Readout Card */}
            <div className="lg:col-span-7">
              <div
                key={previewMode}
                className="rounded-2xl border border-slate-900/[0.09] bg-[#FBFaf7] p-6 sm:p-7 animate-fade-in"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-4">
                  <div>
                    <div className="font-ledger text-[10.5px] text-slate-500">
                      Supply Route
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-[#0B131E]">
                      {activePreview.routeTag}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 font-ledger text-[10.5px] font-semibold border ${
                      previewMode === 'export'
                        ? 'bg-[#FFFBEB] text-[#B45309] border-[#B45309]/25'
                        : 'bg-[#0F5132]/[0.08] text-[#0F5132] border-[#0F5132]/20'
                    }`}
                  >
                    {activePreview.badge}
                  </span>
                </div>

                <div className="mt-4 divide-y divide-slate-200/70 text-sm">
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-600">Taxable Subtotal</span>
                    <span className="font-ledger font-semibold text-[#0B131E]">
                      {formatCurrency(activePreview.subtotal, activePreview.currency)}
                    </span>
                  </div>
                  {activePreview.taxLines.map((line) => (
                    <div key={line.label} className="flex items-center justify-between py-2.5">
                      <span className={previewMode === 'export' ? 'text-[#B45309] font-medium' : 'text-[#0F5132] font-medium'}>
                        {line.label}
                      </span>
                      <span className="font-ledger font-semibold text-[#0B131E]">
                        {formatCurrency(line.amount, activePreview.currency)}
                      </span>
                    </div>
                  ))}
                  {activePreview.tds > 0 && (
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-[#B45309] font-medium">Less: TDS @ 10% (u/s 194J)</span>
                      <span className="font-ledger font-semibold text-[#B45309]">
                        -{formatCurrency(activePreview.tds, activePreview.currency)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-xl bg-[#0B131E] px-5 py-4 text-white">
                  <div>
                    <div className="font-ledger text-[9.5px] uppercase tracking-widest text-[#86EFAC]">
                      Net Payable Amount
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">{activePreview.words}</div>
                  </div>
                  <div className="font-ledger text-2xl font-bold tracking-tight">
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
            <div className="inline-flex items-center gap-1.5 font-ledger text-[10.5px] uppercase tracking-widest text-[#86EFAC]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Free Forever Core · Pro Coming Soon
            </div>
            <h2 className="font-editorial text-3xl sm:text-4xl font-medium leading-tight">
              Need CA CSV exports, saved client directories, and watermark-free PDFs?
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Our client-side Invoice Studio and Rate Lab will always remain free. Explore the upcoming TaxDesk Pro roadmap for studios and high-volume retainers.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/pricing')}
              className="btn-press inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#0B131E] hover:bg-[#F6F5F0] cursor-pointer"
            >
              View Pro Roadmap
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
