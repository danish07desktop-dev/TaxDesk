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
        <div className="font-ledger text-xs font-semibold uppercase tracking-widest text-[#0B3B2E]">
          Using ZyroBill
        </div>
        <h1 className="mt-2 font-editorial text-4xl font-medium tracking-tight text-[#13221C]">
          Terms of Service
        </h1>

        <p className="mt-4 text-base leading-relaxed text-slate-600">
          ZyroBill provides tools to help prepare invoices and estimate related amounts. By using the app, you agree to these basic terms.
        </p>

        <div className="mt-8 space-y-7">
          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">Your responsibility</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              You are responsible for reviewing invoice details, calculations, and documents before using or sharing them. ZyroBill does not replace advice from a qualified tax, legal, or accounting professional.
            </p>
          </section>

          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">No professional tax advice</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Content and calculations are provided for general informational and productivity purposes. Tax rules may change, and the app does not guarantee that an invoice or calculation meets your specific legal or tax requirements. ZyroBill is not a chartered accountant, tax advisor, or legal firm.
            </p>
          </section>

          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">GST/TDS accuracy</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              ZyroBill automatically calculates CGST/SGST vs IGST and Section 194J/194C TDS based on the information you enter. You must verify that rates, sections, and amounts are correct for your situation before issuing any invoice or filing any return.
            </p>
          </section>

          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">Availability and your data</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Features may change over time. You are responsible for reviewing and keeping copies of important invoices and calculations. Account data depends on the configured Supabase project, and guest data may be lost when you leave or reload the page.
            </p>
          </section>

          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">Billing workspace disclaimer</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Paid plans provide access to premium features such as custom domain, watermark removal, CA CSV/GSTR-1 export, saved clients, and recurring retainers. Subscription fees are non-refundable except as described in our Refund & Cancellation Policy. Your subscription is for access to the workspace and features, not for professional tax services.
            </p>
          </section>

          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">Contact</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Questions about these terms? Email <strong>zyrobillsupport@gmail.com</strong> or use the <a href="/contact" className="text-[#0F4C3A] underline underline-offset-2 hover:text-[#093327]">Contact Us</a> page.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
