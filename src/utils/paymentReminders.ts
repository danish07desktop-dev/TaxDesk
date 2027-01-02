import type { InvoiceStatus, SavedDraftSummary } from '../types/invoice';
import { formatCurrency } from './formatters';
import { getRemainingBalance } from './paymentBalance';

export type PaymentReminderTemplate = 'friendly' | 'overdue' | 'partial';

export const PAYMENT_REMINDER_TEMPLATES: Array<{
  id: PaymentReminderTemplate;
  label: string;
}> = [
  { id: 'friendly', label: 'Friendly Due Soon' },
  { id: 'overdue', label: 'Overdue Follow-up' },
  { id: 'partial', label: 'Partial Balance Reminder' },
];

export function getDefaultReminderTemplate(status: InvoiceStatus): PaymentReminderTemplate {
  if (status === 'overdue') return 'overdue';
  if (status === 'partial') return 'partial';
  return 'friendly';
}

export function buildPaymentReminderMessage(
  entry: SavedDraftSummary,
  template: PaymentReminderTemplate,
): string {
  const invoice = entry.data;
  const clientName = invoice.client.name.trim() || invoice.client.company.trim() || 'there';
  const balanceDue = getRemainingBalance(entry.netPayable, entry);
  const balance = formatCurrency(balanceDue, entry.currency);
  const dueDate = entry.dueDate || invoice.meta.dueDate || 'not specified';
  const invoiceNumber = entry.invoiceNumber || 'your invoice';

  let greeting: string;
  if (template === 'overdue') {
    greeting = `Hello ${clientName}, I hope you are well. This is a gentle follow-up that invoice ${invoiceNumber} is overdue. The remaining balance is ${balance}, due ${dueDate}. Please let me know if you need any details.`;
  } else if (template === 'partial') {
    greeting = `Hi ${clientName}, thank you for the payment received toward invoice ${invoiceNumber}. The remaining balance is ${balance}, due ${dueDate}. Please let me know if you have any questions.`;
  } else {
    greeting = `Hi ${clientName}, a friendly reminder that invoice ${invoiceNumber} has a balance of ${balance}, due ${dueDate}. When convenient, please let me know once payment is arranged.`;
  }

  const paymentDetails = [
    invoice.sender.upiId.trim() ? `UPI: ${invoice.sender.upiId.trim()}` : '',
    invoice.sender.bankDetails.trim() ? `Bank details: ${invoice.sender.bankDetails.trim()}` : '',
    invoice.meta.notes.trim() ? `Note: ${invoice.meta.notes.trim()}` : '',
  ].filter(Boolean);

  return [
    greeting,
    paymentDetails.length ? `Payment details: ${paymentDetails.join(' | ')}` : '',
    'Thank you.',
  ].filter(Boolean).join('\n\n');
}

export function buildWhatsAppReminderUrl(entry: SavedDraftSummary, message: string): string {
  const phone = entry.data.client.phone.replace(/\D/g, '').replace(/^00/, '');
  const recipient = phone ? `/${phone}` : '/';
  return `https://wa.me${recipient}?text=${encodeURIComponent(message)}`;
}

export function buildEmailReminderUrl(entry: SavedDraftSummary, message: string): string {
  const recipient = encodeURIComponent(entry.data.client.email.trim());
  const subject = encodeURIComponent(`Payment reminder: Invoice ${entry.invoiceNumber}`);
  return `mailto:${recipient}?subject=${subject}&body=${encodeURIComponent(message)}`;
}
