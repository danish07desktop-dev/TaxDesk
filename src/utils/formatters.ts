import { CURRENCIES } from '../data/indiaTaxData';
import type { CurrencyCode, InvoiceData, InvoiceTotals } from '../types/invoice';

export function safeNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === 'string') {
    const cleaned = value.replace(/,/g, '').trim();
    if (!cleaned) return fallback;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatIndianNumber(amount: number, decimals = 2): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatCurrency(amount: number, currency: CurrencyCode, decimals = 2): string {
  const cfg = CURRENCIES[currency] || CURRENCIES.INR;
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(safe));
  return amount < 0 ? `-${cfg.symbol}${formatted}` : `${cfg.symbol}${formatted}`;
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const d = new Date(year, month, day);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitsToWords(n: number): string {
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return `${TENS[ten]}${one ? `-${ONES[one]}` : ''}`;
}

function threeDigitsToWords(n: number): string {
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (rest > 0) parts.push(twoDigitsToWords(rest));
  return parts.join(' ');
}

function integerToIndianWords(num: number): string {
  if (num === 0) return 'Zero';
  let n = Math.floor(Math.abs(num));
  const parts: string[] = [];

  const crore = Math.floor(n / 10000000);
  if (crore > 0) {
    parts.push(`${crore >= 100 ? integerToIndianWords(crore) : twoDigitsToWords(crore)} Crore`);
    n %= 10000000;
  }

  const lakh = Math.floor(n / 100000);
  if (lakh > 0) {
    parts.push(`${twoDigitsToWords(lakh)} Lakh`);
    n %= 100000;
  }

  const thousand = Math.floor(n / 1000);
  if (thousand > 0) {
    parts.push(`${twoDigitsToWords(thousand)} Thousand`);
    n %= 1000;
  }

  if (n > 0) {
    parts.push(threeDigitsToWords(n));
  }

  return parts.join(' ').trim();
}

export function amountToIndianWords(amount: number, currency: CurrencyCode = 'INR'): string {
  const cfg = CURRENCIES[currency] || CURRENCIES.INR;
  const safe = Number.isFinite(amount) ? Math.abs(round2(amount)) : 0;
  const whole = Math.floor(safe);
  const fraction = Math.round((safe - whole) * 100);

  if (whole === 0 && fraction === 0) {
    return `Zero ${cfg.majorUnit} Only`;
  }

  const wholeText = currency === 'INR' ? integerToIndianWords(whole) : integerToEnglishWords(whole);
  if (fraction > 0) {
    const fracText = currency === 'INR' ? twoDigitsToWords(fraction) : twoDigitsToWords(fraction);
    return `${wholeText} ${cfg.majorUnit} and ${fracText} ${cfg.minorUnit} Only`;
  }

  return `${wholeText} ${cfg.majorUnit} Only`;
}

function integerToEnglishWords(num: number): string {
  if (num === 0) return 'Zero';
  let n = Math.floor(Math.abs(num));
  const parts: string[] = [];
  const thousand = Math.floor(n / 1000);
  if (thousand > 0) {
    parts.push(`${twoDigitsToWords(thousand)} Thousand`);
    n %= 1000;
  }
  if (n > 0) {
    parts.push(threeDigitsToWords(n));
  }
  return parts.join(' ').trim();
}

export function incrementInvoiceNumber(current: string): string {
  const trimmed = current.trim();
  if (!trimmed) return 'TXD-2026-001';
  const match = trimmed.match(/^(.*?)(\d+)$/);
  if (!match) return `${trimmed}-2`;
  const prefix = match[1];
  const digits = match[2];
  const next = String(Number(digits) + 1).padStart(digits.length, '0');
  return `${prefix}${next}`;
}

export function buildUpiUri(upiId: string, payeeName: string, amount: number, invoiceNumber: string): string {
  const pa = upiId.trim();
  const pn = (payeeName.trim() || 'ZyroBill User').slice(0, 40);
  const am = round2(Math.max(0, amount)).toFixed(2);
  const tn = invoiceNumber.trim() ? `Invoice ${invoiceNumber.trim()}` : 'Invoice Payment';
  const params = new URLSearchParams({
    pa,
    pn,
    am,
    cu: 'INR',
    tn,
  });
  return `upi://pay?${params.toString()}`;
}

export function buildWhatsAppMessage(invoice: InvoiceData, totals: InvoiceTotals): string {
  const clientName = invoice.client.name.trim() || invoice.client.company.trim() || 'there';
  const senderName = invoice.sender.businessName.trim() || 'our team';
  const invNo = invoice.meta.invoiceNumber.trim() || 'N/A';
  const due = formatDisplayDate(invoice.meta.dueDate);
  const netStr = formatCurrency(totals.netPayable, invoice.meta.currency);

  const lines = [
    `Hi ${clientName},`,
    '',
    `Hope you're doing well! Sharing the payment summary for Invoice *${invNo}* from ${senderName}:`,
    '',
    `• Net Payable Amount: *${netStr}*`,
    `• Due Date: ${due}`,
  ];

  if (invoice.tds.enabled && totals.tdsAmount > 0) {
    lines.push(
      `• Note: Calculated after ${totals.tdsRate}% TDS deduction (${formatCurrency(totals.tdsAmount, invoice.meta.currency)}) on taxable value.`
    );
  }

  if (invoice.meta.currency === 'INR' && invoice.sender.upiId.trim()) {
    lines.push(`• UPI ID: \`${invoice.sender.upiId.trim()}\``);
  }

  lines.push('', 'Please let me know once the transfer is initiated or if you need any clarification.', '', `Thank you,`, senderName);
  return lines.join('\n');
}
