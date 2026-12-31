import { useState, type ChangeEvent } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Globe,
  Hash,
  ImagePlus,
  Plus,
  QrCode,
  Sparkles,
  Trash2,
  User,
  Wallet,
} from 'lucide-react';
import {
  COMMON_SAC_CODES,
  CURRENCIES,
  GST_RATES,
  INDIAN_STATES,
  TDS_PRESETS,
} from '../data/indiaTaxData';
import type {
  CurrencyCode,
  GstRate,
  InvoiceData,
  InvoiceTotals,
  LineItem,
  TdsSection,
} from '../types/invoice';
import { formatCurrency } from '../utils/formatters';

interface InvoiceFormProps {
  invoice: InvoiceData;
  totals: InvoiceTotals;
  onChange: (updater: (prev: InvoiceData) => InvoiceData) => void;
  onNotify: (text: string, tone?: 'success' | 'info' | 'tax' | 'amber') => void;
  onStateOrCountryChange: (nextInvoice: InvoiceData) => void;
}

export function InvoiceForm({
  invoice,
  totals,
  onChange,
  onNotify,
  onStateOrCountryChange,
}: InvoiceFormProps) {
  const [openSacRowId, setOpenSacRowId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const toggleSection = (key: string) => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const updateSender = (field: keyof InvoiceData['sender'], value: string) => {
    onChange((prev) => {
      const next = {
        ...prev,
        sender: { ...prev.sender, [field]: value },
        updatedAt: new Date().toISOString(),
      };
      if (field === 'state' && value !== prev.sender.state) {
        onStateOrCountryChange(next);
      }
      return next;
    });
  };

  const updateClient = (field: keyof InvoiceData['client'], value: string) => {
    onChange((prev) => {
      const next = {
        ...prev,
        client: { ...prev.client, [field]: value },
        updatedAt: new Date().toISOString(),
      };
      if ((field === 'state' && value !== prev.client.state) || (field === 'country' && value !== prev.client.country)) {
        onStateOrCountryChange(next);
      }
      return next;
    });
  };

  const updateMeta = (field: keyof InvoiceData['meta'], value: string) => {
    onChange((prev) => ({
      ...prev,
      ...(field === 'dueDate' ? { dueDate: value } : {}),
      meta: { ...prev.meta, [field]: value },
      updatedAt: new Date().toISOString(),
    }));
  };

  const updateLineItem = (id: string, field: keyof LineItem, value: string | number) => {
    onChange((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const addLineItem = () => {
    const newItem: LineItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      description: '',
      hsnSac: '998314',
      quantity: 1,
      rate: 0,
      gstRate: 18,
    };
    onChange((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
      updatedAt: new Date().toISOString(),
    }));
  };

  const removeLineItem = (id: string) => {
    onChange((prev) => {
      if (prev.items.length <= 1) {
        return {
          ...prev,
          items: [{ ...prev.items[0], description: '', quantity: 1, rate: 0 }],
          updatedAt: new Date().toISOString(),
        };
      }
      return {
        ...prev,
        items: prev.items.filter((item) => item.id !== id),
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const duplicateLineItem = (item: LineItem) => {
    const copy: LineItem = {
      ...item,
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    onChange((prev) => ({
      ...prev,
      items: [...prev.items, copy],
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleLogoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Please upload a PNG, JPG, SVG, or WebP image.', 'info');
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      onNotify('Logo should be under 1.5 MB to fit reliably in your invoice data.', 'amber');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateSender('logoBase64', reader.result);
        onNotify('Logo added to invoice', 'success');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleTdsPreset = (section: TdsSection, rate: number) => {
    onChange((prev) => ({
      ...prev,
      tds: { enabled: true, section, rate },
      updatedAt: new Date().toISOString(),
    }));
    onNotify(`TDS updated to ${rate}% (${section === '194J' ? 'Sec 194J' : 'Sec 194C'})`, 'amber');
  };

  const taxBadge =
    totals.taxMode === 'export'
      ? { label: 'Export · 0% LUT', className: 'bg-[#E6F2EC] text-[#0F4C3A] border-[#0F4C3A]/25' }
      : totals.taxMode === 'intra'
        ? { label: 'CGST + SGST', className: 'bg-[#CFE5DA] text-[#0B3B2E] border-[#0F4C3A]/20' }
        : { label: 'IGST (Inter-state)', className: 'bg-[#CFE5DA] text-[#0B3B2E] border-[#0F4C3A]/20' };

  return (
    <div className="invoice-form readable-dense-ui space-y-3.5">
      {/* 1. Sender Profile Accordion */}
      <section className="surface-card card-pop rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => toggleSection('sender')}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#FFFFFF] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0B3B2E] text-[#FFFFFF]">
              <Building2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[13.5px] font-display font-bold text-[#13221C]">Sender Details</h2>
              <p className="truncate text-[11px] text-slate-500">
                {invoice.sender.businessName || 'Your studio / name'}
                {invoice.sender.state ? ` · ${invoice.sender.state}` : ''}
              </p>
            </div>
          </div>
          {collapsed.sender ? (
            <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
          ) : (
            <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" />
          )}
        </button>

        {!collapsed.sender && (
          <div className="border-t border-[#C8D6CE] px-4 py-4 space-y-3.5">
            {/* Logo Upload */}
            <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-[#FFFFFF] p-3">
              {invoice.sender.logoBase64 ? (
                <div className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 bg-white p-1 flex items-center justify-center overflow-hidden">
                  <img
                    src={invoice.sender.logoBase64}
                    alt="Business logo"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400">
                  <ImagePlus className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#13221C]">Business Logo (Optional)</p>
                <p className="text-[10.5px] text-slate-500">PNG, JPG, or SVG · Max 1.5 MB · Local only</p>
                <div className="mt-1.5 flex items-center gap-2.5">
                  <label
                    htmlFor="logo-upload"
                    className="btn-press inline-flex items-center rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {invoice.sender.logoBase64 ? 'Change' : 'Upload Logo'}
                  </label>
                  <input id="logo-upload" type="file" accept="image/*" onChange={handleLogoUpload} className="sr-only" />
                  {invoice.sender.logoBase64 && (
                    <button
                      type="button"
                      onClick={() => updateSender('logoBase64', '')}
                      className="text-[11px] font-medium text-[#0F4C3A] hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="sender-name" className="td-label">Business / Freelancer Name</label>
                <input
                  id="sender-name"
                  type="text"
                  value={invoice.sender.businessName}
                  onChange={(e) => updateSender('businessName', e.target.value)}
                  placeholder="e.g., Arjun Mehta Studio"
                  className="td-input"
                />
              </div>
              <div>
                <label htmlFor="sender-gstin" className="td-label">GSTIN (Optional)</label>
                <input
                  id="sender-gstin"
                  type="text"
                  value={invoice.sender.gstin}
                  onChange={(e) => updateSender('gstin', e.target.value.toUpperCase())}
                  placeholder="29ABCDE1234F1Z5"
                  maxLength={15}
                  className="td-input td-input-mono uppercase"
                />
              </div>
              <div>
                <label htmlFor="sender-pan" className="td-label">PAN</label>
                <input
                  id="sender-pan"
                  type="text"
                  value={invoice.sender.pan}
                  onChange={(e) => updateSender('pan', e.target.value.toUpperCase())}
                  placeholder="ABCDE1234F"
                  maxLength={10}
                  className="td-input td-input-mono uppercase"
                />
              </div>
              <div>
                <label htmlFor="sender-state" className="td-label">Your State / UT</label>
                <select
                  id="sender-state"
                  value={invoice.sender.state}
                  onChange={(e) => updateSender('state', e.target.value)}
                  className="td-input"
                >
                  <option value="">Select state...</option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s.code} value={s.name}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="sender-email" className="td-label">Email</label>
                <input
                  id="sender-email"
                  type="email"
                  value={invoice.sender.email}
                  onChange={(e) => updateSender('email', e.target.value)}
                  placeholder="billing@studio.in"
                  className="td-input"
                />
              </div>
              <div>
                <label htmlFor="sender-phone" className="td-label">Phone</label>
                <input
                  id="sender-phone"
                  type="tel"
                  value={invoice.sender.phone}
                  onChange={(e) => updateSender('phone', e.target.value)}
                  placeholder="+91 98765 43210"
                  className="td-input"
                />
              </div>
              <div>
                <label htmlFor="invoice-currency" className="td-label">Currency</label>
                <select
                  id="invoice-currency"
                  value={invoice.meta.currency}
                  onChange={(e) => updateMeta('currency', e.target.value as CurrencyCode)}
                  className="td-input"
                >
                  {Object.values(CURRENCIES).map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} ({c.symbol}) — {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="sender-address" className="td-label">Address</label>
                <textarea
                  id="sender-address"
                  rows={2}
                  value={invoice.sender.address}
                  onChange={(e) => updateSender('address', e.target.value)}
                  placeholder="Street, Area, City, PIN"
                  className="td-input resize-none"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 2. Client Details Accordion */}
      <section className="surface-card card-pop rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => toggleSection('client')}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#FFFFFF] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#CFE5DA] text-[#0B3B2E]">
              <User className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[13.5px] font-display font-bold text-[#13221C]">Client Details</h2>
              <p className="truncate text-[11px] text-slate-500">
                {invoice.client.company || invoice.client.name || 'Add bill-to client'}
                {invoice.client.country === 'Outside India'
                  ? ' · Export LUT'
                  : invoice.client.state
                    ? ` · ${invoice.client.state}`
                    : ''}
              </p>
            </div>
          </div>
          {collapsed.client ? (
            <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
          ) : (
            <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" />
          )}
        </button>

        {!collapsed.client && (
          <div className="border-t border-[#C8D6CE] px-4 py-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Country Toggle */}
            <div className="sm:col-span-2">
              <span className="td-label">Client Location</span>
              <div className="grid grid-cols-2 gap-2">
                {(['India', 'Outside India'] as const).map((loc) => {
                  const active = invoice.client.country === loc;
                  return (
                    <button
                      key={loc}
                      type="button"
                      id={`client-country-${loc === 'India' ? 'india' : 'outside'}`}
                      onClick={() => updateClient('country', loc)}
                      className={`btn-press flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                        active
                          ? loc === 'Outside India'
                            ? 'border-[#0F4C3A] bg-[#E6F2EC] text-[#0B3B2E] shadow-xs'
                            : 'border-[#0F4C3A] bg-[#CFE5DA] text-[#0B3B2E] shadow-xs'
                          : 'border-[#C8D6CE] bg-white text-slate-600 hover:bg-[#FFFFFF]'
                      }`}
                    >
                      {loc === 'Outside India' ? <Globe className="h-3.5 w-3.5" /> : <Building2 className="h-3.5 w-3.5" />}
                      {loc}
                      {loc === 'Outside India' && (
                        <span className="rounded bg-[#0F4C3A]/15 px-1 py-0.5 font-body text-[9px] font-display font-bold text-[#0B3B2E]">
                          0%
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="client-name" className="td-label">Contact Name</label>
              <input
                id="client-name"
                type="text"
                value={invoice.client.name}
                onChange={(e) => updateClient('name', e.target.value)}
                placeholder="e.g., Priya Nair"
                className="td-input"
              />
            </div>
            <div>
              <label htmlFor="client-company" className="td-label">Company / Organization</label>
              <input
                id="client-company"
                type="text"
                value={invoice.client.company}
                onChange={(e) => updateClient('company', e.target.value)}
                placeholder="e.g., NovaStack Pvt Ltd"
                className="td-input"
              />
            </div>
            <div>
              <label htmlFor="client-phone" className="td-label">Client WhatsApp / Phone (Optional)</label>
              <input
                id="client-phone"
                type="tel"
                value={invoice.client.phone}
                onChange={(e) => updateClient('phone', e.target.value)}
                placeholder="+91 98765 43210"
                autoComplete="tel"
                className="td-input"
              />
              <p className="mt-1 text-xs text-slate-500">Include country code for a direct WhatsApp link.</p>
            </div>

            {invoice.client.country === 'India' ? (
              <>
                <div>
                  <label htmlFor="client-state" className="td-label">Client State / UT</label>
                  <select
                    id="client-state"
                    value={invoice.client.state}
                    onChange={(e) => updateClient('state', e.target.value)}
                    className="td-input"
                  >
                    <option value="">Select state...</option>
                    {INDIAN_STATES.map((s) => (
                      <option key={s.code} value={s.name}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="client-gstin" className="td-label">Client GSTIN (Optional)</label>
                  <input
                    id="client-gstin"
                    type="text"
                    value={invoice.client.gstin}
                    onChange={(e) => updateClient('gstin', e.target.value.toUpperCase())}
                    placeholder="27AABCN9876K1Z2"
                    maxLength={15}
                    className="td-input td-input-mono uppercase"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label htmlFor="client-country-name" className="td-label">Country Name</label>
                  <input
                    id="client-country-name"
                    type="text"
                    value={invoice.client.countryName}
                    onChange={(e) => updateClient('countryName', e.target.value)}
                    placeholder="United States / UK"
                    className="td-input"
                  />
                </div>
                <div>
                  <label htmlFor="client-tax-id" className="td-label">Tax ID / VAT (Optional)</label>
                  <input
                    id="client-tax-id"
                    type="text"
                    value={invoice.client.gstin}
                    onChange={(e) => updateClient('gstin', e.target.value)}
                    placeholder="EIN / VAT ID"
                    className="td-input td-input-mono"
                  />
                </div>
                <div className="sm:col-span-2 rounded-xl border border-[#0F4C3A]/25 bg-[#E6F2EC] p-3">
                  <label htmlFor="lut-number" className="td-label text-[#0B3B2E]">
                    LUT Number / ARN (Export Declaration)
                  </label>
                  <input
                    id="lut-number"
                    type="text"
                    value={invoice.meta.lutNumber}
                    onChange={(e) => updateMeta('lutNumber', e.target.value)}
                    placeholder="e.g., AD290326012345X (FY 2026-27)"
                    className="td-input td-input-mono bg-white"
                  />
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <label htmlFor="client-address" className="td-label">Billing Address</label>
              <textarea
                id="client-address"
                rows={2}
                value={invoice.client.address}
                onChange={(e) => updateClient('address', e.target.value)}
                placeholder="Building, Street, City, State / ZIP"
                className="td-input resize-none"
              />
            </div>

            <div>
              <label htmlFor="invoice-date" className="td-label">Invoice Date</label>
              <input
                id="invoice-date"
                type="date"
                value={invoice.meta.invoiceDate}
                onChange={(e) => updateMeta('invoiceDate', e.target.value)}
                className="td-input"
              />
            </div>
            <div>
              <label htmlFor="due-date" className="td-label">Due Date</label>
              <input
                id="due-date"
                type="date"
                value={invoice.meta.dueDate}
                onChange={(e) => updateMeta('dueDate', e.target.value)}
                className="td-input"
              />
            </div>
            <div className="sm:col-span-2 rounded-xl border border-[#C8D6CE] bg-white p-3.5">
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={invoice.recurring.enabled}
                  onChange={(event) => onChange((previous) => ({
                    ...previous,
                    recurring: {
                      ...previous.recurring,
                      enabled: event.target.checked,
                      nextRunDate: event.target.checked
                        ? previous.recurring.nextRunDate || previous.meta.invoiceDate
                        : previous.recurring.nextRunDate,
                    },
                    updatedAt: new Date().toISOString(),
                  }))}
                  className="mt-1 h-4 w-4 accent-[#0F4C3A]"
                />
                <span>
                  <span className="block text-sm font-semibold text-[#13221C]">Recurring invoice</span>
                  <span className="mt-0.5 block text-sm text-slate-600">
                    Keep this invoice as a reusable schedule for a retainer client.
                  </span>
                </span>
              </label>

              {invoice.recurring.enabled && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="recurring-frequency" className="td-label">Frequency</label>
                    <select
                      id="recurring-frequency"
                      value={invoice.recurring.frequency}
                      onChange={(event) => onChange((previous) => ({
                        ...previous,
                        recurring: {
                          ...previous.recurring,
                          frequency: event.target.value as InvoiceData['recurring']['frequency'],
                        },
                        updatedAt: new Date().toISOString(),
                      }))}
                      className="td-input"
                    >
                      <option value="monthly">Monthly</option>
                      <option value="quarterly">Quarterly</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="recurring-next-run-date" className="td-label">Next run date</label>
                    <input
                      id="recurring-next-run-date"
                      type="date"
                      required
                      value={invoice.recurring.nextRunDate}
                      onChange={(event) => onChange((previous) => ({
                        ...previous,
                        recurring: { ...previous.recurring, nextRunDate: event.target.value },
                        updatedAt: new Date().toISOString(),
                      }))}
                      className="td-input"
                    />
                  </div>
                  <label className="sm:col-span-2 flex items-center gap-2 text-sm font-medium text-[#3F524A]">
                    <input
                      type="checkbox"
                      checked={invoice.recurring.autoIncrementNumber}
                      onChange={(event) => onChange((previous) => ({
                        ...previous,
                        recurring: {
                          ...previous.recurring,
                          autoIncrementNumber: event.target.checked,
                        },
                        updatedAt: new Date().toISOString(),
                      }))}
                      className="h-4 w-4 accent-[#0F4C3A]"
                    />
                    Automatically increment invoice number
                  </label>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 3. Line Items Accordion */}
      <section className="surface-card card-pop rounded-2xl">
        <button
          type="button"
          onClick={() => toggleSection('items')}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#FFFFFF] rounded-t-2xl transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#CFE5DA] text-[#0B3B2E]">
              <Hash className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-[13.5px] font-display font-bold text-[#13221C]">Line Items</h2>
              <p className="text-[11px] text-slate-500">
                {invoice.items.length} {invoice.items.length === 1 ? 'item' : 'items'} · Subtotal{' '}
                <span className="font-body font-semibold text-[#13221C]">
                  {formatCurrency(totals.subtotal, invoice.meta.currency)}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`hidden sm:inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-body text-[10px] font-semibold ${taxBadge.className}`}>
              <Sparkles className="h-2.5 w-2.5" />
              {taxBadge.label}
            </span>
            {collapsed.items ? (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            )}
          </div>
        </button>

        {!collapsed.items && (
          <div className="border-t border-[#C8D6CE] p-4 space-y-3">
            {invoice.items.map((item, idx) => {
              const calc = totals.lineItems[idx];
              const isSacOpen = openSacRowId === item.id;

              return (
                <div
                  key={item.id}
                  className="line-item-hover relative rounded-xl border border-[#C8D6CE] bg-[#FFFFFF] p-3 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <label htmlFor={`item-desc-${item.id}`} className="td-label">
                        Service / Description #{idx + 1}
                      </label>
                      <input
                        id={`item-desc-${item.id}`}
                        type="text"
                        value={item.description}
                        onChange={(e) => updateLineItem(item.id, 'description', e.target.value)}
                        placeholder="e.g., React Architecture & Dashboard Dev"
                        className="td-input bg-white"
                      />
                    </div>
                    <div className="flex items-center gap-1 pt-5">
                      <button
                        type="button"
                        onClick={() => duplicateLineItem(item)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-[#13221C] cursor-pointer"
                        title="Duplicate item"
                        aria-label="Duplicate item"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeLineItem(item.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-[#E6F2EC] hover:text-[#0F4C3A] cursor-pointer"
                        title="Remove item"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end">
                    <div className="col-span-2 sm:col-span-4 relative">
                      <label htmlFor={`item-sac-${item.id}`} className="td-label">HSN / SAC</label>
                      <div className="flex">
                        <input
                          id={`item-sac-${item.id}`}
                          type="text"
                          value={item.hsnSac}
                          onChange={(e) => updateLineItem(item.id, 'hsnSac', e.target.value)}
                          placeholder="998314"
                          className="td-input td-input-mono rounded-r-none border-r-0 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => setOpenSacRowId(isSacOpen ? null : item.id)}
                          className="flex items-center justify-center rounded-r-[0.55rem] border border-slate-900/[0.13] bg-white px-2 text-slate-600 hover:bg-slate-50 cursor-pointer"
                          title="Pick common SAC code"
                          aria-label="Toggle SAC suggestions"
                        >
                          <ChevronDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {isSacOpen && (
                        <div className="absolute left-0 right-0 z-30 mt-1 max-h-52 overflow-y-auto custom-scrollbar rounded-xl border border-[#C8D6CE] bg-white shadow-2xl py-1 animate-fade-in">
                          {COMMON_SAC_CODES.map((sac) => (
                            <button
                              key={sac.code}
                              type="button"
                              onClick={() => {
                                updateLineItem(item.id, 'hsnSac', sac.code);
                                updateLineItem(item.id, 'gstRate', sac.defaultGst);
                                setOpenSacRowId(null);
                              }}
                              className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs hover:bg-[#CFE5DA] cursor-pointer"
                            >
                              <span className="font-body font-semibold text-[#0B3B2E]">{sac.code}</span>
                              <span className="truncate text-slate-600 flex-1">{sac.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="col-span-1 sm:col-span-2">
                      <label htmlFor={`item-qty-${item.id}`} className="td-label">Qty / Hrs</label>
                      <input
                        id={`item-qty-${item.id}`}
                        type="number"
                        min="0"
                        step="any"
                        value={item.quantity}
                        onChange={(e) => updateLineItem(item.id, 'quantity', e.target.value)}
                        className="td-input td-input-mono font-finance-medium tabular-nums bg-white"
                      />
                    </div>

                    <div className="col-span-1 sm:col-span-3">
                      <label htmlFor={`item-rate-${item.id}`} className="td-label">
                        Rate ({CURRENCIES[invoice.meta.currency].symbol})
                      </label>
                      <input
                        id={`item-rate-${item.id}`}
                        type="number"
                        min="0"
                        step="any"
                        value={item.rate}
                        onChange={(e) => updateLineItem(item.id, 'rate', e.target.value)}
                        className="td-input td-input-mono font-finance-medium tabular-nums bg-white"
                      />
                    </div>

                    <div className="col-span-2 sm:col-span-3">
                      <label htmlFor={`item-gst-${item.id}`} className="td-label">GST Rate</label>
                      {totals.taxMode === 'export' ? (
                        <div className="flex h-[48px] items-center justify-center rounded-[0.55rem] border border-[#0F4C3A]/25 bg-[#E6F2EC] font-body text-[11px] font-semibold text-[#0B3B2E]">
                          0% LUT
                        </div>
                      ) : (
                        <select
                          id={`item-gst-${item.id}`}
                          value={item.gstRate}
                          onChange={(e) => updateLineItem(item.id, 'gstRate', Number(e.target.value) as GstRate)}
                          className="td-input td-input-mono font-finance-medium tabular-nums bg-white"
                        >
                          {GST_RATES.map((rate) => (
                            <option key={rate} value={rate}>
                              {rate}% GST
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                    <div className="flex items-center justify-between border-t border-slate-200/70 pt-2 text-[11px] text-slate-500">
                    <span>
                      Taxable:{' '}
                      <span className="font-finance-medium tabular-nums text-[#13221C]">
                        {formatCurrency(calc?.taxableAmount || 0, invoice.meta.currency)}
                      </span>
                    </span>
                    <span className="font-finance-medium tabular-nums text-[#0B3B2E]">
                      {formatCurrency(calc?.totalAmount || 0, invoice.meta.currency)}
                    </span>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              id="btn-add-line-item"
              onClick={addLineItem}
              className="btn-press flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#0F4C3A]/35 bg-[#CFE5DA] py-2.5 text-xs font-semibold text-[#0B3B2E] hover:bg-[#CFE5DA] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Line Item
            </button>
          </div>
        )}
      </section>

      {/* 4. Tax & TDS Accordion */}
      <section className="surface-card card-pop rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => toggleSection('tax')}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#FFFFFF] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0F4C3A]/[0.1] text-[#0F4C3A]">
              <Wallet className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-[13.5px] font-display font-bold text-[#13221C]">Tax &amp; TDS Deductions</h2>
              <p className="text-[11px] text-slate-500">
                {invoice.tds.enabled
                  ? `TDS ${totals.tdsRate}% active · -${formatCurrency(totals.tdsAmount, invoice.meta.currency)}`
                  : 'No TDS deduction applied'}
              </p>
            </div>
          </div>
          {collapsed.tax ? (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {!collapsed.tax && (
          <div className="border-t border-[#C8D6CE] px-4 py-4 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-display font-bold text-[#13221C]">Client deducts TDS?</div>
                <div className="text-[11px] text-slate-500">
                  Computed on taxable subtotal per CBDT Circular 23/2017.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                id="toggle-tds"
                aria-checked={invoice.tds.enabled}
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    tds: { ...prev.tds, enabled: !prev.tds.enabled },
                    updatedAt: new Date().toISOString(),
                  }))
                }
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors ${
                  invoice.tds.enabled ? 'bg-[#0F4C3A]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    invoice.tds.enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {invoice.tds.enabled && (
              <div className="rounded-xl border border-[#0F4C3A]/25 bg-[#E6F2EC] p-3 space-y-2.5 animate-fade-in">
                <div className="grid grid-cols-3 gap-2">
                  {TDS_PRESETS.map((preset) => {
                    const active = invoice.tds.section === preset.section && invoice.tds.rate === preset.rate;
                    return (
                      <button
                        key={preset.section}
                        type="button"
                        onClick={() => handleTdsPreset(preset.section, preset.rate)}
                        className={`btn-press rounded-lg border px-2 py-2 text-left cursor-pointer ${
                          active
                            ? 'border-[#0F4C3A] bg-white text-[#13221C] shadow-xs ring-1 ring-[#0F4C3A]/25'
                            : 'border-[#0F4C3A]/20 bg-[#FFFFFF]/60 text-slate-700 hover:bg-[#FFFFFF]'
                        }`}
                      >
                        <div className="font-body text-[11px] font-display font-bold">{preset.shortLabel}</div>
                        <div className="mt-0.5 text-[9.5px] text-slate-500">
                          {preset.section === '194J' ? 'Prof. / Tech' : preset.section === '194C-ind' ? 'Ind / HUF' : 'Firm / Co'}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-xs pt-0.5">
                  <div className="flex items-center gap-2">
                    <label htmlFor="custom-tds-rate" className="font-medium text-[#0B3B2E]">Custom %</label>
                    <input
                      id="custom-tds-rate"
                      type="number"
                      min="0"
                      max="30"
                      step="0.5"
                      value={invoice.tds.rate}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onChange((prev) => ({
                          ...prev,
                          tds: { ...prev.tds, section: 'custom', rate: Number.isFinite(val) ? val : 0 },
                          updatedAt: new Date().toISOString(),
                        }));
                      }}
                      className="td-input td-input-mono font-finance-medium tabular-nums w-20 py-2 bg-white"
                    />
                  </div>
                  <span className="font-finance-medium tabular-nums text-[#0B3B2E]">
                    -{formatCurrency(totals.tdsAmount, invoice.meta.currency)}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 5. UPI QR, Bank & Notes Accordion */}
      <section className="surface-card card-pop rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => toggleSection('upi')}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#FFFFFF] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#CFE5DA] text-[#0B3B2E]">
              <QrCode className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[13.5px] font-display font-bold text-[#13221C]">UPI QR, Bank &amp; Notes</h2>
              <p className="truncate text-[11px] text-slate-500">
                {invoice.sender.upiId ? `UPI: ${invoice.sender.upiId}` : 'Add UPI ID for scannable QR'}
              </p>
            </div>
          </div>
          {collapsed.upi ? (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {!collapsed.upi && (
          <div className="border-t border-[#C8D6CE] px-4 py-4 space-y-3">
            <div>
              <label htmlFor="sender-upi" className="td-label">
                UPI ID (Dynamic QR for INR Invoices)
              </label>
              <input
                id="sender-upi"
                type="text"
                value={invoice.sender.upiId}
                onChange={(e) => updateSender('upiId', e.target.value.trim())}
                placeholder="name@okaxis"
                className="td-input td-input-mono"
              />
            </div>
            <div>
              <label htmlFor="sender-bank" className="td-label">Bank Account Details</label>
              <textarea
                id="sender-bank"
                rows={2}
                value={invoice.sender.bankDetails}
                onChange={(e) => updateSender('bankDetails', e.target.value)}
                placeholder="Bank Name · A/C · IFSC"
                className="td-input resize-none td-input-mono"
              />
            </div>
            <div>
              <label htmlFor="advance-received" className="td-label">Advance Received (₹)</label>
              <input
                id="advance-received"
                type="number"
                min="0"
                step="0.01"
                value={invoice.advanceReceived}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onChange((prev) => ({
                    ...prev,
                    advanceReceived: Number.isFinite(val) ? val : 0,
                    updatedAt: new Date().toISOString(),
                  }));
                }}
                className="td-input td-input-mono"
              />
              <p className="mt-1 text-xs text-slate-500">
                Amount received in advance toward this invoice. Balance Due is computed after deducting the advance.
              </p>
            </div>
            <div>
              <label htmlFor="payment-terms" className="td-label">Payment Terms</label>
              <input
                id="payment-terms"
                type="text"
                value={invoice.meta.paymentTerms}
                onChange={(e) => updateMeta('paymentTerms', e.target.value)}
                placeholder="Net 15 Days"
                className="td-input"
              />
            </div>
            <div>
              <label htmlFor="invoice-notes" className="td-label">
                <span className="inline-flex items-center gap-1">
                  <FileText className="h-3 w-3" />
                  Invoice Notes / Footer
                </span>
              </label>
              <textarea
                id="invoice-notes"
                rows={2}
                value={invoice.meta.notes}
                onChange={(e) => updateMeta('notes', e.target.value)}
                placeholder="Thank you for your business!"
                className="td-input resize-none"
              />
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
