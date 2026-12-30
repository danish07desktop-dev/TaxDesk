import type { InvoiceData, InvoiceStatus, RecurringConfig } from '../types/invoice';
import { calculateInvoiceTotals } from './taxCalculations';

const INVOICE_STATUSES: InvoiceStatus[] = ['draft', 'sent', 'paid', 'overdue', 'partial'];

export function isInvoiceStatus(value: unknown): value is InvoiceStatus {
  return typeof value === 'string' && INVOICE_STATUSES.includes(value as InvoiceStatus);
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function normalizeRecurringConfig(value: unknown): RecurringConfig {
  const recurring = typeof value === 'object' && value !== null
    ? value as Record<string, unknown>
    : {};
  return {
    enabled: recurring.enabled === true,
    frequency: recurring.frequency === 'quarterly' ? 'quarterly' : 'monthly',
    nextRunDate: isIsoDate(recurring.nextRunDate) ? recurring.nextRunDate : '',
    autoIncrementNumber: typeof recurring.autoIncrementNumber === 'boolean'
      ? recurring.autoIncrementNumber
      : true,
  };
}

export function normalizeInvoicePaymentFields(invoice: InvoiceData): InvoiceData {
  const status = isInvoiceStatus(invoice.status) ? invoice.status : 'draft';
  const metaDueDate = typeof invoice.meta?.dueDate === 'string' ? invoice.meta.dueDate : '';
  const dueDate = typeof invoice.dueDate === 'string' ? invoice.dueDate : metaDueDate;
  const hasAmountPaid = typeof invoice.amountPaid === 'number' && Number.isFinite(invoice.amountPaid);
  const amountPaid = hasAmountPaid && !(status === 'paid' && invoice.amountPaid === 0)
    ? Math.max(0, invoice.amountPaid)
    : status === 'paid'
      ? calculateInvoiceTotals(invoice).netPayable
      : 0;
  const hasAdvanceReceived = typeof invoice.advanceReceived === 'number' && Number.isFinite(invoice.advanceReceived);
  const advanceReceived = hasAdvanceReceived ? Math.max(0, invoice.advanceReceived) : 0;
  const paidAt = typeof invoice.paidAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(invoice.paidAt)
    ? invoice.paidAt
    : undefined;
  const parsedLastRemindedAt = typeof invoice.lastRemindedAt === 'string'
    ? new Date(invoice.lastRemindedAt)
    : null;
  const lastRemindedAt = parsedLastRemindedAt && Number.isFinite(parsedLastRemindedAt.getTime())
    ? parsedLastRemindedAt.toISOString()
    : undefined;
  const reminderCount = typeof invoice.reminderCount === 'number' && Number.isFinite(invoice.reminderCount)
    ? Math.max(0, Math.floor(invoice.reminderCount))
    : 0;
  const clientPhone = typeof invoice.client?.phone === 'string' ? invoice.client.phone : '';
  const signatureBase64 = typeof invoice.sender?.signatureBase64 === 'string'
    ? invoice.sender.signatureBase64
    : '';

  return {
    ...invoice,
    sender: { ...invoice.sender, signatureBase64 },
    client: { ...invoice.client, phone: clientPhone },
    meta: { ...invoice.meta, dueDate },
    status,
    amountPaid,
    advanceReceived,
    dueDate,
    recurring: normalizeRecurringConfig(invoice.recurring),
    showTaxDeskBranding: typeof invoice.showTaxDeskBranding === 'boolean'
      ? invoice.showTaxDeskBranding
      : true,
    reminderCount,
    ...(lastRemindedAt ? { lastRemindedAt } : {}),
    ...(paidAt ? { paidAt } : {}),
  };
}

export function getEffectiveInvoiceStatus(
  invoice: Pick<InvoiceData, 'status' | 'amountPaid' | 'dueDate'>,
  amountDue: number,
  today = new Date().toISOString().slice(0, 10)
): InvoiceStatus {
  if (invoice.status === 'paid' || (amountDue > 0 && invoice.amountPaid >= amountDue)) return 'paid';
  if (
    invoice.status !== 'draft'
    && invoice.dueDate !== ''
    && invoice.dueDate < today
    && invoice.amountPaid < amountDue
  ) {
    return 'overdue';
  }
  if (invoice.amountPaid > 0 && invoice.amountPaid < amountDue) return 'partial';
  return invoice.status;
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}
