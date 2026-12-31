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
        <div className="font-ledger text-xs font-semibold uppercase tracking-widest text-[#0B3B2E]">
          Your information
        </div>
        <h1 className="mt-2 font-editorial text-4xl font-medium tracking-tight text-[#13221C]">
          Privacy Policy
        </h1>

        <p className="mt-4 text-base leading-relaxed text-slate-600">
          ZyroBill stores account workspaces in the Supabase project configured for the app. Guest edits stay in memory in your current tab and are not saved across reloads.
        </p>

        <div className="mt-8 space-y-7">
          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">Information we collect</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              When you sign in, Supabase handles your authentication and ZyroBill loads your profile, invoice, saved drafts, and rate-calculation inputs. Workspace rows are associated with your account and row-level security ensures authenticated users can access only their own rows.
            </p>
          </section>

          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">Guest work and session storage</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              While signed out, invoice edits, drafts, and rate inputs exist only in the current page session. After sign-in, you may choose to import available legacy browser data and guest edits as saved drafts; this does not replace your current account invoice.
            </p>
          </section>

          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">Authentication gate</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Saving drafts or leads, downloading invoices as PDF, and exporting CA CSV require signing in. Pending actions are stored in sessionStorage under `zyrobill_pending_auth_action_v1` and cleared after you authenticate.
            </p>
          </section>

          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">Your choices</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              You can delete saved drafts in the app. Your account data is stored in the Supabase project configured by the site operator; review that project’s privacy and retention settings for provider-level details.
            </p>
          </section>

          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#13221C]">Contact</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Questions about this privacy policy or your data? Email <strong>zyrobillsupport@gmail.com</strong> or use the <a href="/contact" className="text-[#0F4C3A] underline underline-offset-2 hover:text-[#093327]">Contact Us</a> page.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
