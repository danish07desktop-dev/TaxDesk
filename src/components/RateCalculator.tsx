import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Calendar,
  Clock,
  IndianRupee,
  Repeat,
  Scale,
  Sparkles,
} from 'lucide-react';
import type { RateCalculatorInputs } from '../types/invoice';
import { formatCurrency } from '../utils/formatters';
import { calculateFreelanceRates } from '../utils/taxCalculations';

interface RateCalculatorProps {
  onApplyRateToInvoice: (hourlyRate: number, retainerRate: number) => void;
}

export function RateCalculator({ onApplyRateToInvoice }: RateCalculatorProps) {
  const [inputs, setInputs] = useState<RateCalculatorInputs>({
    desiredTakeHome: 150000,
    billableHoursPerMonth: 100,
    monthlyExpenses: 18000,
    taxBufferPercent: 20,
    tdsPercent: 10,
    hoursPerDay: 6,
  });

  const outputs = useMemo(() => calculateFreelanceRates(inputs), [inputs]);

  const update = (field: keyof RateCalculatorInputs, raw: string) => {
    const val = Number(raw);
    setInputs((prev) => ({
      ...prev,
      [field]: Number.isFinite(val) ? val : 0,
    }));
  };

  // Stacked SVG bar proportions
  const totalBar = Math.max(1, outputs.grossMonthlyRequired);
  const takeHomeW = Math.min(100, Math.max(0, (inputs.desiredTakeHome / totalBar) * 100));
  const expenseW = Math.min(100 - takeHomeW, Math.max(0, (inputs.monthlyExpenses / totalBar) * 100));
  const taxW = Math.max(0, 100 - takeHomeW - expenseW);

  // Annual comparison bars for 44ADA
  const maxTaxBar = Math.max(1, outputs.regularEstimatedTax, outputs.presumptiveEstimatedTax, 50000);
  const regTaxPct = Math.round((outputs.regularEstimatedTax / maxTaxBar) * 100);
  const presTaxPct = Math.round((outputs.presumptiveEstimatedTax / maxTaxBar) * 100);

  return (
    <section className="no-print mx-auto max-w-[1400px] px-4 py-10 sm:px-6 lg:px-8 lg:py-12 animate-page-enter">
      {/* Header */}
      <div className="mb-8 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0F5132]/20 bg-[#0F5132]/[0.07] px-3 py-1 font-ledger text-[10.5px] font-semibold uppercase tracking-wider text-[#0F5132] mb-2.5">
            <Calculator className="h-3.5 w-3.5" />
            Rate Lab
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#0B131E]">
            Freelance Rate &amp; Section 44ADA Lab
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Work backwards from your desired monthly in-hand income after expenses, income tax buffer, and TDS cashflow—then push the rate directly into an invoice.
          </p>
        </div>

        <button
          type="button"
          id="ratelab-send-to-invoice"
          onClick={() => onApplyRateToInvoice(outputs.recommendedHourlyRate, outputs.recommendedRetainer)}
          className="btn-press inline-flex items-center gap-2 rounded-full bg-[#0F5132] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0B3F27] cursor-pointer shrink-0 self-start md:self-auto"
        >
          Send Rate to Invoice
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Inputs Panel */}
        <div className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-5">
          <h2 className="font-editorial text-xl font-medium text-[#0B131E]">Your Monthly Targets</h2>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="calc-take-home" className="td-label mb-0">
                  Desired Monthly Take-Home (₹)
                </label>
                <span className="font-ledger text-xs font-bold text-[#0F5132]">
                  {formatCurrency(inputs.desiredTakeHome, 'INR', 0)}
                </span>
              </div>
              <input
                id="calc-take-home"
                type="number"
                min="0"
                step="5000"
                value={inputs.desiredTakeHome}
                onChange={(e) => update('desiredTakeHome', e.target.value)}
                className="td-input td-input-mono"
              />
              <input
                type="range"
                min="30000"
                max="500000"
                step="10000"
                value={Math.min(500000, Math.max(30000, inputs.desiredTakeHome))}
                onChange={(e) => update('desiredTakeHome', e.target.value)}
                className="td-slider mt-3 w-full"
                aria-label="Desired monthly take-home slider"
              />
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="calc-billable-hours" className="td-label">Billable Hours / Mo</label>
                <input
                  id="calc-billable-hours"
                  type="number"
                  min="1"
                  max="260"
                  value={inputs.billableHoursPerMonth}
                  onChange={(e) => update('billableHoursPerMonth', e.target.value)}
                  className="td-input td-input-mono"
                />
                <p className="mt-1 text-[10.5px] text-slate-500">Typical: 80–120 hrs</p>
              </div>
              <div>
                <label htmlFor="calc-hours-day" className="td-label">Hours / Day</label>
                <input
                  id="calc-hours-day"
                  type="number"
                  min="1"
                  max="14"
                  value={inputs.hoursPerDay}
                  onChange={(e) => update('hoursPerDay', e.target.value)}
                  className="td-input td-input-mono"
                />
                <p className="mt-1 text-[10.5px] text-slate-500">For day rate</p>
              </div>
            </div>

            <div>
              <label htmlFor="calc-expenses" className="td-label">Monthly Business Expenses (₹)</label>
              <input
                id="calc-expenses"
                type="number"
                min="0"
                step="1000"
                value={inputs.monthlyExpenses}
                onChange={(e) => update('monthlyExpenses', e.target.value)}
                className="td-input td-input-mono"
              />
              <p className="mt-1 text-[10.5px] text-slate-500">
                SaaS tools, coworking, internet, hardware depreciation, CA fees.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="calc-tax-buffer" className="td-label">Tax Buffer (%)</label>
                <input
                  id="calc-tax-buffer"
                  type="number"
                  min="0"
                  max="50"
                  step="1"
                  value={inputs.taxBufferPercent}
                  onChange={(e) => update('taxBufferPercent', e.target.value)}
                  className="td-input td-input-mono"
                />
                <p className="mt-1 text-[10.5px] text-slate-500">44ADA often 5–15%</p>
              </div>
              <div>
                <label htmlFor="calc-tds" className="td-label">Expected TDS (%)</label>
                <input
                  id="calc-tds"
                  type="number"
                  min="0"
                  max="20"
                  step="1"
                  value={inputs.tdsPercent}
                  onChange={(e) => update('tdsPercent', e.target.value)}
                  className="td-input td-input-mono"
                />
                <p className="mt-1 text-[10.5px] text-slate-500">Sec 194J is 10%</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Outputs & Comparisons */}
        <div className="lg:col-span-7 space-y-5">
          {/* Rate Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="obsidian-panel rounded-2xl p-5 text-white shadow-lg">
              <div className="flex items-center justify-between text-[#86EFAC]">
                <span className="font-ledger text-[10px] font-semibold uppercase tracking-widest">Hourly Rate</span>
                <Clock className="h-4 w-4" />
              </div>
              <div className="mt-3 font-ledger text-2xl font-bold tracking-tight">
                {formatCurrency(outputs.recommendedHourlyRate, 'INR', 0)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">per hour (excl. GST)</div>
            </div>

            <div className="surface-card rounded-2xl p-5">
              <div className="flex items-center justify-between text-[#0F5132]">
                <span className="font-ledger text-[10px] font-semibold uppercase tracking-widest">Day Rate</span>
                <Calendar className="h-4 w-4" />
              </div>
              <div className="mt-3 font-ledger text-2xl font-bold tracking-tight text-[#0B131E]">
                {formatCurrency(outputs.recommendedDayRate, 'INR', 0)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">for {inputs.hoursPerDay} hrs / day</div>
            </div>

            <div className="surface-card rounded-2xl p-5 border-[#0F5132]/20 bg-[#FBFaf7]">
              <div className="flex items-center justify-between text-[#0F5132]">
                <span className="font-ledger text-[10px] font-semibold uppercase tracking-widest">Monthly Retainer</span>
                <Repeat className="h-4 w-4" />
              </div>
              <div className="mt-3 font-ledger text-2xl font-bold tracking-tight text-[#0F5132]">
                {formatCurrency(outputs.recommendedRetainer, 'INR', 0)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">target billing / mo</div>
            </div>
          </div>

          {/* Visual SVG Stacked Bar Breakdown */}
          <div className="surface-card rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0B131E] flex items-center gap-2">
                <IndianRupee className="h-4 w-4 text-[#0F5132]" />
                Monthly Revenue Allocation
              </h3>
              <span className="font-ledger text-xs font-semibold text-slate-600">
                Gross Needed:{' '}
                <strong className="text-[#0B131E]">
                  {formatCurrency(outputs.grossMonthlyRequired, 'INR', 0)}
                </strong>
              </span>
            </div>

            {/* Crisp SVG Stacked Bar */}
            <svg
              viewBox="0 0 600 44"
              className="w-full h-11 block"
              role="img"
              aria-label="Stacked bar chart of monthly take-home, business expenses, and tax buffer"
            >
              <defs>
                <clipPath id="stacked-bar-clip">
                  <rect x="0" y="6" width="600" height="32" rx="10" />
                </clipPath>
              </defs>
              <rect x="0" y="6" width="600" height="32" rx="10" fill="#ECEAE1" />
              <g clipPath="url(#stacked-bar-clip)">
                <rect x="0" y="6" width={(takeHomeW / 100) * 600} height="32" fill="#0F5132" className="transition-all duration-300" />
                <rect
                  x={(takeHomeW / 100) * 600}
                  y="6"
                  width={(expenseW / 100) * 600}
                  height="32"
                  fill="#0B131E"
                  className="transition-all duration-300"
                />
                <rect
                  x={((takeHomeW + expenseW) / 100) * 600}
                  y="6"
                  width={(taxW / 100) * 600}
                  height="32"
                  fill="#B45309"
                  className="transition-all duration-300"
                />
              </g>
            </svg>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-[#FBFaf7] border border-slate-900/[0.06] px-3 py-2">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#0F5132]" />
                  Take-Home
                </span>
                <span className="font-ledger font-semibold text-[#0B131E]">
                  {Math.round(takeHomeW)}%
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#FBFaf7] border border-slate-900/[0.06] px-3 py-2">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#0B131E]" />
                  Expenses
                </span>
                <span className="font-ledger font-semibold text-[#0B131E]">
                  {Math.round(expenseW)}%
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#FBFaf7] border border-slate-900/[0.06] px-3 py-2">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#B45309]" />
                  Tax Buffer
                </span>
                <span className="font-ledger font-semibold text-[#B45309]">
                  {Math.round(taxW)}%
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs">
              <div className="rounded-xl bg-[#FBFaf7] border border-slate-900/[0.06] p-3.5">
                <div className="text-slate-500 font-medium">Cashflow after {inputs.tdsPercent}% TDS</div>
                <div className="mt-1 font-ledger text-lg font-bold text-[#0B131E]">
                  {formatCurrency(outputs.effectiveMonthlyAfterTds, 'INR', 0)}
                </div>
                <div className="mt-0.5 text-[10.5px] text-slate-500">
                  {formatCurrency(outputs.estimatedTdsWithheld, 'INR', 0)} credited in Form 26AS
                </div>
              </div>
              <div className="rounded-xl bg-[#FBFaf7] border border-slate-900/[0.06] p-3.5">
                <div className="text-slate-500 font-medium">Annualized Billing (12 Mo)</div>
                <div className="mt-1 font-ledger text-lg font-bold text-[#0B131E]">
                  {formatCurrency(outputs.annualizedRevenue, 'INR', 0)}
                </div>
                <div className="mt-0.5 text-[10.5px] text-[#B45309] font-medium">
                  {outputs.annualizedRevenue >= 2000000
                    ? 'Above ₹20L — GST registration usually required'
                    : 'Under ₹20L domestic GST threshold'}
                </div>
              </div>
            </div>
          </div>

          {/* Section 44ADA Comparison Card */}
          <div className="surface-card rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-[#0F5132] font-ledger text-[10px] font-semibold uppercase tracking-widest">
                  <Scale className="h-3.5 w-3.5" />
                  New Tax Regime Estimate
                </div>
                <h3 className="mt-1 font-editorial text-xl font-medium text-[#0B131E]">
                  Regular Expenses vs Section 44ADA Presumptive
                </h3>
              </div>
              {outputs.presumptiveAnnualSavings > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#16A34A]/30 bg-[#16A34A]/10 px-3 py-1 font-ledger text-[11px] font-bold text-[#0F5132]">
                  <Sparkles className="h-3.5 w-3.5 text-[#16A34A]" />
                  Save ~{formatCurrency(outputs.presumptiveAnnualSavings, 'INR', 0)} / yr
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-900/[0.08] bg-[#FBFaf7] p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#0B131E]">Regular Books</span>
                  <span className="font-ledger text-[10px] text-slate-500">Actual Expenses</span>
                </div>
                <div className="font-ledger text-[11px] text-slate-600">
                  Taxable: <strong>{formatCurrency(outputs.regularTaxableIncome, 'INR', 0)}</strong>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full bg-[#B45309] rounded-full transition-all duration-300" style={{ width: `${regTaxPct}%` }} />
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-[10.5px] text-slate-500">Est. Annual Tax</span>
                  <span className="font-ledger text-base font-bold text-[#B45309]">
                    {formatCurrency(outputs.regularEstimatedTax, 'INR', 0)}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-[#0F5132]/25 bg-[#0F5132]/[0.04] p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#0F5132]">Section 44ADA</span>
                  <span className="font-ledger text-[10px] text-[#0F5132] font-semibold">50% Deemed Profit</span>
                </div>
                <div className="font-ledger text-[11px] text-slate-700">
                  Taxable: <strong>{formatCurrency(outputs.presumptiveTaxableIncome, 'INR', 0)}</strong>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#0F5132]/15 overflow-hidden">
                  <div className="h-full bg-[#0F5132] rounded-full transition-all duration-300" style={{ width: `${presTaxPct}%` }} />
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-[10.5px] text-slate-600">Est. Annual Tax</span>
                  <span className="font-ledger text-base font-bold text-[#0F5132]">
                    {formatCurrency(outputs.presumptiveEstimatedTax, 'INR', 0)}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Ballpark estimate using New Tax Regime slabs (incl. 4% cess &amp; ₹12L Sec 87A rebate). Section 44ADA applies to eligible Indian professionals up to ₹75L gross receipts (≤5% cash). Consult your CA before filing.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
