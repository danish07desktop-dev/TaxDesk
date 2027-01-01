import { ArrowLeft, Mail, MapPin } from 'lucide-react';
import type { AppRoute } from '../types/invoice';

interface ContactPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function ContactPage({ onNavigate }: ContactPageProps) {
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
          Get in touch
        </div>
        <h1 className="mt-2 font-display text-4xl font-medium tracking-tight text-[#13221C]">
          Contact Us
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          Have questions about ZyroBill, billing, or your account? Reach out — we’re here to help.
        </p>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="space-y-6">
            <div>
              <div className="font-body text-xs font-semibold uppercase tracking-widest text-[#0B3B2E] mb-2">
                Operator
              </div>
              <p className="text-slate-600">
                ZyroBill is an independent service created and operated by an Individual / Independent Founder. ZyroBill is not a registered company, partnership, or incorporated entity.
              </p>
            </div>
            <div>
              <div className="font-body text-xs font-semibold uppercase tracking-widest text-[#0B3B2E] mb-2">
                Location
              </div>
              <div className="flex items-start gap-3 text-sm text-slate-600">
                <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-[#0F4C3A]" />
                <p className="leading-relaxed">
                  [Business address — to be confirmed]
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <div className="font-body text-xs font-semibold uppercase tracking-widest text-[#0B3B2E] mb-2">
                Email
              </div>
              <div className="flex items-start gap-3 text-sm text-slate-600">
                <Mail className="h-4 w-4 mt-0.5 shrink-0 text-[#0F4C3A]" />
                <p className="leading-relaxed">
                  zyrobillsupport@gmail.com
                </p>
              </div>
            </div>
            <div>
              <div className="font-body text-xs font-semibold uppercase tracking-widest text-[#0B3B2E] mb-2">
                Response time
              </div>
              <p className="text-sm leading-relaxed text-slate-600">
                [Response time — to be confirmed]
              </p>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <div className="font-body text-xs font-semibold uppercase tracking-widest text-[#0B3B2E] mb-2">
                Common topics
              </div>
              <ul className="space-y-2 text-sm text-slate-600">
                <li>Account sign-in and workspace access</li>
                <li>Pro subscription, billing, and refunds</li>
                <li>Account or data deletion requests</li>
                <li>CA CSV export issues</li>
                <li>GST/TDS calculation questions</li>
                <li>Feature requests and feedback</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 rounded-xl border border-[#0F4C3A]/20 bg-[#E6F2EC] p-6">
          <h3 className="font-semibold text-[#13221C]">Still need help?</h3>
          <p className="mt-2 text-sm text-slate-600">
            Email <strong>zyrobillsupport@gmail.com</strong> with the email address associated with your ZyroBill account and a description of the issue. We&rsquo;ll get back to you within [response time — to be confirmed].
          </p>
        </div>
      </article>
    </div>
  );
}
