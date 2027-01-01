import type { CurrencyCode, GstRate, InvoiceData, TdsSection } from '../types/invoice';

export interface IndianState {
  name: string;
  code: string;
  type: 'State' | 'UT';
}

export const INDIAN_STATES: IndianState[] = [
  { name: 'Andhra Pradesh', code: '37', type: 'State' },
  { name: 'Arunachal Pradesh', code: '12', type: 'State' },
  { name: 'Assam', code: '18', type: 'State' },
  { name: 'Bihar', code: '10', type: 'State' },
  { name: 'Chhattisgarh', code: '22', type: 'State' },
  { name: 'Goa', code: '30', type: 'State' },
  { name: 'Gujarat', code: '24', type: 'State' },
  { name: 'Haryana', code: '06', type: 'State' },
  { name: 'Himachal Pradesh', code: '02', type: 'State' },
  { name: 'Jharkhand', code: '20', type: 'State' },
  { name: 'Karnataka', code: '29', type: 'State' },
  { name: 'Kerala', code: '32', type: 'State' },
  { name: 'Madhya Pradesh', code: '23', type: 'State' },
  { name: 'Maharashtra', code: '27', type: 'State' },
  { name: 'Manipur', code: '14', type: 'State' },
  { name: 'Meghalaya', code: '17', type: 'State' },
  { name: 'Mizoram', code: '15', type: 'State' },
  { name: 'Nagaland', code: '13', type: 'State' },
  { name: 'Odisha', code: '21', type: 'State' },
  { name: 'Punjab', code: '03', type: 'State' },
  { name: 'Rajasthan', code: '08', type: 'State' },
  { name: 'Sikkim', code: '11', type: 'State' },
  { name: 'Tamil Nadu', code: '33', type: 'State' },
  { name: 'Telangana', code: '36', type: 'State' },
  { name: 'Tripura', code: '16', type: 'State' },
  { name: 'Uttar Pradesh', code: '09', type: 'State' },
  { name: 'Uttarakhand', code: '05', type: 'State' },
  { name: 'West Bengal', code: '19', type: 'State' },
  { name: 'Andaman and Nicobar Islands', code: '35', type: 'UT' },
  { name: 'Chandigarh', code: '04', type: 'UT' },
  { name: 'Dadra and Nagar Haveli and Daman and Diu', code: '26', type: 'UT' },
  { name: 'Delhi', code: '07', type: 'UT' },
  { name: 'Jammu and Kashmir', code: '01', type: 'UT' },
  { name: 'Ladakh', code: '38', type: 'UT' },
  { name: 'Lakshadweep', code: '31', type: 'UT' },
  { name: 'Puducherry', code: '34', type: 'UT' },
];

export interface SacCodeOption {
  code: string;
  label: string;
  defaultGst: GstRate;
}

export const COMMON_SAC_CODES: SacCodeOption[] = [
  { code: '998314', label: 'IT Design & Software Dev', defaultGst: 18 },
  { code: '998391', label: 'UI/UX & Graphic Design', defaultGst: 18 },
  { code: '998311', label: 'Management Consulting', defaultGst: 18 },
  { code: '998313', label: 'IT Consulting & Support', defaultGst: 18 },
  { code: '998361', label: 'Advertising & Marketing', defaultGst: 18 },
  { code: '998365', label: 'Digital Media & SEO', defaultGst: 18 },
  { code: '998386', label: 'Video & Photography', defaultGst: 18 },
  { code: '998399', label: 'Copywriting & Content', defaultGst: 18 },
  { code: '998315', label: 'Cloud Hosting & SaaS', defaultGst: 18 },
  { code: '999293', label: 'Coaching & Workshops', defaultGst: 18 },
];

export const GST_RATES: GstRate[] = [0, 5, 12, 18, 28];

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  majorUnit: string;
  minorUnit: string;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  INR: { code: 'INR', symbol: '₹', name: 'Indian Rupee', majorUnit: 'Rupees', minorUnit: 'Paise' },
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', majorUnit: 'Dollars', minorUnit: 'Cents' },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', majorUnit: 'Euros', minorUnit: 'Cents' },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', majorUnit: 'Pounds', minorUnit: 'Pence' },
  AED: { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', majorUnit: 'Dirhams', minorUnit: 'Fils' },
  SGD: { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', majorUnit: 'Dollars', minorUnit: 'Cents' },
  CAD: { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', majorUnit: 'Dollars', minorUnit: 'Cents' },
  AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', majorUnit: 'Dollars', minorUnit: 'Cents' },
  JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen', majorUnit: 'Yen', minorUnit: 'Sen' },
  CHF: { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', majorUnit: 'Francs', minorUnit: 'Rappen' },
  SAR: { code: 'SAR', symbol: 'ر.س', name: 'Saudi Riyal', majorUnit: 'Riyals', minorUnit: 'Halalas' },
};

export interface TdsPreset {
  section: TdsSection;
  rate: number;
  label: string;
  shortLabel: string;
  description: string;
}

export const TDS_PRESETS: TdsPreset[] = [
  {
    section: '194C-ind',
    rate: 1,
    label: '1% — Sec 194C (Ind/HUF)',
    shortLabel: '1% (194C)',
    description: 'Contractual work for individual/HUF vendors',
  },
  {
    section: '194C-comp',
    rate: 2,
    label: '2% — Sec 194C (Firm/Co)',
    shortLabel: '2% (194C)',
    description: 'Contractual work for companies, LLPs, or firms',
  },
  {
    section: '194J',
    rate: 10,
    label: '10% — Sec 194J (Prof.)',
    shortLabel: '10% (194J)',
    description: 'Professional, technical, software, design & consulting fees',
  },
];

export function getStateCode(stateName: string): string {
  const found = INDIAN_STATES.find((s) => s.name === stateName);
  return found ? found.code : '';
}

function getTodayIso(): string {
  return new Date().toISOString().split('T')[0];
}

function getPlusDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export function createSampleInvoice(): InvoiceData {
  return {
    id: 'inv-sample-001',
    status: 'draft',
    amountPaid: 0,
    advanceReceived: 0,
    reminderCount: 0,
    dueDate: getPlusDaysIso(15),
    template: 'classic',
    sender: {
      businessName: 'Arjun Mehta Studio',
      gstin: '29ABCDE1234F1Z5',
      pan: 'ABCDE1234F',
      address: '42, 100 Feet Road, Indiranagar\nBengaluru, Karnataka 560038',
      state: 'Karnataka',
      email: 'billing@arjunmehta.in',
      phone: '+91 98765 43210',
      upiId: 'arjunmehta@okaxis',
      logoBase64: '',
      signatureBase64: '',
      bankDetails: 'HDFC Bank • A/C: 50200012345678\nIFSC: HDFC0000123 • Indiranagar Branch',
    },
    client: {
      name: 'Priya Nair',
      company: 'NovaStack Technologies Pvt Ltd',
      phone: '',
      gstin: '27AABCN9876K1Z2',
      address: '701, One BKC, Bandra Kurla Complex\nMumbai, Maharashtra 400051',
      country: 'India',
      countryName: 'United States',
      state: 'Maharashtra',
      email: 'accounts@novastack.in',
    },
    meta: {
      invoiceNumber: 'TXD-2026-001',
      invoiceDate: getTodayIso(),
      dueDate: getPlusDaysIso(15),
      currency: 'INR',
      lutNumber: '',
      paymentTerms: 'Net 15 Days',
      notes: 'Thank you for your business! Please quote the invoice number in the NEFT/UPI payment remarks.',
    },
    items: [
      {
        id: 'item-1',
        description: 'Frontend Architecture & React Dashboard Development (Phase 1)',
        hsnSac: '998314',
        quantity: 60,
        rate: 1500,
        gstRate: 18,
      },
      {
        id: 'item-2',
        description: 'Design System & Interactive Prototype Sprint',
        hsnSac: '998391',
        quantity: 1,
        rate: 25000,
        gstRate: 18,
      },
    ],
    tds: {
      enabled: true,
      rate: 10,
      section: '194J',
    },
    recurring: {
      enabled: false,
      frequency: 'monthly',
      nextRunDate: '',
      autoIncrementNumber: true,
    },
    showZyroBillBranding: true,
    updatedAt: new Date().toISOString(),
  };
}

export function createBlankInvoice(preserveSender?: InvoiceData['sender'], nextInvoiceNumber?: string): InvoiceData {
  return {
    id: `inv-${Date.now()}`,
    status: 'draft',
    amountPaid: 0,
    advanceReceived: 0,
    reminderCount: 0,
    dueDate: getPlusDaysIso(15),
    template: 'classic',
    sender: preserveSender
      ? { ...preserveSender }
      : {
          businessName: '',
          gstin: '',
          pan: '',
          address: '',
          state: 'Karnataka',
          email: '',
          phone: '',
          upiId: '',
          logoBase64: '',
          signatureBase64: '',
          bankDetails: '',
        },
    client: {
      name: '',
      company: '',
      phone: '',
      gstin: '',
      address: '',
      country: 'India',
      countryName: 'United States',
      state: 'Maharashtra',
      email: '',
    },
    meta: {
      invoiceNumber: nextInvoiceNumber || 'TXD-2026-001',
      invoiceDate: getTodayIso(),
      dueDate: getPlusDaysIso(15),
      currency: 'INR',
      lutNumber: '',
      paymentTerms: 'Net 15 Days',
      notes: 'Thank you for your business! Please mention the invoice number in your payment reference.',
    },
    items: [
      {
        id: `item-${Date.now()}`,
        description: '',
        hsnSac: '998314',
        quantity: 1,
        rate: 0,
        gstRate: 18,
      },
    ],
    tds: {
      enabled: false,
      rate: 10,
      section: '194J',
    },
    recurring: {
      enabled: false,
      frequency: 'monthly',
      nextRunDate: '',
      autoIncrementNumber: true,
    },
    showZyroBillBranding: true,
    updatedAt: new Date().toISOString(),
  };
}

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'When should I charge CGST + SGST vs IGST?',
    answer:
      'If your business state (Supplier State) and your client’s state (Place of Supply) are the same within India, it is an intra-state supply — split the GST rate equally into CGST and SGST (for example, 18% becomes 9% CGST + 9% SGST). If they are in different Indian states, it is an inter-state supply — charge the full rate as IGST (18%). ZyroBill automatically switches this for you.',
  },
  {
    question: 'How does GST work for international / foreign clients?',
    answer:
      'Services provided to clients outside India with payment received in convertible foreign exchange generally qualify as Zero-Rated Export of Services. Under a valid Letter of Undertaking (LUT) filed on the GST portal, you charge 0% GST and mention the LUT ARN number on your invoice. Select "Outside India" in ZyroBill to automatically switch to 0% GST and reveal the LUT field.',
  },
  {
    question: 'How is TDS under Section 194J or 194C calculated on GST invoices?',
    answer:
      'Under CBDT Circular No. 23/2017, when GST is shown separately on the invoice, your client must deduct TDS only on the taxable value (the subtotal excluding GST), not on the GST portion. For example, on a ₹1,00,000 service fee with 18% GST (₹18,000) and 10% TDS under Section 194J, TDS is ₹10,000 — so Net Payable is ₹1,08,000.',
  },
  {
    question: 'Is my data safe? Where are my invoices and logo stored?',
    answer:
      'Yes. Signed-out work is kept in memory for the current page session and is not uploaded. If you sign in, you can choose to import it as saved drafts. Signed-in invoices, drafts, and profile data are stored in your Supabase account and are visible only to your account under row-level security. Clearing browser data or signing out removes browser-saved workspace copies.',
  },
  {
    question: 'How do I export a crisp single-page A4 PDF?',
    answer:
      'Click "Print / Download PDF" in the navbar or invoice toolbar. In your browser print dialog, choose "Save as PDF", paper size "A4", margins "Default" or "Minimum", and uncheck "Headers and footers". ZyroBill’s print stylesheet automatically hides the editor and prints only the A4 invoice.',
  },
];
