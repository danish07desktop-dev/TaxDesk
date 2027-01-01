import { ArrowLeft } from 'lucide-react';
import type { AppRoute } from '../types/invoice';

interface PrivacyPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function PrivacyPage({ onNavigate }: PrivacyPageProps) {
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
          Your information
        </div>
        <h1 className="mt-2 font-display text-4xl font-medium tracking-tight text-[#13221C]">
          Privacy Policy
        </h1>

        <p className="mt-4 text-base leading-relaxed text-slate-600">
          ZyroBill stores signed-in workspace data in the Supabase project configured for the app. Signed-out edits stay in memory for the current page session and are not restored automatically after a reload.
        </p>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          ZyroBill is an independent service created and operated by an Individual / Independent Founder. ZyroBill is not a registered company, partnership, or incorporated entity.
        </p>

        <div className="mt-8 space-y-7">
          <section>
            <h2 className="font-display text-2xl font-medium text-[#13221C]">Information we collect</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              When you sign in, Supabase handles authentication and ZyroBill loads your account profile, business details (such as name, GSTIN, PAN, address, bank details, and UPI ID), invoices, saved drafts, rate-calculation inputs, leads, and payment-status information you enter or update. If you email payment proof or support requests, those messages and any attachments are handled through your email provider and our support process.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-medium text-[#13221C]">Guest work and browser storage</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              While signed out, invoice edits, drafts, and rate inputs exist only in the current page session. They are not restored automatically after a reload. Older browser-saved workspace copies, if present, are kept in this browser&rsquo;s localStorage and are not restored automatically; when you sign in, you may choose to import them as saved drafts. Signing out or clearing browser data can remove those browser copies.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-medium text-[#13221C]">Authentication gate</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Saving drafts or leads, downloading invoices as PDF, and exporting CA CSV require signing in. Pending actions are stored in sessionStorage under <code className="rounded bg-[#E6F2EC] px-1">zyrobill_pending_auth_action_v1</code> and cleared after you authenticate.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-medium text-[#13221C]">Your choices and deletion</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              You can delete saved drafts in the app. Account deletion is not available as a self-service action yet. To request deletion of your account and workspace data, email <strong>zyrobillsupport@gmail.com</strong> from the email address associated with your ZyroBill account; the support team will follow up with the available process and timeline. We do not delete customer records automatically.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Account data is retained while the account is active and as needed to provide the service, maintain security, and meet legal or provider obligations. Supabase may also retain backups or logs according to its own retention settings.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-medium text-[#13221C]">Access and security</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Workspace rows are associated with your account, and the configured database rules are intended to let authenticated users access only their own rows. No system can guarantee absolute security; please use a strong, unique password and protect your email account.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-medium text-[#13221C]">Contact</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Questions about this privacy policy, your data, or deletion? Email <strong>zyrobillsupport@gmail.com</strong> or use the <button type="button" onClick={() => onNavigate('/contact')} className="text-[#0F4C3A] underline underline-offset-2 hover:text-[#093327]">Contact Us</button> page.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}