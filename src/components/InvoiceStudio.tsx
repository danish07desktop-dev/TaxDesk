import { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Eye,
  FileDown,
  LayoutTemplate,
  LoaderCircle,
  MessageCircle,
  PenLine,
  Printer,
  Repeat,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CurrencyCode,
  InvoiceData,
  InvoiceStatus,
  InvoiceTemplate,
  InvoiceTotals,
  SavedDraftSummary,
} from '../types/invoice';
import type { PendingAuthAction } from '../utils/pendingAuthAction';
import {
  formatCurrency,
  incrementInvoiceNumber,
} from '../utils/formatters';
import { InvoiceForm } from './InvoiceForm';
import { InvoicePreview } from './InvoicePreview';
import { getEffectiveInvoiceStatus, todayIsoDate } from '../utils/invoicePayments';
import { getRemainingBalance, getTotalReceived, resolveAmountPaid } from '../utils/paymentBalance';
import { createCaReport, downloadCaReportCsv, summarizeCaReport } from '../utils/caReport';
import { getRecurringReadiness } from '../utils/recurringInvoices';
import { PaymentReminderModal } from './PaymentReminderModal';

interface InvoiceStudioProps {
  invoice: InvoiceData;
  totals: InvoiceTotals;
  drafts: SavedDraftSummary[];
  onChange: (updater: (prev: InvoiceData) => InvoiceData) => void;
  onPrint: () => void;
  onSaveDraft: () => void;
  onLoadDraft: (draft: SavedDraftSummary) => void;
  onGenerateNextInvoice: (draft: SavedDraftSummary) => void;
  onDeleteDraft: (id: string) => void;
  onUpdateDraftPayment: (id: string, status: InvoiceStatus, amountPaid?: number) => void;
  isAuthenticated: boolean;
  hasSavedInvoice: boolean;
  draftSaving: boolean;
  onCopyWhatsApp: () => void;
  onRecordReminder: (entry: SavedDraftSummary) => void;
  onClearForm: (keepSender: boolean) => void;
  onLoadSample: () => void;
  onNotify: (text: string, tone?: 'success' | 'info' | 'tax' | 'amber') => void;
  onStateOrCountryChange: (nextInvoice: InvoiceData) => void;
  requireAuth: (action: PendingAuthAction['type'], payload?: unknown) => boolean;
  pendingAuthAction: PendingAuthAction | null;
  onClearPendingAuth: () => void;
  isProActive: boolean;
}

const TEMPLATES: Array<{ id: InvoiceTemplate; label: string }> = [
  { id: 'classic', label: 'Classic Ledger' },
  { id: 'minimal', label: 'Minimal Studio' },
  { id: 'ca-sheet', label: 'CA Tax Sheet' },
];

const STATUS_OPTIONS: Array<{ id: InvoiceStatus; label: string; style: string; dot: string }> = [
  { id: 'draft', label: 'Draft', style: 'bg-slate-100 text-slate-700 border-slate-200', dot: 'bg-slate-400' },
  { id: 'sent', label: 'Sent', style: 'bg-[#E6F2EC] text-[#0B3B2E] border-[#0F4C3A]/20', dot: 'bg-[#0F4C3A]' },
  { id: 'paid', label: 'Paid', style: 'bg-[#CFE5DA] text-[#0B3B2E] border-[#CFE5DA]/30', dot: 'bg-[#CFE5DA]' },
  { id: 'overdue', label: 'Overdue', style: 'bg-[#E6F2EC] text-[#0B3B2E] border-[#0F4C3A]/30', dot: 'bg-[#0F4C3A]' },
  { id: 'partial', label: 'Partially Paid', style: 'bg-[#CFE5DA] text-[#0B3B2E] border-[#0F4C3A]/20', dot: 'bg-[#0F4C3A]' },
];

function getPaymentTotals(entries: SavedDraftSummary[]) {
  const byCurrency = new Map<CurrencyCode, { billed: number; collected: number; pending: number; overdue: number }>();
  for (const entry of entries) {
    const current = byCurrency.get(entry.currency) ?? { billed: 0, collected: 0, pending: 0, overdue: 0 };
    const totalReceived = getTotalReceived(entry);
    const outstanding = getRemainingBalance(entry.netPayable, entry);
    current.billed += entry.netPayable;
    current.collected += totalReceived;
    current.pending += outstanding;
    if (entry.status === 'overdue') current.overdue += outstanding;
    byCurrency.set(entry.currency, current);
  }
  return [...byCurrency.entries()];
}

export function InvoiceStudio({
  invoice,
  totals,
  drafts,
  onChange,
  onPrint,
  onSaveDraft,
  onLoadDraft,
  onGenerateNextInvoice,
  onDeleteDraft,
  onUpdateDraftPayment,
  isAuthenticated,
  hasSavedInvoice,
  draftSaving,
  onCopyWhatsApp,
  onRecordReminder,
  onClearForm,
  onLoadSample,
  onNotify,
  onStateOrCountryChange,
  requireAuth,
  pendingAuthAction,
  onClearPendingAuth,
  isProActive,
}: InvoiceStudioProps) {
  const [mobileView, setMobileView] = useState<'edit' | 'preview'>('edit');
  const [draftsDrawerOpen, setDraftsDrawerOpen] = useState(false);
  const [ledgerDrawerOpen, setLedgerDrawerOpen] = useState(false);
  const [reminderEntry, setReminderEntry] = useState<SavedDraftSummary | null>(null);
  const [ledgerFilter, setLedgerFilter] = useState<InvoiceStatus | 'all'>('all');
  const [ledgerRecurringOnly, setLedgerRecurringOnly] = useState(false);
  const [draftsRecurringOnly, setDraftsRecurringOnly] = useState(false);
  const [draftPaymentInputs, setDraftPaymentInputs] = useState<Record<string, string>>({});
  const [caReportStartDate, setCaReportStartDate] = useState('');
  const [caReportEndDate, setCaReportEndDate] = useState('');
  const [caReportStatus, setCaReportStatus] = useState<InvoiceStatus | 'all'>('all');
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const pendingAuthExecutedRef = useRef(false);
  const [today, setToday] = useState(todayIsoDate);

  const currentStatus = getEffectiveInvoiceStatus(invoice, totals.netPayable, today);
  const currentTemplate: InvoiceTemplate = invoice.template || 'classic';
  const statusObj = STATUS_OPTIONS.find((s) => s.id === currentStatus) || STATUS_OPTIONS[0];
  const ledgerEntries = useMemo(() => {
    const includeCurrent = hasSavedInvoice
      || totals.netPayable > 0
      || Boolean(invoice.client.company || invoice.client.name);
    const savedDrafts = drafts
      .filter((draft) => !(includeCurrent && draft.data.id === invoice.id))
      .map((draft) => ({
        ...draft,
        status: getEffectiveInvoiceStatus(draft, draft.netPayable, today),
      }));
    if (!includeCurrent) return savedDrafts;

    return [{
      id: `current-${invoice.id}`,
      invoiceNumber: invoice.meta.invoiceNumber || 'Untitled',
      clientLabel: invoice.client.company || invoice.client.name || 'No client name',
      status: currentStatus,
      amountPaid: invoice.amountPaid,
      advanceReceived: invoice.advanceReceived,
      dueDate: invoice.dueDate,
      ...(invoice.paidAt ? { paidAt: invoice.paidAt } : {}),
      ...(invoice.lastRemindedAt ? { lastRemindedAt: invoice.lastRemindedAt } : {}),
      reminderCount: invoice.reminderCount,
      netPayable: totals.netPayable,
      currency: invoice.meta.currency,
      updatedAt: invoice.updatedAt,
      data: invoice,
    }, ...savedDrafts];
  }, [currentStatus, drafts, hasSavedInvoice, invoice, today, totals.netPayable]);

  const paymentTotals = useMemo(() => getPaymentTotals(ledgerEntries), [ledgerEntries]);
  const recurringDraftCount = drafts.filter((draft) => draft.data.recurring.enabled).length;
  const visibleDrafts = draftsRecurringOnly
    ? drafts.filter((draft) => draft.data.recurring.enabled)
    : drafts;
  const caReportRows = useMemo(() => {
    const savedEntries = ledgerEntries.filter((entry) =>
      entry.id !== `current-${invoice.id}` || hasSavedInvoice
    );
    return createCaReport(savedEntries, {
      startDate: caReportStartDate,
      endDate: caReportEndDate,
      status: caReportStatus,
    }, today);
  }, [
    caReportEndDate,
    caReportStartDate,
    caReportStatus,
    hasSavedInvoice,
    invoice.id,
    ledgerEntries,
    today,
  ]);
  const caReportSummary = useMemo(() => summarizeCaReport(caReportRows), [caReportRows]);

  // Execute pending CSV export after sign-in restore
  useEffect(() => {
    if (!pendingAuthAction || pendingAuthExecutedRef.current) return;
    if (pendingAuthAction.type !== 'export_csv') return;
    const payload = pendingAuthAction.payload as { startDate: string; endDate: string; status: InvoiceStatus | 'all' } | undefined;
    if (!payload) return;
    pendingAuthExecutedRef.current = true;
    startTransition(() => {
      setCaReportStartDate(payload.startDate);
      setCaReportEndDate(payload.endDate);
      setCaReportStatus(payload.status);
    });
    onClearPendingAuth();
    const savedEntries = ledgerEntries.filter((entry) =>
      entry.id !== `current-${invoice.id}` || hasSavedInvoice
    );
    const restoredRows = createCaReport(savedEntries, {
      startDate: payload.startDate,
      endDate: payload.endDate,
      status: payload.status,
    }, today);
    downloadCaReportCsv(restoredRows, payload);
    onNotify(`Downloaded CA CSV with ${restoredRows.length} invoice${restoredRows.length === 1 ? '' : 's'}.`, 'success');
  }, [pendingAuthAction, ledgerEntries, invoice.id, hasSavedInvoice, today, onClearPendingAuth, onNotify]);

  const clientGroups = useMemo(() => {
    const groups = new Map<string, { label: string; entries: SavedDraftSummary[] }>();
    for (const entry of ledgerEntries) {
      if (ledgerFilter !== 'all' && entry.status !== ledgerFilter) continue;
      if (ledgerRecurringOnly && !entry.data.recurring.enabled) continue;
      const key = (entry.data.client.company || entry.data.client.name || entry.data.client.email || 'Unnamed client')
        .trim()
        .toLowerCase();
      const group = groups.get(key) ?? {
        label: entry.data.client.company || entry.data.client.name || entry.data.client.email || 'Unnamed client',
        entries: [],
      };
      group.entries.push(entry);
      groups.set(key, group);
    }
    return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [ledgerEntries, ledgerFilter, ledgerRecurringOnly]);

  const canSendReminder = (status: InvoiceStatus) =>
    status === 'sent' || status === 'partial' || status === 'overdue';

  const openCurrentReminder = () => {
    const currentEntry = ledgerEntries.find((entry) => entry.id === `current-${invoice.id}`);
    if (currentEntry) {
      setReminderEntry(currentEntry);
      return;
    }
    setReminderEntry({
      id: `current-${invoice.id}`,
      invoiceNumber: invoice.meta.invoiceNumber || 'Untitled',
      clientLabel: invoice.client.company || invoice.client.name || 'Client',
      status: currentStatus,
      amountPaid: invoice.amountPaid,
      advanceReceived: invoice.advanceReceived,
      dueDate: invoice.dueDate,
      ...(invoice.paidAt ? { paidAt: invoice.paidAt } : {}),
      ...(invoice.lastRemindedAt ? { lastRemindedAt: invoice.lastRemindedAt } : {}),
      reminderCount: invoice.reminderCount,
      netPayable: totals.netPayable,
      currency: invoice.meta.currency,
      updatedAt: invoice.updatedAt,
      data: invoice,
    });
  };

  const handleSetStatus = (next: InvoiceStatus) => {
    onChange((prev) => {
      const amountPaid = resolveAmountPaid(
        next === 'paid' ? totals.netPayable : prev.amountPaid,
        prev.advanceReceived,
        totals.netPayable,
      );
      const totalReceived = getTotalReceived({ amountPaid, advanceReceived: prev.advanceReceived });
      const fullyPaid = totals.netPayable > 0 && totalReceived >= totals.netPayable;
      return {
        ...prev,
        status: next,
        amountPaid,
        paidAt: fullyPaid ? prev.paidAt || todayIsoDate() : undefined,
        dueDate: prev.dueDate || prev.meta.dueDate,
        updatedAt: new Date().toISOString(),
      };
    });
    onNotify(`Status marked as ${next.toUpperCase()}`, next === 'paid' ? 'success' : next === 'overdue' ? 'amber' : 'info');
  };

  const handleAmountPaidChange = (rawAmount: string) => {
    const parsedAmount = Number(rawAmount);
    onChange((prev) => {
      const amountPaid = resolveAmountPaid(parsedAmount, prev.advanceReceived, totals.netPayable);
      const totalReceived = getTotalReceived({ amountPaid, advanceReceived: prev.advanceReceived });
      const status: InvoiceStatus = totals.netPayable > 0
        ? totalReceived >= totals.netPayable
          ? 'paid'
          : totalReceived > 0
            ? 'partial'
            : prev.status === 'paid' || prev.status === 'partial'
              ? 'sent'
              : prev.status
        : prev.status;
      return {
        ...prev,
        status,
        amountPaid,
        paidAt: status === 'paid' ? prev.paidAt || todayIsoDate() : undefined,
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleRecordDraftPayment = (draft: SavedDraftSummary) => {
    const requestedAmount = Number(draftPaymentInputs[draft.id] ?? getTotalReceived(draft));
    if (!Number.isFinite(requestedAmount) || requestedAmount < 0 || requestedAmount > draft.netPayable) return;
    const amountPaid = resolveAmountPaid(requestedAmount, draft.advanceReceived ?? 0, draft.netPayable);
    if (amountPaid === 0 && draft.amountPaid === 0 && (draft.advanceReceived ?? 0) === 0) return;
    const totalReceived = getTotalReceived({ amountPaid, advanceReceived: draft.advanceReceived ?? 0 });
    const status: InvoiceStatus = draft.netPayable > 0 && totalReceived >= draft.netPayable
      ? 'paid'
      : totalReceived > 0
        ? 'partial'
        : draft.status === 'draft'
          ? 'draft'
          : 'sent';
    onUpdateDraftPayment(draft.id, status, amountPaid);
  };

  useEffect(() => {
    const timer = window.setInterval(() => setToday(todayIsoDate()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (currentStatus !== invoice.status) {
      onChange((previous) => ({
        ...previous,
        status: currentStatus,
        updatedAt: new Date().toISOString(),
      }));
    }
    for (const draft of drafts) {
      const effectiveStatus = getEffectiveInvoiceStatus(draft, draft.netPayable, today);
      if (effectiveStatus !== draft.status) {
        onUpdateDraftPayment(draft.id, effectiveStatus, draft.amountPaid);
      }
    }
  }, [currentStatus, drafts, invoice.status, onChange, onUpdateDraftPayment, today]);

  const handleSetTemplate = (next: InvoiceTemplate) => {
    onChange((prev) => ({ ...prev, template: next, updatedAt: new Date().toISOString() }));
    const label = TEMPLATES.find((t) => t.id === next)?.label || next;
    onNotify(`Template: ${label}`, 'info');
  };

  const handleIncrementNo = () => {
    const next = incrementInvoiceNumber(invoice.meta.invoiceNumber);
    onChange((prev) => ({
      ...prev,
      meta: { ...prev.meta, invoiceNumber: next },
      updatedAt: new Date().toISOString(),
    }));
    onNotify(`Invoice number → ${next}`, 'info');
  };

  return (
    <div className="animate-page-enter">
      {/* Compact Studio Sub-Bar */}
      <div className="readable-dense-ui no-print sticky top-16 z-30 border-b border-[#C8D6CE] bg-[#FFFFFF]/95 backdrop-blur-md">
        <div className="mx-auto max-w-[1400px] px-4 py-2.5 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Invoice # + Status Pill + Drafts Trigger */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-[#C8D6CE] bg-white px-2.5 py-1 shadow-2xs">
              <span className="font-body text-[10px] text-slate-400 mr-1">#</span>
              <input
                id="invoice-number"
                type="text"
                value={invoice.meta.invoiceNumber}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    meta: { ...prev.meta, invoiceNumber: e.target.value },
                    updatedAt: new Date().toISOString(),
                  }))
                }
                className="w-28 sm:w-32 font-body text-base font-semibold tabular-nums text-[#13221C] bg-transparent focus:outline-none"
                aria-label="Invoice number"
              />
              <button
                type="button"
                onClick={handleIncrementNo}
                className="ml-1 rounded bg-[#E6F2EC] px-1.5 py-0.5 font-display text-[10px] font-bold text-[#0B3B2E] hover:bg-[#0F4C3A] hover:text-white transition-colors cursor-pointer"
                title="Increment invoice number"
              >
                +1
              </button>
            </div>

            {/* Status Pill Dropdown */}
            <div className="relative flex items-center">
              <span className={`pointer-events-none absolute left-2.5 h-1.5 w-1.5 rounded-full ${statusObj.dot}`} />
              <select
                id="invoice-status-select"
                value={currentStatus}
                onChange={(e) => handleSetStatus(e.target.value as InvoiceStatus)}
                aria-label="Invoice status"
                className={`appearance-none rounded-full border pl-5 pr-6 py-1.5 font-body text-base font-semibold cursor-pointer focus:outline-none ${statusObj.style}`}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              id="btn-toggle-drafts"
              onClick={() => setDraftsDrawerOpen(true)}
              className="btn-press inline-flex items-center gap-1.5 rounded-full border border-[#0F4C3A]/20 bg-white px-3 py-1 text-xs font-semibold text-[#0F4C3A] hover:border-[#0F4C3A]/40 cursor-pointer"
            >
              <Clock className="h-3.5 w-3.5 text-[#0B3B2E]" />
              Drafts ({drafts.length})
            </button>
          </div>

          {/* Center: Template Switcher */}
          <div className="hidden xl:flex items-center gap-0.5 rounded-full border border-[#C8D6CE] bg-[#E6F2EC]/80 p-0.5">
            <LayoutTemplate className="ml-2 mr-1 h-3.5 w-3.5 text-slate-500" />
            {TEMPLATES.map((tpl) => {
              const active = currentTemplate === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  id={`tpl-${tpl.id}`}
                  onClick={() => handleSetTemplate(tpl.id)}
                  className={`btn-press rounded-full px-3 py-1 text-[11.5px] font-semibold cursor-pointer ${
                    active
                      ? 'bg-[#0B3B2E] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#13221C]'
                  }`}
                >
                  {tpl.label}
                </button>
              );
            })}
          </div>

          {/* Right: Studio Actions */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              id="btn-save-draft"
              onClick={onSaveDraft}
              disabled={draftSaving}
              className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[#0F4C3A]/20 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {draftSaving
                ? <LoaderCircle className="h-3.5 w-3.5 animate-spin text-[#0B3B2E]" />
                : <Save className="h-3.5 w-3.5 text-[#0B3B2E]" />}
              <span className="hidden sm:inline">{draftSaving ? 'Saving' : 'Save'}</span>
            </button>
            <button
              type="button"
              id={canSendReminder(currentStatus) ? 'btn-send-reminder' : 'btn-copy-whatsapp'}
              aria-label={canSendReminder(currentStatus) ? 'Send payment reminder' : 'Copy WhatsApp payment message'}
              onClick={() => canSendReminder(currentStatus) ? openCurrentReminder() : onCopyWhatsApp()}
              className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[#0F4C3A]/20 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC] cursor-pointer"
              title={canSendReminder(currentStatus) ? 'Prepare a payment reminder' : 'Copy WhatsApp payment message'}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {canSendReminder(currentStatus) ? 'Send Reminder' : 'WhatsApp'}
              </span>
            </button>
            <button
              type="button"
              id="btn-clear-form"
              onClick={() => setShowClearConfirm((v) => !v)}
              className="btn-press inline-flex items-center gap-1 rounded-lg border border-[#0F4C3A]/20 bg-white px-2 py-1.5 text-xs font-medium text-[#0F4C3A] hover:border-[#0F4C3A]/40 hover:bg-[#E6F2EC] cursor-pointer"
              title="Clear or reset invoice"
              aria-label="Clear or reset invoice"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              id="btn-print-pdf"
              onClick={onPrint}
              className="btn-press inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#093327] cursor-pointer sm:hidden"
            >
              <Printer className="h-3.5 w-3.5" />
              PDF
            </button>
          </div>
        </div>

        {/* Template selector strip for < xl screens */}
        <div className="xl:hidden border-t border-[#C8D6CE] px-4 py-1.5 flex items-center gap-1.5 overflow-x-auto">
          <span className="font-body text-[9.5px] uppercase tracking-wider text-slate-500 mr-1 shrink-0">
            Template:
          </span>
          {TEMPLATES.map((tpl) => {
            const active = currentTemplate === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSetTemplate(tpl.id)}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  active ? 'bg-[#0F4C3A] text-white' : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                {tpl.label}
              </button>
            );
          })}
        </div>

        {/* Clear confirmation strip */}
        {showClearConfirm && (
          <div className="border-t border-[#0F4C3A]/20 bg-[#E6F2EC] px-4 py-2 text-xs text-[#0B3B2E] animate-fade-in">
            <div className="mx-auto max-w-[1400px] flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">Reset this invoice?</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearForm(true);
                    setShowClearConfirm(false);
                  }}
                  className="rounded-md bg-white border border-[#0F4C3A]/20 px-2.5 py-1 font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC] cursor-pointer"
                >
                  New Invoice (Keep Sender)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearForm(false);
                    setShowClearConfirm(false);
                  }}
                  className="rounded-md bg-[#0F4C3A] px-2.5 py-1 font-semibold text-white hover:bg-[#093327] cursor-pointer"
                >
                  Clear Everything
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLoadSample();
                    setShowClearConfirm(false);
                  }}
                  className="rounded-md px-2 py-1 font-semibold text-[#0B3B2E] hover:bg-emerald-100 cursor-pointer"
                >
                  Load Sample
                </button>
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(false)}
                  className="p-1 cursor-pointer"
                  aria-label="Cancel reset"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <section className="surface-card mx-auto mt-5 max-w-[1400px] rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#13221C]">Payment Overview</h2>
            <p className="mt-1 text-sm text-slate-600">Billed totals use the amount due after TDS.</p>
          </div>
          <button
            type="button"
            onClick={() => setLedgerDrawerOpen(true)}
            className="btn-press rounded-full border border-[#0F4C3A]/20 bg-white px-4 py-2 text-sm font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC]"
          >
            Client Ledger
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {([
            ['billed', 'Total Billed'],
            ['collected', 'Collected'],
            ['pending', 'Pending'],
            ['overdue', 'Overdue'],
          ] as const).map(([key, label]) => (
            <div key={key} className="rounded-xl border border-[#C8D6CE] bg-[#E6F2EC]/60 p-3">
              <div className="text-sm font-semibold text-slate-600">{label}</div>
              <div className="mt-1 space-y-0.5 font-display text-sm font-bold tabular-nums text-[#13221C]">
                {paymentTotals.length > 0
                  ? paymentTotals.map(([currency, amounts]) => (
                    <div key={currency}>{currency} {formatCurrency(amounts[key], currency)}</div>
                  ))
                  : <div>—</div>}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 border-t border-[#C8D6CE] pt-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="w-full sm:w-auto">
              <h3 className="font-display text-lg font-semibold text-[#13221C]">CA GST &amp; TDS Report</h3>
              <p className="mt-1 text-sm text-slate-600">
                Export saved invoices by invoice date and payment status.
              </p>
            </div>
            <div className="grid w-full grid-cols-1 gap-3 sm:w-auto sm:grid-cols-3">
              <div>
                <label htmlFor="ca-report-start-date" className="td-label">Invoice date from</label>
                <input
                  id="ca-report-start-date"
                  type="date"
                  value={caReportStartDate}
                  onChange={(event) => setCaReportStartDate(event.target.value)}
                  className="td-input"
                />
              </div>
              <div>
                <label htmlFor="ca-report-end-date" className="td-label">Invoice date to</label>
                <input
                  id="ca-report-end-date"
                  type="date"
                  value={caReportEndDate}
                  onChange={(event) => setCaReportEndDate(event.target.value)}
                  className="td-input"
                />
              </div>
              <div>
                <label htmlFor="ca-report-status" className="td-label">Status</label>
                <select
                  id="ca-report-status"
                  value={caReportStatus}
                  onChange={(event) => setCaReportStatus(event.target.value as InvoiceStatus | 'all')}
                  className="td-input"
                >
                  <option value="all">All statuses</option>
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status.id} value={status.id}>{status.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!requireAuth('export_csv', { startDate: caReportStartDate, endDate: caReportEndDate, status: caReportStatus })) return;
                downloadCaReportCsv(caReportRows, {
                  startDate: caReportStartDate,
                  endDate: caReportEndDate,
                  status: caReportStatus,
                });
                onNotify(`Downloaded CA CSV with ${caReportRows.length} invoice${caReportRows.length === 1 ? '' : 's'}.`, 'success');
              }}
              disabled={caReportRows.length === 0}
              className="btn-press inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C3A] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#093327] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              <FileDown className="h-4 w-4" />
              Download CA CSV
            </button>
          </div>
          {caReportRows.length > 0 && (
            <div className="mt-4 space-y-3">
              {[...caReportSummary].map(([currency, summary]) => (
                <div key={currency}>
                  <h4 className="mb-2 font-display text-sm font-bold text-[#13221C]">{currency} summary</h4>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-7">
                    {([
                      ['Taxable Subtotal', summary.subtotal],
                      ['CGST', summary.cgst],
                      ['SGST', summary.sgst],
                      ['IGST', summary.igst],
                      ['TDS (194J/194C)', summary.tds194J + summary.tds194C],
                      ['Net Receivable', summary.netReceivable],
                      ['Paid Amount', summary.paidAmount],
                    ] as const).map(([label, amount]) => (
                      <div key={label} className="rounded-lg border border-[#C8D6CE] bg-white px-3 py-2">
                        <div className="text-xs font-semibold text-slate-600">{label}</div>
                        <div className="mt-1 font-display text-sm font-bold tabular-nums text-[#13221C]">
                          {formatCurrency(amount, currency)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="mt-2 text-sm text-slate-600" aria-live="polite">
            {caReportRows.length
              ? `${caReportRows.length} saved invoice${caReportRows.length === 1 ? '' : 's'} match these filters.`
              : 'No saved invoices match these filters.'}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-[#C8D6CE] pt-4">
          <div className="w-full sm:w-auto">
            <label htmlFor="invoice-amount-paid" className="td-label">Amount collected</label>
            <input
              id="invoice-amount-paid"
              type="number"
              min="0"
              max={totals.netPayable}
              step="0.01"
              value={invoice.amountPaid}
              onChange={(event) => handleAmountPaidChange(event.target.value)}
              className="td-input td-input-mono sm:w-52"
              aria-describedby="invoice-amount-paid-hint"
            />
            <p id="invoice-amount-paid-hint" className="mt-1 text-xs text-slate-500">
              Due: {formatCurrency(getRemainingBalance(totals.netPayable, invoice), invoice.meta.currency)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleSetStatus('sent')}
            disabled={currentStatus === 'sent' || currentStatus === 'paid' || currentStatus === 'overdue'}
            className="btn-press rounded-full border border-[#0F4C3A]/20 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Mark Sent
          </button>
          <button
            type="button"
            onClick={() => handleSetStatus('paid')}
            disabled={currentStatus === 'paid' || totals.netPayable <= 0}
            className="btn-press rounded-full bg-[#0F4C3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#093327] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Mark Paid
          </button>
          <span className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${statusObj.style}`}>
            {statusObj.label}
          </span>
        </div>
      </section>

      {/* Mobile Edit / Preview Switcher */}
      <div className="no-print flex lg:hidden items-center gap-2 px-4 pt-3">
        <div className="flex flex-1 rounded-full border border-[#C8D6CE] bg-white p-0.5 shadow-2xs">
          <button
            type="button"
            onClick={() => setMobileView('edit')}
            className={`flex-1 flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-semibold ${
              mobileView === 'edit' ? 'bg-[#0F4C3A] text-white' : 'text-slate-600'
            }`}
          >
            <PenLine className="h-3.5 w-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setMobileView('preview')}
            className={`flex-1 flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-semibold ${
              mobileView === 'preview' ? 'bg-[#0F4C3A] text-white' : 'text-slate-600'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            A4 Preview
          </button>
        </div>
      </div>

      {/* Main Split-Screen Studio */}
      <div className="print-only-container mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start">
          {/* Left Panel: Collapsible Accordions */}
          <div
            className={`no-print lg:col-span-5 ${
              mobileView === 'preview' ? 'hidden lg:block' : 'block'
            }`}
          >
            <InvoiceForm
              invoice={invoice}
              totals={totals}
              onChange={onChange}
              onNotify={onNotify}
              onStateOrCountryChange={onStateOrCountryChange}
            />
          </div>

          {/* Right Panel: Sticky Live A4 Sheet */}
          <div
            className={`print-only-container lg:col-span-7 lg:sticky lg:top-[132px] ${
              mobileView === 'edit' ? 'hidden lg:block' : 'block'
            }`}
          >
            <div className="no-print mb-2.5 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#CFE5DA]" />
                <span className="text-xs font-semibold text-[#13221C]">
                  Live A4 Preview
                </span>
                <span className="font-body text-[10.5px] text-slate-500">
                  · {TEMPLATES.find((t) => t.id === currentTemplate)?.label}
                </span>
              </div>
              <button
                type="button"
                onClick={onPrint}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3B2E] hover:underline cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / Export PDF
              </button>
            </div>

            <InvoicePreview invoice={invoice} totals={totals} isProActive={isProActive} />
          </div>
        </div>
      </div>

      {/* Slide-Over Drafts Drawer */}
      {draftsDrawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#0B3B2E]/45 backdrop-blur-xs"
            onClick={() => setDraftsDrawerOpen(false)}
          />
          <aside
            className="relative z-10 w-full max-w-md bg-[#FFFFFF] h-full shadow-2xl border-l border-[#C8D6CE] flex flex-col animate-drawer-in"
            aria-label="Saved Invoice Drafts"
          >
            <div className="flex items-center justify-between border-b border-[#C8D6CE] bg-white px-5 py-4">
              <div>
                <h2 className="font-display text-xl font-medium text-[#13221C]">Saved Drafts</h2>
                <p className="text-xs text-slate-500">
                  {isAuthenticated ? 'Saved to your account' : 'Temporary guest drafts'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDraftsDrawerOpen(false)}
                className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-[#13221C] cursor-pointer"
                aria-label="Close drafts drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-2.5">
              <div className="mb-3 flex gap-2" aria-label="Filter drafts">
                {([
                  ['all', `All (${drafts.length})`],
                  ['recurring', `Recurring (${recurringDraftCount})`],
                ] as const).map(([filter, label]) => {
                  const active = draftsRecurringOnly === (filter === 'recurring');
                  return (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setDraftsRecurringOnly(filter === 'recurring')}
                      aria-pressed={active}
                      className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${
                        active
                          ? 'border-[#0F4C3A] bg-[#0F4C3A] text-white'
                          : 'border-[#C8D6CE] bg-white text-[#0F4C3A] hover:bg-[#E6F2EC]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              {visibleDrafts.length === 0 ? (
                <div className="surface-card rounded-2xl p-8 text-center">
                  <Clock className="h-8 w-8 text-slate-300 mx-auto" />
                  <p className="mt-3 text-sm font-semibold text-[#13221C]">
                    {draftsRecurringOnly ? 'No recurring drafts saved yet' : 'No drafts saved yet'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {draftsRecurringOnly
                      ? 'Enable a recurring schedule in an invoice to see it here.'
                      : isAuthenticated
                      ? <>Click <strong>Save</strong> in the studio bar to save invoice snapshots to your account.</>
                      : <>Click <strong>Save</strong> to keep a temporary draft in this tab.</>}
                  </p>
                </div>
              ) : (
                visibleDrafts.map((d) => {
                  const draftStatus = getEffectiveInvoiceStatus(d, d.netPayable, today);
                  const ds = STATUS_OPTIONS.find((s) => s.id === draftStatus) || STATUS_OPTIONS[0];
                  const recurringReadiness = d.data.recurring.enabled
                    ? getRecurringReadiness(d.data.recurring.nextRunDate, today)
                    : null;
                  return (
                    <div
                      key={d.id}
                      className="surface-card line-item-hover rounded-xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => {
                            onLoadDraft(d);
                            setDraftsDrawerOpen(false);
                          }}
                          className="w-full text-left min-w-0 cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-display text-xs font-bold text-[#0B3B2E]">
                              {d.invoiceNumber || 'Untitled'}
                            </span>
                            <span className={`rounded-full border px-2 py-0.5 font-body text-[9px] font-semibold ${ds.style}`}>
                              {ds.label}
                            </span>
                            {recurringReadiness && (
                              <span className="rounded-full border border-[#0F4C3A]/25 bg-white px-2 py-0.5 font-body text-[9px] font-semibold text-[#0F4C3A]">
                                {recurringReadiness === 'ready' ? 'Ready' : 'Due soon'}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 truncate text-xs font-semibold text-[#13221C]">
                            {d.clientLabel}
                          </div>
                          <div className="mt-0.5 font-body text-[10.5px] text-slate-500">
                            {formatCurrency(d.netPayable, d.currency)} · Due {d.dueDate || 'No due date'}
                            {d.data.recurring.enabled && ` · ${d.data.recurring.frequency} · Next run ${d.data.recurring.nextRunDate || 'not set'}`}
                          </div>
                        </button>
                        <div className="mt-2 flex flex-wrap items-end gap-2">
                          <label className="min-w-0 flex-1 text-xs font-medium text-slate-600">
                            Amount received
                            <input
                              type="number"
                              min="0"
                              max={d.netPayable}
                              step="0.01"
                              value={draftPaymentInputs[d.id] ?? getTotalReceived(d)}
                              onChange={(event) => setDraftPaymentInputs((previous) => ({
                                ...previous,
                                [d.id]: event.target.value,
                              }))}
                              className="td-input td-input-mono mt-1"
                              aria-label={`Amount received for ${d.invoiceNumber}`}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => handleRecordDraftPayment(d)}
                            disabled={draftSaving}
                            className="btn-press rounded-full border border-[#0F4C3A]/20 bg-white px-3 py-2 text-xs font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC] disabled:opacity-50"
                          >
                            Record
                          </button>
                          {draftStatus === 'draft' && (
                            <button
                              type="button"
                              onClick={() => onUpdateDraftPayment(d.id, 'sent')}
                              disabled={draftSaving}
                              className="btn-press rounded-full border border-[#0F4C3A]/20 bg-white px-3 py-2 text-xs font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC] disabled:opacity-50"
                            >
                              Mark Sent
                            </button>
                          )}
                          {draftStatus !== 'paid' && (
                            <button
                              type="button"
                              onClick={() => onUpdateDraftPayment(d.id, 'paid')}
                              disabled={draftSaving}
                              className="btn-press rounded-full bg-[#0F4C3A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#093327] disabled:opacity-50"
                            >
                              Mark Paid
                            </button>
                          )}
                          {d.data.recurring.enabled && (
                            <button
                              type="button"
                              onClick={() => onGenerateNextInvoice(d)}
                              disabled={draftSaving || !d.data.recurring.nextRunDate}
                              className="btn-press inline-flex items-center gap-1.5 rounded-full bg-[#0F4C3A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#093327] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Repeat className="h-3.5 w-3.5" />
                              Generate Next Invoice
                            </button>
                          )}
                          {canSendReminder(draftStatus) && (
                            <button
                              type="button"
                              onClick={() => setReminderEntry({ ...d, status: draftStatus })}
                              disabled={draftSaving}
                              className="btn-press inline-flex items-center gap-1.5 rounded-full border border-[#0F4C3A]/25 bg-white px-3 py-2 text-xs font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC] disabled:opacity-50"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              Send Reminder
                            </button>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteDraft(d.id)}
                        disabled={draftSaving}
                        className="rounded-lg p-2 text-slate-400 hover:bg-[#E6F2EC] hover:text-[#0F4C3A] disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label={`Delete draft ${d.invoiceNumber}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="border-t border-[#C8D6CE] bg-white p-4">
              <button
                type="button"
                onClick={() => {
                  onSaveDraft();
                }}
                disabled={draftSaving}
                className="btn-press w-full flex items-center justify-center gap-2 rounded-full bg-[#0F4C3A] py-2.5 text-xs font-semibold text-white hover:bg-[#093327] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {draftSaving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {draftSaving ? 'Saving draft…' : 'Save Current Invoice as Draft'}
              </button>
            </div>
          </aside>
        </div>
      )}

      {ledgerDrawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            className="fixed inset-0 bg-[#0B3B2E]/45 backdrop-blur-xs"
            onClick={() => setLedgerDrawerOpen(false)}
            aria-label="Close client ledger"
          />
          <aside
            className="relative z-10 flex h-full w-full max-w-3xl flex-col border-l border-[#C8D6CE] bg-white shadow-2xl animate-drawer-in"
            aria-label="Client Ledger"
          >
            <div className="flex items-center justify-between border-b border-[#C8D6CE] bg-[#E6F2EC] px-5 py-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#13221C]">Client Ledger</h2>
                <p className="text-sm text-slate-600">Invoice balances grouped by client.</p>
              </div>
              <button
                type="button"
                onClick={() => setLedgerDrawerOpen(false)}
                className="rounded-full p-2 text-slate-500 hover:bg-white hover:text-[#13221C]"
                aria-label="Close client ledger"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="border-b border-[#C8D6CE] p-4">
              <div className="flex flex-wrap gap-2" aria-label="Filter ledger by status and recurring schedule">
                <button
                  type="button"
                  onClick={() => setLedgerRecurringOnly((current) => !current)}
                  aria-pressed={ledgerRecurringOnly}
                  className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${
                    ledgerRecurringOnly
                      ? 'border-[#0F4C3A] bg-[#0F4C3A] text-white'
                      : 'border-[#C8D6CE] bg-white text-[#0F4C3A] hover:bg-[#E6F2EC]'
                  }`}
                >
                  Recurring
                </button>
                <button
                  type="button"
                  onClick={() => setLedgerFilter('all')}
                  aria-pressed={ledgerFilter === 'all'}
                  className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${
                    ledgerFilter === 'all'
                      ? 'border-[#0F4C3A] bg-[#0F4C3A] text-white'
                      : 'border-[#C8D6CE] bg-white text-slate-600 hover:bg-[#E6F2EC]'
                  }`}
                >
                  All
                </button>
                {STATUS_OPTIONS.map((status) => (
                  <button
                    key={status.id}
                    type="button"
                    onClick={() => setLedgerFilter(status.id)}
                    aria-pressed={ledgerFilter === status.id}
                    className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${
                      ledgerFilter === status.id
                        ? 'border-[#0F4C3A] bg-[#0F4C3A] text-white'
                        : 'border-[#C8D6CE] bg-white text-slate-600 hover:bg-[#E6F2EC]'
                    }`}
                  >
                    {status.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto custom-scrollbar p-4">
              {clientGroups.length === 0 ? (
                <div className="surface-card rounded-2xl p-8 text-center">
                  <p className="text-sm font-semibold text-[#13221C]">
                    {ledgerEntries.length === 0 ? 'No invoices to show yet' : 'No invoices match these filters'}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Save an invoice or draft to start building your client ledger.
                  </p>
                </div>
              ) : clientGroups.map((group) => {
                const groupTotals = getPaymentTotals(group.entries);
                return (
                  <section key={group.label.toLowerCase()} className="surface-card overflow-hidden rounded-2xl">
                    <div className="border-b border-[#C8D6CE] bg-[#E6F2EC]/60 px-4 py-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-semibold text-[#13221C]">{group.label}</h3>
                        <span className="text-sm text-slate-600">
                          {group.entries.length} {group.entries.length === 1 ? 'invoice' : 'invoices'}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                        {groupTotals.map(([currency, amounts]) => (
                          <span key={currency}>
                            {currency}: Billed {formatCurrency(amounts.billed, currency)} · Collected {formatCurrency(amounts.collected, currency)} · Pending {formatCurrency(amounts.pending, currency)}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="divide-y divide-[#C8D6CE]">
                      {group.entries.map((entry) => {
                        const entryStatus = getEffectiveInvoiceStatus(entry, entry.netPayable, today);
                        const entryStatusOption = STATUS_OPTIONS.find((status) => status.id === entryStatus);
                        const entryStatusStyle = entryStatusOption?.style ?? '';
                        const isCurrentInvoice = entry.id === `current-${invoice.id}`;
                        const recurringReadiness = entry.data.recurring.enabled
                          ? getRecurringReadiness(entry.data.recurring.nextRunDate, today)
                          : null;
                        const canGenerateNext = entry.data.recurring.enabled && (!isCurrentInvoice || hasSavedInvoice);
                        return (
                          <div key={entry.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-display text-sm font-bold text-[#0B3B2E]">{entry.invoiceNumber}</span>
                                <span className={`rounded-full border px-2.5 py-1 text-sm font-semibold ${entryStatusStyle}`}>
                                  {entryStatusOption?.label ?? entryStatus}
                                </span>
                                {recurringReadiness && (
                                  <span className="rounded-full border border-[#0F4C3A]/25 bg-white px-2.5 py-1 text-sm font-semibold text-[#0F4C3A]">
                                    {recurringReadiness === 'ready' ? 'Ready' : 'Due soon'}
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 text-sm text-slate-600">
                                Due {entry.dueDate || 'date not set'} · Billed <span className="tabular-nums">{formatCurrency(entry.netPayable, entry.currency)}</span> · Collected <span className="tabular-nums">{formatCurrency(getTotalReceived(entry), entry.currency)}</span> · Pending <span className="tabular-nums">{formatCurrency(getRemainingBalance(entry.netPayable, entry), entry.currency)}</span>
                                {entry.data.recurring.enabled && ` · ${entry.data.recurring.frequency} · Next run ${entry.data.recurring.nextRunDate || 'not set'}`}
                              </div>
                              {entry.reminderCount > 0 && (
                                <div className="mt-1 text-xs font-medium text-[#0F4C3A]" title={`Reminder actions: ${entry.reminderCount}`}>
                                  Reminder activity: {entry.lastRemindedAt
                                    ? new Date(entry.lastRemindedAt).toLocaleString()
                                    : `${entry.reminderCount} action${entry.reminderCount === 1 ? '' : 's'}`}
                                  {entry.lastRemindedAt && ` · ${entry.reminderCount} total`}
                                </div>
                              )}
                            </div>
                            <div className="flex shrink-0 flex-wrap gap-2">
                              {entryStatus === 'draft' && (
                                <button
                                  type="button"
                                  onClick={() => isCurrentInvoice
                                    ? handleSetStatus('sent')
                                    : onUpdateDraftPayment(entry.id, 'sent')}
                                  className="rounded-full border border-[#0F4C3A]/20 bg-white px-3 py-2 text-sm font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC]"
                                >
                                  Mark Sent
                                </button>
                              )}
                              {entryStatus !== 'paid' && (
                                <button
                                  type="button"
                                  onClick={() => isCurrentInvoice
                                    ? handleSetStatus('paid')
                                    : onUpdateDraftPayment(entry.id, 'paid')}
                                  className="rounded-full bg-[#0F4C3A] px-3 py-2 text-sm font-semibold text-white hover:bg-[#093327]"
                                >
                                  Mark Paid
                                </button>
                              )}
                              {canGenerateNext && (
                                <button
                                  type="button"
                                  onClick={() => onGenerateNextInvoice(entry)}
                                  disabled={draftSaving || !entry.data.recurring.nextRunDate}
                                  className="btn-press inline-flex items-center gap-1.5 rounded-full bg-[#0F4C3A] px-3 py-2 text-sm font-semibold text-white hover:bg-[#093327] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <Repeat className="h-4 w-4" />
                                  Generate Next Invoice
                                </button>
                              )}
                              {canSendReminder(entryStatus) && (
                                <button
                                  type="button"
                                  onClick={() => setReminderEntry({ ...entry, status: entryStatus })}
                                  className="btn-press inline-flex items-center gap-1.5 rounded-full border border-[#0F4C3A]/25 bg-white px-3 py-2 text-sm font-semibold text-[#0F4C3A] hover:bg-[#E6F2EC]"
                                >
                                  <MessageCircle className="h-4 w-4" />
                                  Send Reminder
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          </aside>
        </div>
      )}
      {reminderEntry && (
        <PaymentReminderModal
          key={`${reminderEntry.id}:${reminderEntry.status}`}
          entry={reminderEntry}
          onClose={() => setReminderEntry(null)}
          onRecordReminder={onRecordReminder}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
