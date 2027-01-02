import type { CurrencyCode, InvoiceStatus } from './invoice';

export type PaymentMethod = 'Bank transfer' | 'UPI' | 'Cash' | 'Card' | 'Other';
export type BusinessType = 'freelancer' | 'small_business' | 'agency';

export interface PaymentRecord {
  id: string;
  invoiceKey: string;
  invoiceNumber: string;
  clientLabel: string;
  currency: CurrencyCode;
  amount: number;
  paymentDate: string;
  method: PaymentMethod;
  reference: string;
  idempotencyKey?: string;
}

export interface ExpenseRecord {
  id: string;
  title: string;
  category: string;
  amount: number;
  expenseDate: string;
  notes: string;
}

export interface BusinessProfile {
  businessType: BusinessType | null;
  ledgerAcknowledgedAt: string | null;
  businessName: string;
  logoBase64: string;
  address: string;
  gstin: string;
  pan: string;
  bankDetails: string;
  upiId: string;
  defaultState: string;
  defaultCurrency: CurrencyCode;
}

export interface FinanceInvoiceRow {
  key: string;
  invoiceNumber: string;
  clientLabel: string;
  invoiceDate: string;
  dueDate: string;
  status: InvoiceStatus;
  currency: CurrencyCode;
  billed: number;
  received: number;
  outstanding: number;
}
