export type CurrencyCode =
  | 'INR'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'AED'
  | 'SGD'
  | 'CAD'
  | 'AUD'
  | 'JPY'
  | 'CHF'
  | 'SAR';

export type GstRate = 0 | 5 | 12 | 18 | 28;

export type TdsSection = '194C-ind' | '194C-comp' | '194J' | 'custom';

export type TaxMode = 'intra' | 'inter' | 'export';

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'partial';

export type RecurringFrequency = 'monthly' | 'quarterly';

export type InvoiceTemplate = 'classic' | 'minimal' | 'ca-sheet';

export type AppRoute =
  | '/'
  | '/invoices'
  | '/cashflow'
  | '/rate-calculator'
  | '/guides'
  | '/pricing'
  | '/leads'
  | '/privacy'
  | '/privacy-policy'
  | '/terms'
  | '/terms-of-service'
  | '/contact'
  | '/reset-password';

export interface SenderDetails {
  businessName: string;
  gstin: string;
  pan: string;
  address: string;
  state: string;
  email: string;
  phone: string;
  upiId: string;
  logoBase64: string;
  signatureBase64: string;
  bankDetails: string;
}

export interface ClientDetails {
  name: string;
  company: string;
  phone: string;
  gstin: string;
  address: string;
  country: 'India' | 'Outside India';
  countryName: string;
  state: string;
  email: string;
}

export interface InvoiceMeta {
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  currency: CurrencyCode;
  lutNumber: string;
  notes: string;
  paymentTerms: string;
}

export interface LineItem {
  id: string;
  description: string;
  hsnSac: string;
  quantity: number | string;
  rate: number | string;
  gstRate: GstRate;
}

export interface TdsConfig {
  enabled: boolean;
  rate: number;
  section: TdsSection;
}

export interface RecurringConfig {
  enabled: boolean;
  frequency: RecurringFrequency;
  nextRunDate: string;
  autoIncrementNumber: boolean;
}

export interface InvoiceData {
  id: string;
  status: InvoiceStatus;
  amountPaid: number;
  advanceReceived: number;
  dueDate: string;
  paidAt?: string;
  lastRemindedAt?: string;
  reminderCount: number;
  template?: InvoiceTemplate;
  sender: SenderDetails;
  client: ClientDetails;
  meta: InvoiceMeta;
  items: LineItem[];
  tds: TdsConfig;
  recurring: RecurringConfig;
  showZyroBillBranding: boolean;
  showTaxDeskBranding?: boolean;
  updatedAt: string;
}

export interface SavedDraftSummary {
  id: string;
  invoiceNumber: string;
  clientLabel: string;
  status: InvoiceStatus;
  amountPaid: number;
  advanceReceived?: number;
  dueDate: string;
  paidAt?: string;
  lastRemindedAt?: string;
  reminderCount: number;
  netPayable: number;
  currency: CurrencyCode;
  updatedAt: string;
  data: InvoiceData;
}

export interface CalculatedLineItem {
  id: string;
  description: string;
  hsnSac: string;
  quantity: number;
  rate: number;
  taxableAmount: number;
  effectiveGstRate: number;
  gstAmount: number;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
  totalAmount: number;
}

export interface TaxSlabBreakdown {
  rate: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
}

export interface InvoiceTotals {
  taxMode: TaxMode;
  lineItems: CalculatedLineItem[];
  subtotal: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalTax: number;
  invoiceTotal: number;
  tdsRate: number;
  tdsAmount: number;
  netPayable: number;
  balanceDue: number;
  slabBreakdown: TaxSlabBreakdown[];
}

export interface RateCalculatorInputs {
  desiredTakeHome: number;
  billableHoursPerMonth: number;
  monthlyExpenses: number;
  taxBufferPercent: number;
  tdsPercent: number;
  hoursPerDay: number;
}

export interface RateCalculatorOutputs {
  grossMonthlyRequired: number;
  effectiveMonthlyAfterTds: number;
  recommendedHourlyRate: number;
  recommendedDayRate: number;
  recommendedRetainer: number;
  estimatedTaxSetAside: number;
  estimatedTdsWithheld: number;
  annualizedRevenue: number;
  annualizedTakeHome: number;
  regularTaxableIncome: number;
  presumptiveTaxableIncome: number;
  regularEstimatedTax: number;
  presumptiveEstimatedTax: number;
  presumptiveAnnualSavings: number;
}
