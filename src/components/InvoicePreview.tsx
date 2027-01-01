import { useState } from 'react';
import { CheckCircle2, Globe2 } from 'lucide-react';
import { getStateCode } from '../data/indiaTaxData';
import type { InvoiceData, InvoiceStatus, InvoiceTemplate, InvoiceTotals } from '../types/invoice';
import {
  amountToIndianWords,
  buildUpiUri,
  formatCurrency,
  formatDisplayDate,
  formatIndianNumber,
} from '../utils/formatters';
import { UpiQrCode } from './UpiQrCode';
import { getEffectiveInvoiceStatus } from '../utils/invoicePayments';

interface InvoicePreviewProps {
  invoice: InvoiceData;
  totals: InvoiceTotals;
  templateOverride?: InvoiceTemplate;
  isProActive?: boolean;
}

const STATUS_STAMP: Record<InvoiceStatus, { label: string; className: string } | null> = {
  draft: null,
  sent: { label: 'SENT', className: 'border-slate-400 text-slate-600' },
  paid: { label: 'PAID', className: 'border-[#CFE5DA] text-[#CFE5DA]' },
  overdue: { label: 'OVERDUE', className: 'border-[#0F4C3A] text-[#0F4C3A]' },
  partial: { label: 'PARTIAL', className: 'border-[#0F4C3A] text-[#0F4C3A]' },
};

export function InvoicePreview({ invoice, totals, templateOverride, isProActive }: InvoicePreviewProps) {
  const { sender, client, meta } = invoice;
  const template: InvoiceTemplate = templateOverride || invoice.template || 'classic';
  const showWatermark = (invoice.showZyroBillBranding ?? invoice.showTaxDeskBranding ?? true) !== false && !isProActive;
  const status: InvoiceStatus = getEffectiveInvoiceStatus(invoice, totals.netPayable);
  const stamp = STATUS_STAMP[status];
  const currency = meta.currency;

  // Locale-aware number formatting: en-IN for INR (lakh/crore grouping), en-US for other currencies
  const formatNumber = (amount: number, decimals = 2): string => {
    const locale = currency === 'INR' ? 'en-IN' : 'en-US';
    const safe = Number.isFinite(amount) ? amount : 0;
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(Math.abs(safe));
  };
  const senderStateCode = getStateCode(sender.state);
  const clientStateCode = getStateCode(client.state);

  const showUpiQr =
    currency === 'INR' && sender.upiId.trim().length > 0 && totals.netPayable > 0;

  const upiUri = showUpiQr
    ? buildUpiUri(sender.upiId, sender.businessName, totals.netPayable, meta.invoiceNumber)
    : '';

  const tdsSectionLabel =
    invoice.tds.section === '194J'
      ? 'u/s 194J'
      : invoice.tds.section === '194C-ind' || invoice.tds.section === '194C-comp'
        ? 'u/s 194C'
        : 'TDS';

  const netPayableWords = amountToIndianWords(totals.netPayable, currency);

  // Preview zoom controls for on-screen readability (print is unaffected)
  const [previewScale, setPreviewScale] = useState<'fit' | '100' | '115'>('100');
  const scaleValue = previewScale === 'fit' ? 1.25 : previewScale === '115' ? 1.15 : 1;
  const wrapperWidthPx = previewScale === 'fit' ? '100%' : `${Math.round(794 * scaleValue)}px`;

  const zoomButtonModes = ['fit', '100', '115'] as const;

  const zoomButtons = (
    <div className="no-print flex items-center gap-1 mb-3 text-xs">
      {zoomButtonModes.map((mode) => {
        const active = previewScale === mode;
        return (
          <button
            key={mode}
            type="button"
            onClick={() => setPreviewScale(mode)}
            className={`px-2 py-0.5 rounded text-xs border ${
              active
                ? 'bg-[#0F4C3A] text-white border-[#0F4C3A]'
                : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
            }`}
          >
            {mode === 'fit' ? 'Fit' : mode === '100' ? '100%' : '115%'}
          </button>
        );
      })}
    </div>
  );

  const supplyModeLabel =
    totals.taxMode === 'export'
      ? 'Export · 0% GST (LUT)'
      : totals.taxMode === 'intra'
        ? 'Intra-State (CGST + SGST)'
        : 'Inter-State (IGST)';

  // ========================
  // TEMPLATE 3: CA TAX SHEET
  // ========================
  if (template === 'ca-sheet') {
    return (
      <div className="relative w-full">
        {zoomButtons}
        <div id="invoice-print-root" className="print-invoice-only">
          <article
            id="invoice-print-area"
            className="a4-paper mx-auto p-6 sm:p-7 text-[#13221C] text-[10.5px]"
            style={{
              transform: `scale(${scaleValue})`,
              transformOrigin: 'top left',
              width: wrapperWidthPx,
            }}
            aria-label="Live A4 Invoice Preview — CA Tax Sheet"
      >
        <div className="space-y-0">
          {/* Outer boxed title */}
          <div className="border border-[#13221C]">
            <div className="flex items-center justify-between border-b border-[#13221C] bg-[#0B3B2E] px-4 py-2 text-white">
              <div className="font-body text-[10px] font-display font-bold uppercase tracking-[0.2em]">
                {totals.taxMode === 'export' ? 'Export Tax Invoice (Under LUT)' : 'Tax Invoice'}
              </div>
              <div className="font-body text-[9.5px] text-slate-300">
                ORIGINAL FOR RECIPIENT
              </div>
            </div>

            {/* Seller & Invoice Meta Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-12 divide-y sm:divide-y-0 sm:divide-x divide-[#13221C]">
              <div className="sm:col-span-7 p-3.5 flex items-start gap-3">
                {sender.logoBase64 && (
                  <img
                    src={sender.logoBase64}
                    alt={sender.businessName || 'Logo'}
                    className="h-12 w-12 shrink-0 object-contain border border-slate-200 p-0.5 bg-white"
                  />
                )}
                <div className="min-w-0">
                  <div className="text-[8.5px] font-body uppercase tracking-wider text-slate-500">
                    Supplier / Service Provider
                  </div>
                  <h2 className="mt-0.5 text-sm font-display font-bold text-[#13221C]">
                    {sender.businessName || 'Your Business Name'}
                  </h2>
                  {sender.address && (
                    <p className="mt-0.5 text-[10px] text-slate-600 whitespace-pre-line leading-snug">
                      {sender.address}
                    </p>
                  )}
                  <div className="mt-1.5 font-body text-[9.5px] space-y-0.5 text-[#13221C]">
                    <div>GSTIN: <strong className="tabular-nums">{sender.gstin || 'Unregistered'}</strong> &nbsp;|&nbsp; PAN: <strong className="tabular-nums">{sender.pan || '—'}</strong></div>
                    <div>State: {sender.state || '—'} {senderStateCode ? `(Code: ${senderStateCode})` : ''}</div>
                    {(sender.email || sender.phone) && (
                      <div className="text-slate-600">{[sender.email, sender.phone].filter(Boolean).join(' · ')}</div>
                    )}
                  </div>
                </div>
              </div>

              <div className="sm:col-span-5 grid grid-cols-2 divide-x divide-y divide-slate-300 font-body text-[9.5px]">
                <div className="p-2.5">
                  <div className="text-[8px] uppercase text-slate-500 font-body font-semibold">Invoice No.</div>
                  <div className="mt-0.5 font-tech tabular-nums text-[#0B3B2E]">{meta.invoiceNumber || 'TXD-2026-001'}</div>
                </div>
                <div className="p-2.5">
                  <div className="text-[8px] uppercase text-slate-500 font-body font-semibold">Invoice Date</div>
                  <div className="mt-0.5 font-semibold">{formatDisplayDate(meta.invoiceDate)}</div>
                </div>
                <div className="p-2.5">
                  <div className="text-[8px] uppercase text-slate-500 font-body font-semibold">Due Date</div>
                  <div className="mt-0.5 font-semibold">{formatDisplayDate(meta.dueDate)}</div>
                </div>
                <div className="p-2.5">
                  <div className="text-[8px] uppercase text-slate-500 font-body font-semibold">Terms</div>
                  <div className="mt-0.5 font-body font-medium text-slate-800 truncate">{meta.paymentTerms || 'Due on Receipt'}</div>
                </div>
                <div className="p-2.5 col-span-2 flex items-center justify-between">
                  <div>
                    <div className="text-[8px] uppercase text-slate-500 font-body font-semibold">Place of Supply</div>
                    <div className="mt-0.5 font-body font-semibold">
                      {totals.taxMode === 'export'
                        ? client.countryName || 'Outside India'
                        : client.state
                          ? `${client.state} (${clientStateCode || '—'})`
                          : '—'}
                    </div>
                  </div>
                  {stamp && (
                    <span className={`rounded border px-1.5 py-0.5 font-body text-[8px] font-display font-bold tracking-widest ${stamp.className}`}>
                      {stamp.label}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Bill To Box */}
            <div className="grid grid-cols-1 sm:grid-cols-12 border-t border-[#13221C] divide-y sm:divide-y-0 sm:divide-x divide-[#13221C]">
              <div className="sm:col-span-7 p-3.5">
                <div className="text-[8.5px] font-body uppercase tracking-wider text-slate-500">
                  Details of Receiver (Billed To)
                </div>
                <div className="mt-0.5 text-xs font-display font-bold text-[#13221C]">
                  {client.company || client.name || 'Client Name'}
                </div>
                {client.company && client.name && (
                  <div className="text-[10px] text-slate-700">Attn: {client.name}</div>
                )}
                {client.address && (
                  <p className="mt-0.5 text-[10px] text-slate-600 whitespace-pre-line leading-snug">
                    {client.address}
                  </p>
                )}
                <div className="mt-1 font-body text-[9.5px]">
                  {client.country === 'Outside India' ? 'Tax ID' : 'GSTIN'}: <strong className="tabular-nums">{client.gstin || 'Unregistered / N/A'}</strong> &nbsp;|&nbsp; Country: {client.country === 'Outside India' ? client.countryName || 'Outside India' : 'India'}
                </div>
              </div>
              <div className="sm:col-span-5 p-3.5 flex flex-col justify-center">
                <div className="text-[8.5px] font-body uppercase tracking-wider text-slate-500">
                  Tax Classification
                </div>
                <div className="mt-1 font-semibold text-[#0B3B2E] text-[10.5px]">
                  {supplyModeLabel}
                </div>
                <div className="mt-0.5 font-body text-[9px] text-slate-500">
                  Reverse Charge: No &nbsp;|&nbsp; Currency: {currency}
                </div>
                {totals.taxMode === 'export' && (
                  <div className="mt-1 font-body text-[9px] text-[#0F4C3A] font-semibold">
                    LUT ARN: {meta.lutNumber || 'Filed under RFD-11'}
                  </div>
                )}
              </div>
            </div>

            {/* Items Grid */}
            <table className="w-full border-collapse border-t border-[#13221C]">
              <thead>
                <tr className="border-b border-[#13221C] bg-slate-100 text-[9px] font-body uppercase tracking-wider text-[#13221C]">
                  <th className="py-2 px-2 border-r border-slate-300 w-7 text-center">#</th>
                  <th className="py-2 px-2.5 border-r border-slate-300 text-left">Description of Services</th>
                  <th className="py-2 px-2 border-r border-slate-300 w-18 text-center">HSN/SAC</th>
                  <th className="py-2 px-2 border-r border-slate-300 w-12 text-right">Qty</th>
                  <th className="py-2 px-2 border-r border-slate-300 w-20 text-right">Rate</th>
                  <th className="py-2 px-2 border-r border-slate-300 w-14 text-right">GST%</th>
                  <th className="py-2 px-2.5 text-right w-24">Taxable Val.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300">
                {totals.lineItems.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="py-2 px-2 border-r border-slate-300 text-center font-body text-[9.5px] text-slate-500 align-top">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-2.5 border-r border-slate-300 align-top font-medium text-[#13221C]">
                      {item.description || <span className="italic text-slate-400">Service item</span>}
                    </td>
                    <td className="py-2 px-2 border-r border-slate-300 text-center font-body text-[9.5px] align-top">
                      {item.hsnSac || '—'}
                    </td>
                    <td className="py-2 px-2 border-r border-slate-300 text-right font-finance-medium tabular-nums align-top">
                      {formatIndianNumber(item.quantity, Number.isInteger(item.quantity) ? 0 : 2)}
                    </td>
                    <td className="py-2 px-2 border-r border-slate-300 text-right font-finance-medium tabular-nums align-top">
                      {formatNumber(item.rate)}
                    </td>
                    <td className="py-2 px-2 border-r border-slate-300 text-right font-finance-medium tabular-nums align-top">
                      {item.effectiveGstRate}%
                    </td>
                    <td className="py-2 px-2.5 text-right font-finance-semibold tabular-nums align-top">
                      {formatNumber(item.taxableAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Summary & Totals Split */}
            <div className="grid grid-cols-1 sm:grid-cols-12 border-t border-[#13221C] divide-y sm:divide-y-0 sm:divide-x divide-[#13221C]">
              <div className="sm:col-span-7 p-3.5 space-y-2.5">
                <div>
                  <div className="font-body text-[8.5px] uppercase tracking-wider text-slate-500">
                    Net Payable Amount (in Words)
                  </div>
                  <div className="mt-0.5 font-semibold text-[#13221C] text-[10.5px]">
                    {netPayableWords}
                  </div>
                </div>

                {/* Statutory HSN/SAC Summary Table */}
                {totals.slabBreakdown.length > 0 && (
                  <table className="w-full border border-slate-300 text-[9px] font-body">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                        <th className="py-1 px-1.5 text-left border-r border-slate-300">Rate</th>
                        <th className="py-1 px-1.5 text-right border-r border-slate-300">Taxable</th>
                        {totals.taxMode === 'intra' ? (
                          <>
                            <th className="py-1 px-1.5 text-right border-r border-slate-300">CGST</th>
                            <th className="py-1 px-1.5 text-right">SGST</th>
                          </>
                        ) : (
                          <th className="py-1 px-1.5 text-right">IGST</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {totals.slabBreakdown.map((slab) => (
                        <tr key={slab.rate}>
                          <td className="py-1 px-1.5 border-r border-slate-200 font-semibold tabular-nums">{slab.rate}%</td>
                          <td className="py-1 px-1.5 border-r border-slate-200 text-right font-finance-medium tabular-nums">{formatIndianNumber(slab.taxableAmount)}</td>
                          {totals.taxMode === 'intra' ? (
                            <>
                              <td className="py-1 px-1.5 border-r border-slate-200 text-right font-finance-medium tabular-nums">{formatIndianNumber(slab.cgstAmount)}</td>
                              <td className="py-1 px-1.5 text-right font-finance-medium tabular-nums">{formatIndianNumber(slab.sgstAmount)}</td>
                            </>
                          ) : (
                            <td className="py-1 px-1.5 text-right font-finance-medium tabular-nums">{formatIndianNumber(slab.igstAmount)}</td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="sm:col-span-5 divide-y divide-slate-300 text-[10px]">
                <div className="flex justify-between px-3 py-1.5">
                  <span className="text-slate-600">Taxable Subtotal</span>
                  <span className="font-finance-medium tabular-nums">{formatCurrency(totals.subtotal, currency)}</span>
                </div>
                {totals.taxMode === 'intra' ? (
                  <>
                    <div className="flex justify-between px-3 py-1.5">
                      <span className="text-slate-600">Add: CGST</span>
                      <span className="font-finance-medium tabular-nums">{formatCurrency(totals.totalCgst, currency)}</span>
                    </div>
                    <div className="flex justify-between px-3 py-1.5">
                      <span className="text-slate-600">Add: SGST</span>
                      <span className="font-finance-medium tabular-nums">{formatCurrency(totals.totalSgst, currency)}</span>
                    </div>
                  </>
                ) : totals.taxMode === 'inter' ? (
                  <div className="flex justify-between px-3 py-1.5">
                    <span className="text-slate-600">Add: IGST</span>
                    <span className="font-finance-medium tabular-nums">{formatCurrency(totals.totalIgst, currency)}</span>
                  </div>
                ) : (
                  <div className="flex justify-between px-3 py-1.5">
                    <span className="text-[#0F4C3A]">Export LUT (0%)</span>
                    <span className="font-finance-medium tabular-nums text-[#0F4C3A]">{formatCurrency(0, currency)}</span>
                  </div>
                )}
                <div className="flex justify-between px-3 py-1.5 bg-slate-50 font-semibold">
                  <span>Total Invoice Value</span>
                  <span className="font-finance-semibold tabular-nums">{formatCurrency(totals.invoiceTotal, currency)}</span>
                </div>
                {invoice.tds.enabled && totals.tdsAmount > 0 && (
                  <div className="flex justify-between px-3 py-1.5 text-[#0F4C3A] font-medium">
                    <span>Less: TDS {totals.tdsRate}% ({tdsSectionLabel})</span>
                    <span className="font-finance-medium tabular-nums text-[#0F4C3A]">-{formatCurrency(totals.tdsAmount, currency)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center px-3 py-2.5 bg-[#0F4C3A] text-white">
                  <span className="font-body text-[9px] uppercase tracking-wider font-semibold">Net Payable</span>
                  <span className="font-finance-semibold tabular-nums text-sm text-[#0F4C3A]">{formatCurrency(totals.netPayable, currency)}</span>
                </div>
                </div>
              </div>

            {/* Payment Summary Block */}
            <div className="grid grid-cols-1 sm:grid-cols-12 border-t border-[#13221C] divide-y sm:divide-y-0 sm:divide-x divide-[#13221C] mt-4">
              <div className="sm:col-span-4 p-3">
                <div className="text-[8px] uppercase text-slate-500 font-body font-semibold">Due Date</div>
                <div className="mt-0.5 font-finance-medium tabular-nums text-sm text-[#13221C]">
                  {formatDisplayDate(meta.dueDate) || '—'}
                </div>
              </div>
              <div className="sm:border-l sm:border-slate-300 sm:pl-4 sm:col-span-4 p-3">
                <div className="text-[8px] uppercase text-slate-500 font-body font-semibold">Advance Received</div>
                <div className="mt-0.5 font-finance-medium tabular-nums text-sm text-[#13221C]">
                  {formatCurrency(invoice.advanceReceived || 0, currency)}
                </div>
              </div>
              <div className="sm:border-l sm:border-slate-300 sm:pl-4 sm:col-span-4 p-3">
                <div className="text-[8px] uppercase text-slate-500 font-body font-semibold">Balance Due</div>
                <div className="mt-0.5 font-finance-semibold tabular-nums text-sm text-[#0F4C3A]">
                  {formatCurrency(totals.balanceDue, currency)}
                </div>
              </div>
            </div>

            {/* Bottom Bank / UPI QR & Signatory */}
            <div className="grid grid-cols-1 sm:grid-cols-12 border-t border-[#13221C] divide-y sm:divide-y-0 sm:divide-x divide-[#13221C]">
              <div className="sm:col-span-7 p-3 flex items-start gap-3">
                {showUpiQr && <UpiQrCode upiUri={upiUri} upiId={sender.upiId} size={74} compact />}
                <div className="min-w-0 space-y-1 text-[9.5px]">
                  <div className="font-body text-[8.5px] uppercase tracking-wider text-slate-500">
                    Bank &amp; Settlement Details
                  </div>
                  {showUpiQr && (
                    <div className="font-body text-[#0B3B2E] font-semibold">UPI: {sender.upiId}</div>
                  )}
                  {sender.bankDetails.trim() && (
                    <div className="font-body text-[9px] text-slate-700 whitespace-pre-line leading-snug">
                      {sender.bankDetails}
                    </div>
                  )}
                  {meta.notes.trim() && (
                    <div className="text-[9px] text-slate-500 leading-snug pt-0.5">{meta.notes}</div>
                  )}
                </div>
              </div>

              <div className="sm:col-span-5 p-3 flex flex-col justify-between text-right">
                <div className="font-body text-[8.5px] text-slate-500">
                  For {sender.businessName || 'Authorized Signatory'}
                </div>
                <div className="mt-8 border-t border-dashed border-slate-400 pt-1 text-[9px] font-semibold text-[#13221C]">
                  Authorised Signatory
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between font-body text-[8.5px] text-slate-400">
          {showWatermark && <span>Made with ZyroBill · CA Tax Sheet Template</span>}
          <span>Computer-generated GST invoice</span>
        </div>
      </article>
        </div>
    </div>
  );
}

  // ==========================
  // TEMPLATE 2: MINIMAL STUDIO
  // ==========================
  if (template === 'minimal') {
    return (
      <div className="relative w-full">
        {zoomButtons}
        <div id="invoice-print-root" className="print-invoice-only">
          <article
            id="invoice-print-area"
            className="a4-paper mx-auto p-7 sm:p-10 text-[#13221C]"
            aria-label="Live A4 Invoice Preview — Minimal Studio"
            style={{
              transform: `scale(${scaleValue})`,
              transformOrigin: 'top left',
              width: wrapperWidthPx,
            }}
      >
        <div className="space-y-7">
          {/* Clean Header */}
          <div className="flex items-start justify-between gap-6">
            <div className="flex items-start gap-3.5 min-w-0">
              {sender.logoBase64 && (
                <img
                  src={sender.logoBase64}
                  alt={sender.businessName || 'Logo'}
                  className="h-11 w-11 shrink-0 object-contain rounded"
                />
              )}
              <div>
                <h2 className="font-display text-2xl font-medium tracking-tight text-[#13221C] leading-none">
                  {sender.businessName || 'Your Studio'}
                </h2>
                <div className="mt-2 font-body text-[10px] text-slate-500 space-y-0.5">
                  {sender.email && <div>{sender.email}</div>}
                  {sender.gstin && <div>GSTIN {sender.gstin}</div>}
                  {sender.pan && <div>PAN {sender.pan}</div>}
                </div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="font-body text-[10px] uppercase tracking-[0.22em] text-slate-400">
                {totals.taxMode === 'export' ? 'Export Invoice' : 'Invoice'}
              </div>
              <div className="mt-1 font-body text-lg font-semibold text-[#13221C]">
                {meta.invoiceNumber || 'TXD-2026-001'}
              </div>
              {stamp && (
                <span className={`mt-1.5 inline-block rounded-full border px-2 py-0.5 font-body text-[8.5px] font-display font-bold tracking-widest ${stamp.className}`}>
                  {stamp.label}
                </span>
              )}
            </div>
          </div>

          {/* Minimal Meta Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-slate-200 py-4 text-[11px]">
            <div>
              <div className="font-body text-[9px] uppercase tracking-wider text-slate-400">Billed To</div>
              <div className="mt-1 font-semibold text-[#13221C]">{client.company || client.name || 'Client'}</div>
              {client.gstin && <div className="font-body text-[9.5px] text-slate-500 mt-0.5">{client.gstin}</div>}
            </div>
            <div>
              <div className="font-body text-[9px] uppercase tracking-wider text-slate-400">Issued</div>
              <div className="mt-1 font-body font-medium">{formatDisplayDate(meta.invoiceDate)}</div>
            </div>
            <div>
              <div className="font-body text-[9px] uppercase tracking-wider text-slate-400">Due Date</div>
              <div className="mt-1 font-body font-medium">{formatDisplayDate(meta.dueDate)}</div>
            </div>
              <div className="sm:text-right">
                <div className="font-body text-[9px] uppercase tracking-wider text-slate-400">Amount Due</div>
                <div className="mt-1 font-finance-semibold tabular-nums text-base text-[#0B3B2E]">
                  {formatCurrency(totals.netPayable, currency)}
                </div>
              </div>
          </div>

          {/* Export Banner */}
          {totals.taxMode === 'export' && (
            <div className="text-[10.5px] text-[#0F4C3A] font-medium border-l-2 border-[#0F4C3A] pl-3">
              Zero-rated export of services under LUT {meta.lutNumber ? `(${meta.lutNumber})` : ''} without payment of IGST.
            </div>
          )}

          {/* Hairline Items Table */}
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-slate-300 font-body text-[9.5px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 text-left font-medium">Description</th>
                <th className="py-2.5 text-center w-20 font-medium">SAC</th>
                <th className="py-2.5 text-right w-14 font-medium">Qty</th>
                <th className="py-2.5 text-right w-24 font-medium">Rate</th>
                <th className="py-2.5 text-right w-28 font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[11.5px]">
              {totals.lineItems.map((item) => (
                <tr key={item.id}>
                  <td className="py-3.5 pr-3 align-top">
                    <div className="font-medium text-[#13221C]">
                      {item.description || <span className="italic text-slate-400">Service description</span>}
                    </div>
                    <div className="font-body text-[9px] text-slate-400 mt-0.5">
                      GST {item.effectiveGstRate}%
                    </div>
                  </td>
                  <td className="py-3.5 text-center font-tech tabular-nums text-[10px] text-slate-500 align-top">
                    {item.hsnSac || '—'}
                  </td>
                  <td className="py-3.5 text-right font-finance-medium tabular-nums text-slate-600 align-top">
                    {formatIndianNumber(item.quantity, Number.isInteger(item.quantity) ? 0 : 2)}
                  </td>
                  <td className="py-3.5 text-right font-finance-medium tabular-nums text-slate-600 align-top">
                    {formatIndianNumber(item.rate)}
                  </td>
                  <td className="py-3.5 text-right font-finance-semibold tabular-nums text-[#13221C] align-top">
                    {formatIndianNumber(item.taxableAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Bottom Split */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-8 pt-2 items-start border-t border-slate-200">
            <div className="sm:col-span-7 space-y-4">
              <div>
                <div className="font-body text-[9px] uppercase tracking-wider text-slate-400">In Words</div>
                <p className="mt-1 text-[11px] font-medium text-slate-800">{netPayableWords}</p>
              </div>
              {(showUpiQr || sender.bankDetails.trim()) && (
                <div className="flex items-start gap-3.5">
                  {showUpiQr && <UpiQrCode upiUri={upiUri} upiId={sender.upiId} size={78} compact />}
                  <div className="space-y-1 text-[10.5px]">
                    {showUpiQr && (
                      <div className="font-body text-[#0B3B2E] font-semibold">UPI: {sender.upiId}</div>
                    )}
                    {sender.bankDetails.trim() && (
                      <div className="font-body text-[9.5px] text-slate-500 whitespace-pre-line leading-relaxed">
                        {sender.bankDetails}
                      </div>
                    )}
                  </div>
                </div>
              )}
              {meta.notes.trim() && (
                <p className="text-[10.5px] text-slate-500 leading-relaxed">{meta.notes}</p>
              )}
            </div>

            <div className="sm:col-span-5 space-y-2 text-[11.5px]">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-finance-medium tabular-nums text-[#13221C]">{formatCurrency(totals.subtotal, currency)}</span>
              </div>
              {totals.taxMode === 'intra' ? (
                <>
                  <div className="flex justify-between text-slate-500">
                    <span>CGST</span>
                    <span className="font-finance-medium tabular-nums">{formatCurrency(totals.totalCgst, currency)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>SGST</span>
                    <span className="font-finance-medium tabular-nums">{formatCurrency(totals.totalSgst, currency)}</span>
                  </div>
                </>
              ) : totals.taxMode === 'inter' ? (
                <div className="flex justify-between text-slate-500">
                  <span>IGST</span>
                  <span className="font-finance-medium tabular-nums">{formatCurrency(totals.totalIgst, currency)}</span>
                </div>
              ) : (
                <div className="flex justify-between text-[#0F4C3A]">
                  <span>Export LUT (0%)</span>
                  <span className="font-finance-medium tabular-nums text-[#0F4C3A]">{formatCurrency(0, currency)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold">
                <span>Invoice Total</span>
                <span className="font-finance-semibold tabular-nums">{formatCurrency(totals.invoiceTotal, currency)}</span>
              </div>
              {invoice.tds.enabled && totals.tdsAmount > 0 && (
                <div className="flex justify-between text-[#0F4C3A] font-medium">
                  <span>Less: TDS {totals.tdsRate}% ({tdsSectionLabel})</span>
                  <span className="font-finance-medium tabular-nums text-[#0F4C3A]">-{formatCurrency(totals.tdsAmount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline border-t-2 border-[#13221C] pt-3 mt-2">
                <span className="font-body text-[10px] uppercase tracking-wider font-semibold text-slate-600">
                  Net Payable
                </span>
                <span className="font-finance-semibold tabular-nums text-xl text-[#0B3B2E]">
                  {formatCurrency(totals.netPayable, currency)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Payment Summary Block */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-12 gap-4 border-t border-slate-200 pt-4">
          <div className="sm:col-span-4">
            <div className="text-[8px] uppercase text-slate-500 font-body font-semibold">Due Date</div>
            <div className="mt-0.5 font-finance-medium tabular-nums text-sm text-[#13221C]">
              {formatDisplayDate(meta.dueDate) || '—'}
            </div>
          </div>
          <div className="sm:border-l sm:border-slate-200 sm:pl-4 sm:col-span-4">
            <div className="text-[8px] uppercase text-slate-500 font-body font-semibold">Advance Received</div>
            <div className="mt-0.5 font-finance-medium tabular-nums text-sm text-[#13221C]">
              {formatCurrency(invoice.advanceReceived || 0, currency)}
            </div>
          </div>
          <div className="sm:border-l sm:border-slate-200 sm:pl-4 sm:col-span-4">
            <div className="text-[8px] uppercase text-slate-500 font-body font-semibold">Balance Due</div>
            <div className="mt-0.5 font-finance-semibold tabular-nums text-sm text-[#0F4C3A]">
              {formatCurrency(totals.balanceDue, currency)}
            </div>
          </div>
        </div>

        <div className="mt-8 pt-4 border-t border-slate-100 flex items-center justify-between text-[9.5px] text-slate-400">
          <span>{sender.businessName || 'Your Studio'} · {sender.state || 'India'}</span>
          {showWatermark && <span className="font-body">Made with ZyroBill</span>}
        </div>
      </article>
        </div>
    </div>
  );
}

  // ===========================
  // TEMPLATE 1: CLASSIC LEDGER
  // ===========================
  return (
    <div className="relative w-full">
      {zoomButtons}
      <div id="invoice-print-root" className="print-invoice-only">
          <article
            id="invoice-print-area"
            className="a4-paper mx-auto p-6 sm:p-8 text-[#13221C]"
            aria-label="Live A4 Invoice Preview — Classic Ledger"
            style={{
              transform: `scale(${scaleValue})`,
              transformOrigin: 'top left',
              width: wrapperWidthPx,
            }}
    >
      {/* Top Body */}
      <div className="space-y-5">
        {/* Header: Brand & Invoice Meta */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b-2 border-[#0F4C3A] pb-4">
          <div className="flex items-start gap-3.5 min-w-0">
            {sender.logoBase64 && (
              <div className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 bg-white p-1 flex items-center justify-center overflow-hidden">
                <img
                  src={sender.logoBase64}
                  alt={sender.businessName || 'Business logo'}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="font-display text-[1.6rem] font-semibold tracking-tight text-[#13221C] leading-tight">
                {sender.businessName || 'Your Business Name'}
              </h2>
              {sender.address && (
                <p className="mt-1 text-[10.5px] leading-relaxed text-slate-600 whitespace-pre-line max-w-xs">
                  {sender.address}
                </p>
              )}
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-slate-500">
                {sender.email && <span>{sender.email}</span>}
                {sender.phone && <span>{sender.phone}</span>}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 font-body text-[9.5px] font-medium text-[#13221C]">
                {sender.gstin && (
                  <span>
                    <strong className="text-slate-500 font-body">GSTIN:</strong> <span className="font-tech tabular-nums">{sender.gstin}</span>
                  </span>
                )}
                {sender.pan && (
                  <span>
                    <strong className="text-slate-500 font-body">PAN:</strong> <span className="font-tech tabular-nums">{sender.pan}</span>
                  </span>
                )}
                {sender.state && (
                  <span>
                    <strong className="text-slate-500 font-body">State:</strong> {sender.state}
                    {senderStateCode ? ` (${senderStateCode})` : ''}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="sm:text-right shrink-0">
            <div className="flex sm:justify-end items-center gap-2">
              {stamp && (
                <span className={`rounded border px-1.5 py-0.5 font-body text-[8.5px] font-display font-bold tracking-widest ${stamp.className}`}>
                  {stamp.label}
                </span>
              )}
              <div className="inline-flex items-center rounded bg-[#0F4C3A] px-3 py-1 font-body text-[10px] font-display font-bold tracking-widest uppercase text-white">
                {totals.taxMode === 'export' ? 'Export Invoice' : 'Tax Invoice'}
              </div>
            </div>
            <div className="mt-2 font-tech tabular-nums text-base text-[#0B3B2E] tracking-tight">
              #{meta.invoiceNumber || 'TXD-2026-001'}
            </div>

            <dl className="mt-2 grid grid-cols-2 sm:grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-[10px] sm:justify-end">
              <dt className="text-slate-500 font-medium">Invoice Date:</dt>
              <dd className="font-body font-semibold text-[#13221C]">{formatDisplayDate(meta.invoiceDate)}</dd>
              <dt className="text-slate-500 font-medium">Due Date:</dt>
              <dd className="font-body font-semibold text-[#13221C]">{formatDisplayDate(meta.dueDate)}</dd>
              {meta.paymentTerms && (
                <>
                  <dt className="text-slate-500 font-medium">Terms:</dt>
                  <dd className="font-medium text-slate-800">{meta.paymentTerms}</dd>
                </>
              )}
              {totals.taxMode === 'export' && meta.lutNumber && (
                <>
                  <dt className="text-slate-500 font-medium">LUT ARN:</dt>
                  <dd className="font-body font-semibold text-[#0F4C3A]">{meta.lutNumber}</dd>
                </>
              )}
            </dl>
          </div>
        </div>

        {/* Bill To & Place of Supply Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-md border border-slate-200 bg-[#FFFFFF] print:bg-white p-3.5">
          <div className="sm:col-span-2 min-w-0">
            <div className="font-body text-[9px] font-semibold uppercase tracking-widest text-slate-500">
              Bill To
            </div>
            <div className="mt-1 text-sm font-display font-bold text-[#13221C]">
              {client.company || client.name || 'Client Name / Company'}
            </div>
            {client.company && client.name && (
              <div className="text-[10.5px] font-medium text-slate-700">Attn: {client.name}</div>
            )}
            {client.address && (
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-600 whitespace-pre-line">
                {client.address}
              </p>
            )}
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-body text-[9.5px] text-slate-700">
{client.gstin && (
                  <span>
                    <strong className="font-body text-slate-500">
                      {client.country === 'Outside India' ? 'Tax ID:' : 'GSTIN:'}
                    </strong>{' '}
                    <span className="font-tech tabular-nums">{client.gstin}</span>
                  </span>
                )}
                <span>
                  <strong className="font-body text-slate-500">Country:</strong>{' '}
                  {client.country === 'Outside India' ? client.countryName || 'Outside India' : 'India'}
                </span>
            </div>
          </div>

          <div className="sm:border-l sm:border-slate-200 sm:pl-4 flex flex-col justify-between gap-2">
            <div>
              <div className="font-body text-[9px] font-semibold uppercase tracking-widest text-slate-500">
                Place of Supply
              </div>
              <div className="mt-1 text-xs font-display font-bold text-[#13221C]">
                {totals.taxMode === 'export'
                  ? client.countryName || 'Outside India'
                  : client.state
                    ? `${client.state}${clientStateCode ? ` (${clientStateCode})` : ''}`
                    : '—'}
              </div>
              <div
                className={`mt-1.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-body text-[9px] font-semibold border ${
                  totals.taxMode === 'export'
                    ? 'border-[#0F4C3A]/30 bg-[#E6F2EC] text-[#0F4C3A]'
                    : 'border-[#0F4C3A]/25 bg-[#CFE5DA] text-[#0B3B2E]'
                }`}
              >
                {totals.taxMode === 'export' ? (
                  <>
                    <Globe2 className="h-2.5 w-2.5" />
                    Export · 0% LUT
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-2.5 w-2.5" />
                    {totals.taxMode === 'intra' ? 'CGST + SGST' : 'IGST'}
                  </>
                )}
              </div>
            </div>
            <div className="font-body text-[9.5px] text-slate-500">
              Currency: <strong className="text-[#13221C]">{currency}</strong>
            </div>
          </div>
        </div>

        {/* Export LUT Declaration Banner */}
        {totals.taxMode === 'export' && (
          <div className="rounded border border-[#0F4C3A]/30 bg-[#E6F2EC] print:bg-white px-3 py-1.5 text-[10px] font-medium text-[#0B3B2E]">
            Supply meant for export under Letter of Undertaking (LUT)
            {meta.lutNumber ? ` (${meta.lutNumber})` : ''} without payment of integrated tax (IGST).
          </div>
        )}

        {/* Line Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-[#0B3B2E] text-[#FFFFFF] font-body text-[9.5px] uppercase tracking-wider">
                <th className="py-2 pl-3 pr-2 font-semibold w-8">#</th>
                <th className="py-2 px-2 font-semibold">Description</th>
                <th className="py-2 px-2 font-semibold w-20 text-center">HSN/SAC</th>
                <th className="py-2 px-2 font-semibold w-14 text-right">Qty</th>
                <th className="py-2 px-2 font-semibold w-24 text-right">Rate</th>
                <th className="py-2 px-2 font-semibold w-16 text-right">GST</th>
                <th className="py-2 pl-2 pr-3 font-semibold w-28 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-[10.5px]">
              {totals.lineItems.map((item, idx) => (
                <tr key={item.id} className={idx % 2 === 1 ? 'bg-slate-50/50 print:bg-white' : 'bg-white'}>
                  <td className="py-2.5 pl-3 pr-2 text-slate-400 font-body text-[9.5px] align-top">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-2 align-top font-medium text-[#13221C] leading-snug">
                    {item.description || (
                      <span className="italic text-slate-400">Service description...</span>
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-center font-tech tabular-nums text-[10px] text-slate-600 align-top">
                    {item.hsnSac || '—'}
                  </td>
                  <td className="py-2.5 px-2 text-right font-finance-medium tabular-nums text-slate-700 align-top">
                    {formatIndianNumber(item.quantity, Number.isInteger(item.quantity) ? 0 : 2)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-finance-medium tabular-nums text-slate-700 align-top">
                    {formatIndianNumber(item.rate)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-finance-medium tabular-nums text-slate-600 align-top">
                    {item.effectiveGstRate}%
                  </td>
                  <td className="py-2.5 pl-2 pr-3 text-right font-finance-semibold tabular-nums text-[#13221C] align-top">
                    {formatIndianNumber(item.taxableAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals & Payment Section */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 pt-1 items-start">
          {/* Left: Amount in Words + UPI QR + Bank Details */}
          <div className="sm:col-span-7 space-y-3.5">
            <div className="rounded border border-slate-200 bg-[#FFFFFF] print:bg-white px-3 py-2.5">
              <div className="font-body text-[8.5px] font-semibold uppercase tracking-widest text-slate-500">
                Net Payable Amount in Words
              </div>
              <p className="mt-0.5 text-[11px] font-semibold text-[#13221C] leading-snug">
                {netPayableWords}
              </p>
            </div>

            {(showUpiQr || sender.bankDetails.trim()) && (
              <div className="flex flex-row items-start gap-3 rounded border border-slate-200 p-3 bg-white">
                {showUpiQr && (
                  <div className="shrink-0">
                    <UpiQrCode upiUri={upiUri} upiId={sender.upiId} size={82} />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="font-body text-[8.5px] font-semibold uppercase tracking-widest text-slate-500">
                    Payment Details
                  </div>
                  {showUpiQr && (
                    <div className="text-[10.5px] text-[#13221C]">
                      <span className="text-slate-500">UPI ID: </span>
                      <span className="font-body font-semibold text-[#0B3B2E]">{sender.upiId}</span>
                      <div className="text-[9.5px] text-slate-500 mt-0.5">
                        Pre-filled for exact net payable ({formatCurrency(totals.netPayable, currency)}).
                      </div>
                    </div>
                  )}
                  {sender.bankDetails.trim() && (
                    <div className="pt-1 border-t border-slate-100 font-body text-[9.5px] leading-relaxed text-slate-700 whitespace-pre-line">
                      {sender.bankDetails}
                    </div>
                  )}
                </div>
              </div>
            )}

            {meta.notes.trim() && (
              <div>
                <div className="font-body text-[8.5px] font-semibold uppercase tracking-widest text-slate-500">
                  Notes
                </div>
                <p className="mt-0.5 text-[10px] leading-relaxed text-slate-600 whitespace-pre-line">
                  {meta.notes}
                </p>
              </div>
            )}
          </div>

          {/* Right: Financial Summary Box */}
          <div className="sm:col-span-5">
            <div className="rounded border border-slate-300 overflow-hidden bg-white">
              <div className="divide-y divide-slate-100 text-[10.5px]">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-slate-600 font-medium">Subtotal (Taxable)</span>
                  <span className="font-finance-medium tabular-nums text-[#13221C]">
                    {formatCurrency(totals.subtotal, currency)}
                  </span>
                </div>

                {totals.taxMode === 'intra' ? (
                  <>
                    <div className="flex items-center justify-between px-3 py-1.5 bg-slate-50/50 print:bg-white">
                      <span className="text-slate-600">CGST</span>
                      <span className="font-body text-slate-800">
                        {formatCurrency(totals.totalCgst, currency)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-3 py-1.5 bg-slate-50/50 print:bg-white">
                      <span className="text-slate-600">SGST</span>
                      <span className="font-body text-slate-800">
                        {formatCurrency(totals.totalSgst, currency)}
                      </span>
                    </div>
                  </>
                ) : totals.taxMode === 'inter' ? (
                  <div className="flex items-center justify-between px-3 py-1.5 bg-slate-50/50 print:bg-white">
                    <span className="text-slate-600">IGST</span>
                    <span className="font-finance-medium tabular-nums text-slate-800">
                      {formatCurrency(totals.totalIgst, currency)}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between px-3 py-1.5 bg-[#E6F2EC]/60 print:bg-white">
                    <span className="text-[#0F4C3A]">GST (Export LUT 0%)</span>
                    <span className="font-finance-medium tabular-nums text-[#0F4C3A]">
                      {formatCurrency(0, currency)}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between px-3 py-2 bg-slate-50 print:bg-white border-t border-slate-200">
                  <span className="font-semibold text-[#13221C]">Total Invoice Value</span>
                  <span className="font-finance-semibold tabular-nums text-[#13221C]">
                    {formatCurrency(totals.invoiceTotal, currency)}
                  </span>
                </div>

                {invoice.tds.enabled && totals.tdsAmount > 0 && (
                  <div className="flex items-center justify-between px-3 py-2 bg-[#E6F2EC] print:bg-white">
                    <div>
                      <span className="font-semibold text-[#0B3B2E]">
                        Less: TDS @ {totals.tdsRate}%
                      </span>
                      <span className="block text-[8.5px] text-[#0F4C3A]">
                        ({tdsSectionLabel} on taxable value)
                      </span>
                    </div>
                    <span className="font-finance-medium tabular-nums text-[#0F4C3A]">
                      -{formatCurrency(totals.tdsAmount, currency)}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between bg-[#0B3B2E] px-3.5 py-3 text-white">
                <div>
                  <div className="font-body text-[9px] font-semibold uppercase tracking-widest text-[#D6ECE1]">
                    Net Payable
                  </div>
                  <div className="text-[8.5px] text-slate-400">
                    {invoice.tds.enabled && totals.tdsAmount > 0
                      ? 'After TDS deduction'
                      : 'Inclusive of taxes'}
                  </div>
                </div>
                <div className="font-finance-semibold tabular-nums text-[1.08rem] text-white">
                  {formatCurrency(totals.netPayable, currency)}
                </div>
              </div>
              </div>

            {/* Payment Summary Block */}
            <div className="mt-4 rounded border border-slate-200 overflow-hidden">
              <div className="bg-slate-100 print:bg-white border-b border-slate-200 px-2.5 py-1 font-body text-[8.5px] font-semibold uppercase tracking-wider text-slate-600">
                Payment Summary
              </div>
              <div className="divide-y divide-slate-100 p-3 text-[9.5px]">
                <div className="flex justify-between py-1">
                  <span className="text-slate-600">Due Date</span>
                  <span className="font-finance-medium tabular-nums text-sm text-[#13221C]">
                    {formatDisplayDate(meta.dueDate) || '—'}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-600">Advance Received</span>
                  <span className="font-finance-medium tabular-nums text-sm text-[#13221C]">
                    {formatCurrency(invoice.advanceReceived || 0, currency)}
                  </span>
                </div>
                <div className="flex justify-between py-1 bg-[#0F4C3A]/10">
                  <span className="text-slate-600 font-medium">Balance Due</span>
                  <span className="font-finance-medium tabular-nums text-sm text-[#0F4C3A]">
                    {formatCurrency(totals.balanceDue, currency)}
                  </span>
                </div>
              </div>
            </div>

            {/* Compact GST Slab Breakdown */}
            {totals.slabBreakdown.some((s) => s.rate > 0) && (
              <div className="mt-3 rounded border border-slate-200 overflow-hidden">
                <div className="bg-slate-100 print:bg-white border-b border-slate-200 px-2.5 py-1 font-body text-[8.5px] font-semibold uppercase tracking-wider text-slate-600">
                  GST Tax Summary
                </div>
                <table className="w-full text-[9px] font-body">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1 px-2 text-left font-medium">Rate</th>
                      <th className="py-1 px-2 text-right font-medium">Taxable</th>
                      {totals.taxMode === 'intra' ? (
                        <>
                          <th className="py-1 px-1.5 text-right font-medium">CGST</th>
                          <th className="py-1 px-2 text-right font-medium">SGST</th>
                        </>
                      ) : (
                        <th className="py-1 px-2 text-right font-medium">IGST</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {totals.slabBreakdown
                      .filter((s) => s.rate > 0)
                      .map((slab) => (
                        <tr key={slab.rate}>
                          <td className="py-1 px-2 font-semibold text-[#13221C] tabular-nums">{slab.rate}%</td>
                          <td className="py-1 px-2 text-right font-finance-medium tabular-nums text-slate-700">
                            {formatNumber(slab.taxableAmount)}
                          </td>
                          {totals.taxMode === 'intra' ? (
                            <>
                              <td className="py-1 px-1.5 text-right font-finance-medium tabular-nums text-slate-600">
                                {formatNumber(slab.cgstAmount)}
                              </td>
                              <td className="py-1 px-2 text-right font-finance-medium tabular-nums text-slate-600">
                                {formatNumber(slab.sgstAmount)}
                              </td>
                            </>
                          ) : (
                            <td className="py-1 px-2 text-right font-finance-medium tabular-nums text-slate-600">
                              {formatNumber(slab.igstAmount)}
                            </td>
                          )}
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Signature & Subtle Watermark Footer */}
      <div className="mt-8 pt-4 border-t border-slate-200 flex items-end justify-between gap-4">
        <div className="text-[9.5px] text-slate-400 leading-relaxed">
          <div className="font-display text-[11px] font-semibold text-slate-600">
            {showWatermark && 'Made with ZyroBill'}
          </div>
          <div>Computer-generated GST invoice · No physical signature required</div>
        </div>

        <div className="text-right shrink-0">
          <div className="h-9 w-40 border-b border-dashed border-slate-300 ml-auto" />
          <div className="mt-1 text-[10px] font-semibold text-[#13221C]">
            For {sender.businessName || 'Authorized Signatory'}
          </div>
          <div className="text-[9px] text-slate-400">Authorized Signatory</div>
        </div>
        </div>
      </article>
      </div>
    </div>
  );
}
