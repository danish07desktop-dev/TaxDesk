import { ArrowLeft } from 'lucide-react';
import type { AppRoute } from '../types/invoice';

type LegalDocument = 'privacy' | 'terms';

interface LegalPageProps {
  document: LegalDocument;
  onNavigate: (route: AppRoute) => void;
}

const LEGAL_CONTENT = {
  privacy: {
    eyebrow: 'Your information',
    title: 'Privacy Policy',
    introduction:
      'ZyroBill stores account workspaces in the Supabase project configured for the app. Guest edits stay in memory in your current tab and are not saved across reloads.',
    sections: [
      {
        title: 'Account and workspace information',
        body: 'When you sign in, Supabase handles your authentication and ZyroBill loads your profile, invoice, saved drafts, and rate-calculation inputs. Workspace rows are associated with your account and the supplied schema applies row-level security so authenticated users can access only their own rows.',
      },
      {
        title: 'Guest work and imports',
        body: 'While signed out, invoice edits, drafts, and rate inputs exist only in the current page session. After sign-in, you may choose to import available legacy browser data and guest edits as saved drafts; this does not replace your current account invoice.',
      },
      {
        title: 'Your choices',
        body: 'You can delete saved drafts in the app. Your account data is stored in the Supabase project configured by the site operator; review that project’s privacy and retention settings for provider-level details.',
      },
    ],
  },
  terms: {
    eyebrow: 'Using ZyroBill',
    title: 'Terms of Service',
    introduction:
      'ZyroBill provides tools to help prepare invoices and estimate related amounts. By using the app, you agree to these basic terms.',
    sections: [
      {
        title: 'Your responsibility',
        body: 'You are responsible for reviewing invoice details, calculations, and documents before using or sharing them. ZyroBill does not replace advice from a qualified tax, legal, or accounting professional.',
      },
      {
        title: 'No professional advice',
        body: 'Content and calculations are provided for general informational and productivity purposes. Tax rules may change, and the app does not guarantee that an invoice or calculation meets your specific legal or tax requirements.',
      },
      {
        title: 'Availability and your data',
        body: 'Features may change over time. You are responsible for reviewing and keeping copies of important invoices and calculations. Account data depends on the configured Supabase project, and guest data may be lost when you leave or reload the page.',
      },
    ],
  },
} satisfies Record<LegalDocument, {
  eyebrow: string;
  title: string;
  introduction: string;
  sections: Array<{ title: string; body: string }>;
}>;

export function LegalPage({ document, onNavigate }: LegalPageProps) {
  const content = LEGAL_CONTENT[document];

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
          {content.eyebrow}
        </div>
        <h1 className="mt-2 font-editorial text-4xl font-medium tracking-tight text-[#13221C]">
          {content.title}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">{content.introduction}</p>

        <div className="mt-8 space-y-7">
          {content.sections.map((section) => (
            <section key={section.title}>
              <h2 className="font-editorial text-2xl font-medium text-[#13221C]">{section.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{section.body}</p>
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
