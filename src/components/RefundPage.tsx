import { ArrowLeft } from 'lucide-react';
import type { AppRoute } from '../types/invoice';

interface RefundPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function RefundPage({ onNavigate }: RefundPageProps) {
  return (
    <div className="no-print animate-page-enter min-h-[60vh] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <article className="surface-card mx-auto max-w-3xl rounded-3xl p-6 sm:p-10">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-[#0B3B2E] hover:text-[#093327]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to ZyroBill
        </button>
        <div className="font-ledger text-xs font-semibold uppercase tracking-widest text-[#0B3B2E]">
          Billing & cancellation
        </div>
        <h1 className="mt-2 font-editorial text-4xl font-medium tracking-tight text-[#13221C]">
          Cancellation & No-Refund Policy
        </h1>

        <p className="mt-4 text-base leading-relaxed text-slate-600">
          This policy explains how subscriptions, cancellations, and refunds work for ZyroBill Pro plans.
        </p>

        <div className="mt-8 space-y-7">
          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">Cancelling your subscription</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              You may cancel your ZyroBill Pro subscription at any time from your account settings or by contacting support. Cancellation takes effect at the end of your current billing cycle. You will continue to have access to Pro features until that date, after which your account moves back to Free.
            </p>
          </section>

          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">Billing cycle rules</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Subscriptions are billed in advance on a recurring cycle (monthly or annual, depending on your plan). Fees are charged automatically to your payment method at the start of each cycle. If your payment fails, your Pro features may be suspended until payment is resolved.
            </p>
          </section>

          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">No refunds</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              All subscription payments, plan upgrades, and digital workspace fees are final and non-refundable. We do not issue partial refunds for unused time, mid-cycle cancellation, or account inactivity.
            </p>
          </section>

          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">Exception: duplicate or technical billing errors</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              The only exception is a verified duplicate or technical billing error. If you believe this applies, contact <strong>zyrobillsupport@gmail.com</strong> with your transaction ID within 7 days of the charge. We will review your case and determine eligibility for a refund at our discretion.
            </p>
          </section>

          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">Data after cancellation</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              After your subscription ends, your saved invoices, drafts, and rate calculations remain in your account workspace. You lose access to Pro-only features (custom domain, watermark removal, CA CSV/GSTR-1 export, saved clients, recurring retainers), but your data is not deleted.
            </p>
          </section>

          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">Changes to this policy</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              We may update this Cancellation & No-Refund Policy from time to time. Continued use of ZyroBill after changes are posted constitutes acceptance of the revised policy.
            </p>
          </section>

          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">Contact</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Questions about billing, cancellation, or refunds? Email <strong>zyrobillsupport@gmail.com</strong> or use the <a href="/contact" className="text-[#0F4C3A] underline underline-offset-2 hover:text-[#093327]">Contact Us</a> page.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
