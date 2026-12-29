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
      'TaxDesk is designed to keep your invoice information in your browser. This page explains the current behavior of the app.',
    sections: [
      {
        title: 'Information stored on your device',
        body: 'Invoice details, sender profiles, and saved drafts are stored in your browser’s local storage so they remain available on this device. The app does not send this information to a TaxDesk account service.',
      },
      {
        title: 'Your choices',
        body: 'You can manage or remove locally stored TaxDesk data through your browser’s site data controls. Clearing that data may permanently remove saved invoices and drafts.',
      },
      {
        title: 'Account forms',
        body: 'The login and sign-up screens are a visual preview only. They do not create an account, submit credentials, or save the information entered.',
      },
    ],
  },
  terms: {
    eyebrow: 'Using TaxDesk',
    title: 'Terms of Service',
    introduction:
      'TaxDesk provides tools to help prepare invoices and estimate related amounts. By using the app, you agree to these basic terms.',
    sections: [
      {
        title: 'Your responsibility',
        body: 'You are responsible for reviewing invoice details, calculations, and documents before using or sharing them. TaxDesk does not replace advice from a qualified tax, legal, or accounting professional.',
      },
      {
        title: 'No professional advice',
        body: 'Content and calculations are provided for general informational and productivity purposes. Tax rules may change, and the app does not guarantee that an invoice or calculation meets your specific legal or tax requirements.',
      },
      {
        title: 'Availability and your data',
        body: 'Features may change over time. You are responsible for keeping copies of important information, especially because invoices and drafts are stored locally in your browser.',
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
          className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-[#0F5132] hover:text-[#0B3F27]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to TaxDesk
        </button>
        <div className="font-ledger text-xs font-semibold uppercase tracking-widest text-[#0F5132]">
          {content.eyebrow}
        </div>
        <h1 className="mt-2 font-editorial text-4xl font-medium tracking-tight text-[#0B131E]">
          {content.title}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">{content.introduction}</p>

        <div className="mt-8 space-y-7">
          {content.sections.map((section) => (
            <section key={section.title}>
              <h2 className="font-editorial text-2xl font-medium text-[#0B131E]">{section.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{section.body}</p>
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
