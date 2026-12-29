import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Footer } from './components/Footer';
import { AuthModal, type AuthMode } from './components/AuthModal';
import { GuidesPage } from './components/GuidesPage';
import { HomePage } from './components/HomePage';
import { InvoiceStudio } from './components/InvoiceStudio';
import { LegalPage } from './components/LegalPage';
import { Navbar } from './components/Navbar';
import { PricingPage } from './components/PricingPage';
import { RateCalculator } from './components/RateCalculator';
import { Toast, type ToastMessage } from './components/Toast';
import { createBlankInvoice, createSampleInvoice } from './data/indiaTaxData';
import type { AppRoute, InvoiceData, SavedDraftSummary, TaxMode } from './types/invoice';
import { buildWhatsAppMessage, incrementInvoiceNumber } from './utils/formatters';
import {
  loadCurrentInvoice,
  loadSavedDrafts,
  loadSenderProfile,
  saveCurrentInvoice,
  saveDraftsList,
} from './utils/storage';
import { calculateInvoiceTotals, determineTaxMode } from './utils/taxCalculations';

const VALID_ROUTES: AppRoute[] = [
  '/',
  '/invoices',
  '/rate-calculator',
  '/guides',
  '/pricing',
  '/privacy-policy',
  '/terms-of-service',
];

function readInitialRoute(): AppRoute {
  if (typeof window === 'undefined') return '/';
  const path = window.location.pathname as AppRoute;
  if (VALID_ROUTES.includes(path)) return path;
  return '/';
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() => readInitialRoute());
  const [invoice, setInvoice] = useState<InvoiceData>(() => {
    const saved = loadCurrentInvoice();
    if (saved) {
      return {
        ...saved,
        status: saved.status || 'draft',
        template: saved.template || 'classic',
      };
    }
    const senderOnly = loadSenderProfile();
    const sample = createSampleInvoice();
    if (senderOnly && senderOnly.businessName) {
      return { ...sample, sender: { ...sample.sender, ...senderOnly } };
    }
    return sample;
  });
  const [drafts, setDrafts] = useState<SavedDraftSummary[]>(() => loadSavedDrafts());
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const closeAuthModal = useCallback(() => setAuthMode(null), []);
  const toastTimerRef = useRef<number | null>(null);
  const lastTaxModeRef = useRef<TaxMode>(determineTaxMode(invoice));

  const totals = useMemo(() => calculateInvoiceTotals(invoice), [invoice]);

  const notify = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'success') => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), text, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3400);
    },
    []
  );

  const navigate = useCallback((target: AppRoute) => {
    setRoute(target);
    if (typeof window !== 'undefined' && window.location.pathname !== target) {
      window.history.pushState({}, '', target);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const handlePop = () => {
      setRoute(readInitialRoute());
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  useEffect(() => {
    saveCurrentInvoice(invoice);
  }, [invoice]);

  useEffect(() => {
    saveDraftsList(drafts);
  }, [drafts]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleStateOrCountryChange = useCallback(
    (nextInvoice: InvoiceData) => {
      const nextMode = determineTaxMode(nextInvoice);
      if (nextMode === 'export') {
        notify('Switched to 0% GST — Export of Services under LUT', 'amber');
      } else if (nextMode === 'intra') {
        notify(`Switched to CGST + SGST — Intra-state (${nextInvoice.sender.state || 'Same state'})`, 'tax');
      } else {
        notify(
          `Switched to IGST — Inter-state (${nextInvoice.sender.state || '—'} → ${nextInvoice.client.state || '—'})`,
          'tax'
        );
      }
      lastTaxModeRef.current = nextMode;
    },
    [notify]
  );

  const handlePrint = () => {
    const prevTitle = document.title;
    const safeInvNo = (invoice.meta.invoiceNumber || 'Invoice').replace(/[^\w-]+/g, '_');
    const safeClient = (invoice.client.company || invoice.client.name || '').replace(/[^\w-]+/g, '_');
    document.title = safeClient ? `${safeInvNo}_${safeClient}_TaxDesk` : `${safeInvNo}_TaxDesk`;

    if (route !== '/invoices') {
      navigate('/invoices');
      window.setTimeout(() => {
        window.print();
        document.title = prevTitle;
      }, 180);
    } else {
      window.print();
      window.setTimeout(() => {
        document.title = prevTitle;
      }, 300);
    }
  };

  const handleSaveDraft = () => {
    const draftId = `${invoice.meta.invoiceNumber || 'draft'}-${Date.now()}`;
    const summary: SavedDraftSummary = {
      id: draftId,
      invoiceNumber: invoice.meta.invoiceNumber || 'Untitled',
      clientLabel: invoice.client.company || invoice.client.name || 'No client name',
      status: invoice.status || 'draft',
      netPayable: totals.netPayable,
      currency: invoice.meta.currency,
      updatedAt: new Date().toISOString(),
      data: JSON.parse(JSON.stringify(invoice)) as InvoiceData,
    };
    setDrafts((prev) => [summary, ...prev].slice(0, 15));
    notify(`Saved draft ${summary.invoiceNumber} locally`, 'success');
  };

  const handleLoadDraft = (draft: SavedDraftSummary) => {
    setInvoice({
      ...(JSON.parse(JSON.stringify(draft.data)) as InvoiceData),
      status: draft.data.status || 'draft',
      template: draft.data.template || 'classic',
    });
    navigate('/invoices');
    notify(`Loaded draft ${draft.invoiceNumber}`, 'info');
  };

  const handleDeleteDraft = (id: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
    notify('Draft removed', 'info');
  };

  const handleCopyWhatsApp = async () => {
    const message = buildWhatsAppMessage(invoice, totals);
    try {
      await navigator.clipboard.writeText(message);
      notify('WhatsApp payment message copied', 'success');
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = message;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        notify('WhatsApp payment message copied', 'success');
      } catch {
        notify('Clipboard blocked — copy manually from invoice', 'amber');
      }
      document.body.removeChild(textarea);
    }
  };

  const handleClearForm = (keepSender: boolean) => {
    const nextInvNo = incrementInvoiceNumber(invoice.meta.invoiceNumber);
    if (keepSender) {
      setInvoice(createBlankInvoice(invoice.sender, nextInvNo));
      notify(`New invoice ${nextInvNo} ready (sender kept)`, 'info');
    } else {
      setInvoice(createBlankInvoice(undefined, 'TXD-2026-001'));
      notify('Cleared all invoice & sender fields', 'info');
    }
  };

  const handleLoadSample = () => {
    setInvoice(createSampleInvoice());
    notify('Loaded sample GST + TDS invoice', 'info');
  };

  const handleApplyRateToInvoice = (hourlyRate: number, retainerRate: number) => {
    setInvoice((prev) => ({
      ...prev,
      meta: { ...prev.meta, currency: 'INR' },
      items: [
        {
          id: `item-${Date.now()}`,
          description: 'Freelance Consulting & Development Services',
          hsnSac: '998314',
          quantity: 1,
          rate: hourlyRate > 0 ? hourlyRate : retainerRate,
          gstRate: 18,
        },
      ],
      updatedAt: new Date().toISOString(),
    }));
    navigate('/invoices');
    notify(`Sent ₹${hourlyRate.toLocaleString('en-IN')}/hr to Invoice Studio`, 'success');
  };

  const handleLaunchWithTaxMode = (mode: TaxMode) => {
    setInvoice((prev) => {
      if (mode === 'export') {
        return {
          ...prev,
          meta: { ...prev.meta, currency: 'USD', lutNumber: prev.meta.lutNumber || 'AD290326012345X' },
          client: { ...prev.client, country: 'Outside India', countryName: 'United States' },
          tds: { ...prev.tds, enabled: false },
          updatedAt: new Date().toISOString(),
        };
      }
      if (mode === 'intra') {
        return {
          ...prev,
          meta: { ...prev.meta, currency: 'INR' },
          client: { ...prev.client, country: 'India', state: prev.sender.state || 'Karnataka' },
          updatedAt: new Date().toISOString(),
        };
      }
      const otherState = prev.sender.state === 'Maharashtra' ? 'Karnataka' : 'Maharashtra';
      return {
        ...prev,
        meta: { ...prev.meta, currency: 'INR' },
        client: { ...prev.client, country: 'India', state: otherState },
        updatedAt: new Date().toISOString(),
      };
    });
    navigate('/invoices');
    if (mode === 'export') {
      notify('Opened Export LUT (0% GST) invoice scenario', 'amber');
    } else if (mode === 'intra') {
      notify('Opened Intra-State (CGST + SGST) invoice scenario', 'tax');
    } else {
      notify('Opened Inter-State (IGST) invoice scenario', 'tax');
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        route={route}
        onNavigate={navigate}
        onDownloadPdf={handlePrint}
        onOpenAuth={setAuthMode}
      />

      <main className="flex-1">
        {route === '/' && (
          <HomePage onNavigate={navigate} onLaunchWithTaxMode={handleLaunchWithTaxMode} />
        )}
        {route === '/invoices' && (
          <InvoiceStudio
            invoice={invoice}
            totals={totals}
            drafts={drafts}
            onChange={setInvoice}
            onPrint={handlePrint}
            onSaveDraft={handleSaveDraft}
            onLoadDraft={handleLoadDraft}
            onDeleteDraft={handleDeleteDraft}
            onCopyWhatsApp={handleCopyWhatsApp}
            onClearForm={handleClearForm}
            onLoadSample={handleLoadSample}
            onNotify={notify}
            onStateOrCountryChange={handleStateOrCountryChange}
          />
        )}
        {route === '/rate-calculator' && (
          <RateCalculator onApplyRateToInvoice={handleApplyRateToInvoice} />
        )}
        {route === '/guides' && <GuidesPage onNotify={notify} />}
        {route === '/pricing' && <PricingPage onNavigate={navigate} onOpenAuth={setAuthMode} />}
        {route === '/privacy-policy' && <LegalPage document="privacy" onNavigate={navigate} />}
        {route === '/terms-of-service' && <LegalPage document="terms" onNavigate={navigate} />}
      </main>

      <Footer onNavigate={navigate} />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
      <AuthModal mode={authMode} onClose={closeAuthModal} />
    </div>
  );
}

export default App;
