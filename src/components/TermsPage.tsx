import { ArrowLeft } from 'lucide-react';
import type { AppRoute } from '../types/invoice';

interface TermsPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function TermsPage({ onNavigate }: TermsPageProps) {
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
        <div className="font-body text-xs font-semibold uppercase tracking-widest text-[#0B3B2E]">
          Using ZyroBill
        </div>
        <h1 className="mt-2 font-display text-4xl font-medium tracking-tight text-[#13221C]">
          Terms of Service
        </h1>

        <p className="mt-4 text-base leading-relaxed text-slate-600">
          ZyroBill provides tools to help prepare invoices and estimate related amounts. By using the app, you agree to these basic terms.
        </p>

        <div className="mt-8 space-y-7">
          <section>
            <h2 className="font-display text-2xl font-medium text-[#13221C]">Who operates ZyroBill</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              ZyroBill is an independent service created and operated by an Individual / Independent Founder. ZyroBill is not a registered company, partnership, or incorporated entity.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-medium text-[#13221C]">Your responsibility</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              You are responsible for reviewing invoice details, calculations, and documents before using or sharing them. ZyroBill does not replace advice from a qualified tax, legal, or accounting professional.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-medium text-[#13221C]">No professional tax advice</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Content and calculations are provided for general informational and productivity purposes. Tax rules may change, and the app does not guarantee that an invoice or calculation meets your specific legal or tax requirements. ZyroBill is not a chartered accountant, tax advisor, or legal firm.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-medium text-[#13221C]">GST/TDS accuracy</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              ZyroBill automatically calculates CGST/SGST vs IGST and Section 194J/194C TDS based on the information you enter. You must verify that rates, sections, and amounts are correct for your situation before issuing any invoice or filing any return.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-medium text-[#13221C]">Availability and your data</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Features may change over time. You are responsible for reviewing and keeping copies of important invoices and calculations. Account data depends on the configured Supabase project, and guest data may be lost when you leave or reload the page.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-medium text-[#13221C]">Billing and subscription</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Pro provides watermark removal, unlimited invoices and leads, and email support via zyrobillsupport@gmail.com. Payments are arranged separately by UPI and activated after manual verification. Subscription fees are non-refundable except as described below. Your subscription is for access to the workspace and features, not for professional tax services.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-medium text-[#13221C]">Cancellation and refunds</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Subscription activation and cancellation requests are currently handled manually through support. There is no self-serve cancellation control in the app. You may cancel your ZyroBill Pro subscription at any time by contacting <strong>zyrobillsupport@gmail.com</strong>. Cancellation takes effect at the end of your current billing cycle; you will continue to have access to Pro features until that date, after which your account moves back to Free.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Subscriptions are billed in advance on a recurring cycle (monthly or annual, depending on your plan). Payment is arranged separately by UPI and confirmed manually; the app does not charge a card automatically. If a payment cannot be verified, Pro access is not activated or may be suspended until verification is resolved.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              All subscription payments, plan upgrades, and digital workspace fees are final and non-refundable except where applicable law requires a refund. We do not issue partial refunds for unused time, mid-cycle cancellation, or account inactivity. If you believe this applies, contact <strong>zyrobillsupport@gmail.com</strong> with your transaction ID within 7 days of the charge. We will review your case and determine eligibility for a refund at our discretion. Where applicable law requires a refund, we will honor it. Nothing in this section limits any right or remedy you may have under applicable consumer protection law.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              After your subscription ends, your saved invoices, drafts, and rate calculations remain in your account workspace. You lose access to Pro-only features (watermark removal and unlimited invoices and leads), but your data is not deleted.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-medium text-[#13221C]">Contact</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Questions about these terms? Email <strong>zyrobillsupport@gmail.com</strong> or use the <a href="/contact" className="text-[#0F4C3A] underline underline-offset-2 hover:text-[#093327]">Contact Us</a> page.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
