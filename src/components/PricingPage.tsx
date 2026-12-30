import { useState } from 'react';
import { ArrowRight, Check, Crown } from 'lucide-react';
import type { AuthMode } from './AuthModal';
import type { AppRoute } from '../types/invoice';

interface PricingPageProps {
  onNavigate: (route: AppRoute) => void;
  onOpenAuth: (mode: AuthMode) => void;
}

type BillingPeriod = 'monthly' | 'yearly';

const PLANS = [
  {
    name: 'Free',
    description: 'Everything you need to get started with professional invoicing.',
    monthlyPrice: '₹0',
    yearlyPrice: '₹0',
    features: [
      'Unlimited GST & TDS invoices',
      'All 3 invoice templates',
      'Automatic GST and TDS calculations',
      'UPI QR codes and local drafts',
    ],
    action: 'Start for free',
    free: true,
  },
  {
    name: 'Pro',
    description: 'A smoother workflow for independent professionals and studios.',
    monthlyPrice: '₹149',
    yearlyPrice: '₹999',
    features: [
      'Everything in Free',
      'Remove ZyroBill branding',
      'CA-ready CSV / GSTR-1 exports',
      'Saved client directory',
    ],
    action: 'Get Pro',
    popular: true,
  },
  {
    name: 'Business',
    description: 'More control for teams handling recurring client work.',
    monthlyPrice: '₹499',
    yearlyPrice: '₹4,999',
    features: [
      'Everything in Pro',
      'Recurring invoices and reminders',
      'Team-ready workflow tools',
      'Priority support',
    ],
    action: 'Choose Business',
  },
];

export function PricingPage({ onNavigate, onOpenAuth }: PricingPageProps) {
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('monthly');

  return (
    <div className="no-print animate-page-enter">
      <section className="obsidian-panel py-14 text-white sm:py-16">
        <div className="mx-auto max-w-[1160px] space-y-4 px-4 text-center sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1 font-ledger text-xs font-semibold uppercase tracking-widest text-[#D6ECE1]">
            <Crown className="h-4 w-4" />
            Straightforward plans
          </div>
          <h1 className="font-editorial text-4xl font-medium tracking-tight sm:text-5xl">
            The right plan for your next invoice.
          </h1>
          <p className="mx-auto max-w-2xl text-base leading-relaxed text-[#D6ECE1]">
            Start free, then upgrade when your business needs more room to grow.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-4 pb-16 pt-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col items-center gap-4">
          <div className="inline-flex items-center rounded-full border border-[#C8D6CE] bg-white p-1 shadow-sm" aria-label="Billing period">
            {(['monthly', 'yearly'] as const).map((period) => (
              <button
                key={period}
                type="button"
                onClick={() => setBillingPeriod(period)}
                aria-pressed={billingPeriod === period}
                className={`btn-press rounded-full px-5 py-2.5 text-sm font-semibold capitalize transition-colors ${
                  billingPeriod === period
                    ? 'bg-[#0F4C3A] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#13221C]'
                }`}
              >
                {period}
                {period === 'yearly' && (
                  <span className="ml-2 inline-flex items-center rounded-full bg-[#CFE5DA] px-2 py-0.5 text-xs font-bold text-[#0B3B2E]">
                    Save more
                  </span>
                )}
              </button>
            ))}
          </div>
          <p className="text-sm text-slate-500">Choose monthly flexibility or save with annual billing.</p>
        </div>

        <div key={billingPeriod} className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3 animate-fade-up">
          {PLANS.map((plan) => {
            const highlighted = Boolean(plan.popular);
            return (
              <article
                key={plan.name}
                className={`card-pop relative flex flex-col justify-between gap-8 rounded-3xl border p-6 sm:p-8 ${
                  highlighted
                    ? 'card-pop-featured obsidian-panel border-[#CFE5DA]/40 text-white shadow-2xl ring-1 ring-[#CFE5DA]/20'
                    : 'surface-card text-[#13221C]'
                }`}
              >
                {highlighted && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#CFE5DA] px-4 py-1 font-ledger text-xs font-bold uppercase tracking-wider text-[#0B3B2E] shadow-lg">
                    Most Popular
                  </div>
                )}

                <div>
                  <div className={`font-ledger text-xs font-semibold uppercase tracking-widest ${highlighted ? 'text-[#D6ECE1]' : 'text-slate-500'}`}>
                    {plan.name}
                  </div>
                  <p className={`mt-2 min-h-12 text-sm leading-relaxed ${highlighted ? 'text-[#D6ECE1]' : 'text-slate-600'}`}>
                    {plan.description}
                  </p>

                  <div className="mt-6 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className={`font-ledger text-4xl font-bold sm:text-5xl ${highlighted ? 'text-white' : 'text-[#13221C]'}`}>
                      {billingPeriod === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice}
                    </span>
                    <span className={`text-sm ${highlighted ? 'text-[#D6ECE1]' : 'text-slate-500'}`}>
                      {plan.free
                        ? '/ forever'
                        : billingPeriod === 'yearly'
                          ? '/ year, billed yearly'
                          : '/ month, billed monthly'}
                    </span>
                  </div>
                  {billingPeriod === 'yearly' && !plan.free && (
                    <p className={`mt-1 text-xs ${highlighted ? 'text-[#D6ECE1]' : 'text-slate-500'}`}>
                      One annual payment
                    </p>
                  )}

                  <ul className="mt-7 space-y-4 text-sm">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-3">
                        <Check className={`mt-0.5 h-5 w-5 shrink-0 ${highlighted ? 'text-[#D6ECE1]' : 'text-[#0B3B2E]'}`} />
                        <span className={highlighted ? 'text-[#D6ECE1]' : 'text-slate-700'}>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => plan.free ? onNavigate('/invoices') : onOpenAuth('signup')}
                  className={`btn-press inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-base font-semibold ${
                    highlighted
                      ? 'border border-[#0F4C3A]/20 bg-white text-[#0F4C3A] hover:bg-[#E6F2EC]'
                      : 'bg-[#0F4C3A] text-white hover:bg-[#093327]'
                  }`}
                >
                  {plan.action}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
