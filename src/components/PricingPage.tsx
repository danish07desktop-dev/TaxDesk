import { useState } from 'react';
import { ArrowRight, Check, Crown, Lock } from 'lucide-react';
import type { AppRoute } from '../types/invoice';

interface PricingPageProps {
  onNavigate: (route: AppRoute) => void;
  onOpenUpgrade: () => void;
  isProActive: boolean;
}

const PLANS = [
  {
    name: 'Free',
    description: 'Everything you need to get started with professional invoicing.',
    price: '₹0',
    period: '/ month',
    features: [
      'Unlimited GST & TDS invoices',
      'All 3 invoice templates',
      'Automatic GST and TDS calculations',
      'UPI QR codes and local drafts',
      'Leads CRM',
    ],
    limitations: ['Made with ZyroBill watermark on PDFs', 'Max 5 saved invoices + drafts'],
    action: 'Start for free',
    free: true,
  },
  {
    name: 'Pro',
    description: 'A smoother workflow for independent professionals and studios.',
    price: '₹199',
    period: '/ month',
    yearlyPrice: '₹1,999',
    yearlyPeriod: '/ year',
    features: [
      'Everything in Free',
      'Remove ZyroBill watermark from PDFs',
      'Unlimited invoices & leads',
      'CA-ready CSV / GSTR-1 exports',
      'Priority support via zyrobillsupport@gmail.com',
    ],
    limitations: [],
    action: 'Upgrade to Pro',
    popular: true,
  },
];

export function PricingPage({
  onNavigate,
  onOpenUpgrade,
  isProActive,
}: PricingPageProps) {
  const [hoveredPlan, setHoveredPlan] = useState<'free' | 'pro' | null>(null);

  const handleUpgrade = () => {
    if (isProActive) {
      onNavigate('/invoices');
      return;
    }
    onOpenUpgrade();
  };

  const isFreeActive = hoveredPlan === 'free';
  const isProActiveCard = hoveredPlan === 'pro' || hoveredPlan === null;

  return (
    <div className="no-print animate-page-enter">
      <section className="obsidian-panel py-14 text-white sm:py-16">
        <div className="mx-auto max-w-[1160px] space-y-4 px-4 text-center sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1 font-ledger text-xs font-semibold uppercase tracking-widest text-[#D6ECE1]">
            <Crown className="h-4 w-4" />
            Simple plans for freelancers
          </div>
          <h1 className="font-editorial text-4xl font-medium tracking-tight sm:text-5xl">
            Choose your plan
          </h1>
          <p className="mx-auto max-w-2xl text-base leading-relaxed text-[#D6ECE1]">
            Start free, then upgrade when your business needs more room to grow.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[800px] px-4 pb-16 pt-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {PLANS.map((plan) => {
            const isActive = plan.name === 'Free' ? isFreeActive : isProActiveCard;
            const isPopular = plan.popular && isProActiveCard;

            return (
              <article
                key={plan.name}
                onMouseEnter={() => setHoveredPlan(plan.name === 'Free' ? 'free' : 'pro')}
                onMouseLeave={() => setHoveredPlan(null)}
                onFocus={() => setHoveredPlan(plan.name === 'Free' ? 'free' : 'pro')}
                onBlur={() => setHoveredPlan(null)}
                tabIndex={0}
                className={`relative flex flex-col justify-between gap-6 rounded-3xl border p-6 sm:p-8 ${
                  isActive
                    ? plan.name === 'Free'
                      ? 'bg-[#E6F2EC] border-[#0F4C3A]/30 shadow-lg'
                      : 'card-pop-featured obsidian-panel border-[#CFE5DA]/40 text-white shadow-2xl ring-1 ring-[#CFE5DA]/20'
                    : 'surface-card text-[#13221C] border-[#C8D6CE]'
                }`}
              >
                {isPopular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#CFE5DA] px-4 py-1 font-ledger text-xs font-bold uppercase tracking-wider text-[#0B3B2E] shadow-lg">
                    Most Popular
                  </div>
                )}

                <div>
                  <div className={`font-ledger text-xs font-semibold uppercase tracking-widest ${
                    isActive && plan.name === 'Free'
                      ? 'text-[#0F4C3A]'
                      : isActive
                        ? 'text-[#D6ECE1]'
                        : 'text-slate-500'
                  }`}>
                    {plan.name}
                  </div>
                  <p className={`mt-2 min-h-12 text-sm leading-relaxed ${
                    isActive && plan.name === 'Free'
                      ? 'text-[#13221C]'
                      : isActive
                        ? 'text-[#D6ECE1]'
                        : 'text-slate-600'
                  }`}>
                    {plan.description}
                  </p>

                  <div className="mt-6 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className={`font-ledger text-4xl font-bold sm:text-5xl ${
                      isActive && plan.name === 'Free'
                        ? 'text-[#0F4C3A]'
                        : isActive
                          ? 'text-white'
                          : 'text-[#13221C]'
                    }`}>
                      {plan.price}
                    </span>
                    <span className={`text-sm ${
                      isActive && plan.name === 'Free'
                        ? 'text-[#0F4C3A]'
                        : isActive
                          ? 'text-[#D6ECE1]'
                          : 'text-slate-500'
                    }`}>
                      {plan.period}
                    </span>
                  </div>
                  {plan.yearlyPrice && (
                    <div className="mt-3 flex items-baseline gap-x-2 gap-y-1">
                      <span className={`font-ledger text-2xl font-bold sm:text-3xl ${
                        isActive && plan.name === 'Free'
                          ? 'text-[#0F4C3A]'
                          : isActive
                            ? 'text-white'
                            : 'text-[#13221C]'
                      }`}>
                        {plan.yearlyPrice}
                      </span>
                      <span className={`text-sm ${
                        isActive && plan.name === 'Free'
                          ? 'text-[#0F4C3A]'
                          : isActive
                            ? 'text-[#D6ECE1]'
                            : 'text-slate-500'
                      }`}>
                        {plan.yearlyPeriod}
                      </span>
                    </div>
                  )}

                  <div className="mt-7 space-y-3">
                    <div className="font-ledger text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Included
                    </div>
                    <ul className="mt-2 space-y-3">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-3">
                          <Check
                            className={`mt-0.5 h-5 w-5 shrink-0 ${
                              isActive && plan.name === 'Free'
                                ? 'text-[#0F4C3A]'
                                : isActive
                                  ? 'text-[#D6ECE1]'
                                  : 'text-[#0B3B2E]'
                            }`}
                          />
                          <span className={`${isActive && plan.name === 'Free'
                            ? 'text-[#13221C]'
                            : isActive
                              ? 'text-[#D6ECE1]'
                              : 'text-slate-700'}`}>
                            {feature}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {plan.limitations.length > 0 && (
                    <div className="mt-6 space-y-3">
                      <div className="font-ledger text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Limitations
                      </div>
                      <ul className="mt-2 space-y-3">
                        {plan.limitations.map((limitation) => (
                          <li key={limitation} className="flex items-start gap-3">
                            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
                            <span className="text-slate-600">{limitation}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={plan.free ? () => onNavigate('/invoices') : handleUpgrade}
                  className={`btn-press inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-base font-semibold ${
                    isActive && plan.name === 'Free'
                      ? 'border border-[#0F4C3A]/20 bg-white text-[#0F4C3A] hover:bg-[#E6F2EC]'
                      : isActive
                        ? 'border border-[#0F4C3A]/20 bg-white text-[#0F4C3A] hover:bg-[#E6F2EC]'
                        : 'bg-[#0F4C3A] text-white hover:bg-[#093327]'
                  }`}
                >
                  {plan.action}
                  <ArrowRight
                    className={`h-4 w-4 ${isActive && plan.name === 'Free' ? 'text-[#0F4C3A]' : 'text-white'}`}
                  />
                </button>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
