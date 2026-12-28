import { useState } from 'react';
import {
  Clock,
  Eye,
  LayoutTemplate,
  MessageCircle,
  PenLine,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {
  InvoiceData,
  InvoiceStatus,
  InvoiceTemplate,
  InvoiceTotals,
  SavedDraftSummary,
} from '../types/invoice';
import {
  formatCurrency,
  formatDisplayDate,
  incrementInvoiceNumber,
} from '../utils/formatters';
import { InvoiceForm } from './InvoiceForm';
import { InvoicePreview } from './InvoicePreview';

interface InvoiceStudioProps {
  invoice: InvoiceData;
  totals: InvoiceTotals;
  drafts: SavedDraftSummary[];
  onChange: (updater: (prev: InvoiceData) => InvoiceData) => void;
  onPrint: () => void;
  onSaveDraft: () => void;
  onLoadDraft: (draft: SavedDraftSummary) => void;
  onDeleteDraft: (id: string) => void;
  onCopyWhatsApp: () => void;
  onClearForm: (keepSender: boolean) => void;
  onLoadSample: () => void;
  onNotify: (text: string, tone?: 'success' | 'info' | 'tax' | 'amber') => void;
  onStateOrCountryChange: (nextInvoice: InvoiceData) => void;
}

const TEMPLATES: Array<{ id: InvoiceTemplate; label: string }> = [
  { id: 'classic', label: 'Classic Ledger' },
  { id: 'minimal', label: 'Minimal Studio' },
  { id: 'ca-sheet', label: 'CA Tax Sheet' },
];

const STATUS_OPTIONS: Array<{ id: InvoiceStatus; label: string; style: string; dot: string }> = [
  { id: 'draft', label: 'Draft', style: 'bg-slate-100 text-slate-700 border-slate-200', dot: 'bg-slate-400' },
  { id: 'sent', label: 'Sent', style: 'bg-blue-50 text-blue-800 border-blue-200', dot: 'bg-blue-500' },
  { id: 'paid', label: 'Paid', style: 'bg-[#16A34A]/10 text-[#0F5132] border-[#16A34A]/30', dot: 'bg-[#16A34A]' },
  { id: 'overdue', label: 'Overdue', style: 'bg-[#FFFBEB] text-[#92400E] border-[#B45309]/30', dot: 'bg-[#B45309]' },
];

export function InvoiceStudio({
  invoice,
  totals,
  drafts,
  onChange,
  onPrint,
  onSaveDraft,
  onLoadDraft,
  onDeleteDraft,
  onCopyWhatsApp,
  onClearForm,
  onLoadSample,
  onNotify,
  onStateOrCountryChange,
}: InvoiceStudioProps) {
  const [mobileView, setMobileView] = useState<'edit' | 'preview'>('edit');
  const [draftsDrawerOpen, setDraftsDrawerOpen] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const currentStatus: InvoiceStatus = invoice.status || 'draft';
  const currentTemplate: InvoiceTemplate = invoice.template || 'classic';
  const statusObj = STATUS_OPTIONS.find((s) => s.id === currentStatus) || STATUS_OPTIONS[0];

  const handleSetStatus = (next: InvoiceStatus) => {
    onChange((prev) => ({ ...prev, status: next, updatedAt: new Date().toISOString() }));
    onNotify(`Status marked as ${next.toUpperCase()}`, next === 'paid' ? 'success' : next === 'overdue' ? 'amber' : 'info');
  };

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
      <div className="no-print sticky top-16 z-30 border-b border-slate-900/[0.08] bg-[#FBFaf7]/95 backdrop-blur-md">
        <div className="mx-auto max-w-[1400px] px-4 py-2.5 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Invoice # + Status Pill + Drafts Trigger */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-slate-900/[0.1] bg-white px-2.5 py-1 shadow-2xs">
              <span className="font-ledger text-[10px] text-slate-400 mr-1">#</span>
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
                className="w-28 sm:w-32 font-ledger text-xs font-semibold text-[#0B131E] bg-transparent focus:outline-none"
                aria-label="Invoice number"
              />
              <button
                type="button"
                onClick={handleIncrementNo}
                className="ml-1 rounded bg-[#F6F5F0] px-1.5 py-0.5 font-ledger text-[10px] font-bold text-[#0F5132] hover:bg-[#0F5132] hover:text-white transition-colors cursor-pointer"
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
                className={`appearance-none rounded-full border pl-5 pr-6 py-1 font-ledger text-[11px] font-semibold cursor-pointer focus:outline-none ${statusObj.style}`}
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
              className="btn-press inline-flex items-center gap-1.5 rounded-full border border-slate-900/[0.1] bg-white px-3 py-1 text-xs font-semibold text-[#0B131E] hover:border-slate-900/25 cursor-pointer"
            >
              <Clock className="h-3.5 w-3.5 text-[#0F5132]" />
              Drafts ({drafts.length})
            </button>
          </div>

          {/* Center: Template Switcher */}
          <div className="hidden xl:flex items-center gap-0.5 rounded-full border border-slate-900/[0.08] bg-[#EFECE3]/80 p-0.5">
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
                      ? 'bg-[#0B131E] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#0B131E]'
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
              className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-slate-900/[0.1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B131E] hover:bg-slate-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5 text-[#0F5132]" />
              <span className="hidden sm:inline">Save</span>
            </button>
            <button
              type="button"
              id="btn-copy-whatsapp"
              onClick={onCopyWhatsApp}
              className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[#0F5132]/25 bg-[#0F5132]/[0.06] px-2.5 py-1.5 text-xs font-semibold text-[#0F5132] hover:bg-[#0F5132]/[0.12] cursor-pointer"
              title="Copy WhatsApp payment message"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">WhatsApp</span>
            </button>
            <button
              type="button"
              id="btn-clear-form"
              onClick={() => setShowClearConfirm((v) => !v)}
              className="btn-press inline-flex items-center gap-1 rounded-lg border border-slate-900/[0.1] bg-white px-2 py-1.5 text-xs font-medium text-slate-600 hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50 cursor-pointer"
              title="Clear or reset invoice"
              aria-label="Clear or reset invoice"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              id="btn-print-pdf"
              onClick={onPrint}
              className="btn-press inline-flex items-center gap-1.5 rounded-lg bg-[#0F5132] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B3F27] cursor-pointer sm:hidden"
            >
              <Printer className="h-3.5 w-3.5" />
              PDF
            </button>
          </div>
        </div>

        {/* Template selector strip for < xl screens */}
        <div className="xl:hidden border-t border-slate-900/[0.06] px-4 py-1.5 flex items-center gap-1.5 overflow-x-auto">
          <span className="font-ledger text-[9.5px] uppercase tracking-wider text-slate-500 mr-1 shrink-0">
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
                  active ? 'bg-[#0B131E] text-white' : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                {tpl.label}
              </button>
            );
          })}
        </div>

        {/* Clear confirmation strip */}
        {showClearConfirm && (
          <div className="border-t border-[#B45309]/20 bg-[#FFFBEB] px-4 py-2 text-xs text-[#92400E] animate-fade-in">
            <div className="mx-auto max-w-[1400px] flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">Reset this invoice?</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearForm(true);
                    setShowClearConfirm(false);
                  }}
                  className="rounded-md bg-white border border-[#B45309]/30 px-2.5 py-1 font-semibold text-[#0B131E] hover:bg-amber-100 cursor-pointer"
                >
                  New Invoice (Keep Sender)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearForm(false);
                    setShowClearConfirm(false);
                  }}
                  className="rounded-md bg-rose-600 px-2.5 py-1 font-semibold text-white hover:bg-rose-700 cursor-pointer"
                >
                  Clear Everything
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLoadSample();
                    setShowClearConfirm(false);
                  }}
                  className="rounded-md px-2 py-1 font-semibold text-[#0F5132] hover:bg-emerald-100 cursor-pointer"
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

      {/* Mobile Edit / Preview Switcher */}
      <div className="no-print flex lg:hidden items-center gap-2 px-4 pt-3">
        <div className="flex flex-1 rounded-full border border-slate-900/[0.08] bg-white p-0.5 shadow-2xs">
          <button
            type="button"
            onClick={() => setMobileView('edit')}
            className={`flex-1 flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-semibold ${
              mobileView === 'edit' ? 'bg-[#0F5132] text-white' : 'text-slate-600'
            }`}
          >
            <PenLine className="h-3.5 w-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setMobileView('preview')}
            className={`flex-1 flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-semibold ${
              mobileView === 'preview' ? 'bg-[#0F5132] text-white' : 'text-slate-600'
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
                <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
                <span className="text-xs font-semibold text-[#0B131E]">
                  Live A4 Preview
                </span>
                <span className="font-ledger text-[10.5px] text-slate-500">
                  · {TEMPLATES.find((t) => t.id === currentTemplate)?.label}
                </span>
              </div>
              <button
                type="button"
                onClick={onPrint}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5132] hover:underline cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / Export PDF
              </button>
            </div>

            <InvoicePreview invoice={invoice} totals={totals} />
          </div>
        </div>
      </div>

      {/* Slide-Over Drafts Drawer */}
      {draftsDrawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#0B131E]/45 backdrop-blur-xs"
            onClick={() => setDraftsDrawerOpen(false)}
          />
          <aside
            className="relative z-10 w-full max-w-md bg-[#F6F5F0] h-full shadow-2xl border-l border-slate-900/10 flex flex-col animate-drawer-in"
            aria-label="Saved Invoice Drafts"
          >
            <div className="flex items-center justify-between border-b border-slate-900/[0.08] bg-white px-5 py-4">
              <div>
                <h2 className="font-editorial text-xl font-medium text-[#0B131E]">Saved Drafts</h2>
                <p className="text-xs text-slate-500">Stored privately in browser localStorage</p>
              </div>
              <button
                type="button"
                onClick={() => setDraftsDrawerOpen(false)}
                className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-[#0B131E] cursor-pointer"
                aria-label="Close drafts drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-2.5">
              {drafts.length === 0 ? (
                <div className="surface-card rounded-2xl p-8 text-center">
                  <Clock className="h-8 w-8 text-slate-300 mx-auto" />
                  <p className="mt-3 text-sm font-semibold text-[#0B131E]">No drafts saved yet</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Click <strong>Save</strong> in the studio bar to keep snapshots of your invoices here.
                  </p>
                </div>
              ) : (
                drafts.map((d) => {
                  const ds = STATUS_OPTIONS.find((s) => s.id === (d.status || d.data?.status || 'draft')) || STATUS_OPTIONS[0];
                  return (
                    <div
                      key={d.id}
                      className="surface-card rounded-xl p-3.5 flex items-center justify-between gap-3 hover:border-[#0F5132]/30 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onLoadDraft(d);
                          setDraftsDrawerOpen(false);
                        }}
                        className="flex-1 text-left min-w-0 cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-ledger text-xs font-bold text-[#0F5132]">
                            {d.invoiceNumber || 'Untitled'}
                          </span>
                          <span className={`rounded-full border px-2 py-0.5 font-ledger text-[9px] font-semibold ${ds.style}`}>
                            {ds.label}
                          </span>
                        </div>
                        <div className="mt-1 truncate text-xs font-semibold text-[#0B131E]">
                          {d.clientLabel}
                        </div>
                        <div className="mt-0.5 font-ledger text-[10.5px] text-slate-500">
                          {formatCurrency(d.netPayable, d.currency)} · {formatDisplayDate(d.updatedAt.split('T')[0])}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteDraft(d.id)}
                        className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        aria-label={`Delete draft ${d.invoiceNumber}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="border-t border-slate-900/[0.08] bg-white p-4">
              <button
                type="button"
                onClick={() => {
                  onSaveDraft();
                }}
                className="btn-press w-full flex items-center justify-center gap-2 rounded-full bg-[#0F5132] py-2.5 text-xs font-semibold text-white hover:bg-[#0B3F27] cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                Save Current Invoice as Draft
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
