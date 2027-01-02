import type {
  CurrencyCode,
  InvoiceStatus,
  InvoiceTotals,
  SavedDraftSummary,
} from '../types/invoice';
import { calculateInvoiceTotals } from './taxCalculations';
import { getEffectiveInvoiceStatus } from './invoicePayments';
import { getRemainingBalance, getTotalReceived } from './paymentBalance';

export type CaReportStatusFilter = InvoiceStatus | 'all';

export interface CaReportFilters {
  startDate: string;
  endDate: string;
  status: CaReportStatusFilter;
}

export interface CaReportRow {
  entry: SavedDraftSummary;
  status: InvoiceStatus;
  totals: InvoiceTotals;
  amountPaid: number;
}

export interface CaReportSummary {
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  tds194J: number;
  tds194C: number;
  otherTds: number;
  totalTds: number;
  netReceivable: number;
  paidAmount: number;
  advanceReceived: number;
  balanceDue: number;
}

function addMoney(current: number, addition: number): number {
  return Math.round((current + addition + Number.EPSILON) * 100) / 100;
}

export function createCaReport(
  entries: SavedDraftSummary[],
  filters: CaReportFilters,
  today: string,
): CaReportRow[] {
  return entries
    .map((entry) => {
      const totals = calculateInvoiceTotals(entry.data);
      const amountPaid = Math.min(totals.netPayable, getTotalReceived(entry));
      const status = getEffectiveInvoiceStatus(
        { ...entry.data, status: entry.status, amountPaid, dueDate: entry.dueDate },
        totals.netPayable,
        today,
      );
      return { entry, status, totals, amountPaid };
    })
    .filter(({ entry, status }) => {
      const invoiceDate = entry.data.meta.invoiceDate;
      if (filters.startDate && invoiceDate < filters.startDate) return false;
      if (filters.endDate && invoiceDate > filters.endDate) return false;
      return filters.status === 'all' || status === filters.status;
    })
    .sort((a, b) => {
      const dateOrder = a.entry.data.meta.invoiceDate.localeCompare(b.entry.data.meta.invoiceDate);
      return dateOrder || a.entry.invoiceNumber.localeCompare(b.entry.invoiceNumber);
    });
}

export function summarizeCaReport(rows: CaReportRow[]): Map<CurrencyCode, CaReportSummary> {
  const summaryByCurrency = new Map<CurrencyCode, CaReportSummary>();
  for (const row of rows) {
    const summary = summaryByCurrency.get(row.entry.currency) ?? {
      subtotal: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
      tds194J: 0,
      tds194C: 0,
      otherTds: 0,
      totalTds: 0,
      netReceivable: 0,
      paidAmount: 0,
      advanceReceived: 0,
      balanceDue: 0,
    };
    const { data } = row.entry;
    const tds = row.totals.tdsAmount;
    const advanceReceived = Math.max(0, Number(data.advanceReceived) || 0);
    const balanceDue = getRemainingBalance(row.totals.netPayable, row.entry);
    summary.subtotal = addMoney(summary.subtotal, row.totals.subtotal);
    summary.cgst = addMoney(summary.cgst, row.totals.totalCgst);
    summary.sgst = addMoney(summary.sgst, row.totals.totalSgst);
    summary.igst = addMoney(summary.igst, row.totals.totalIgst);
    summary.totalTds = addMoney(summary.totalTds, tds);
    if (data.tds.section === '194J') summary.tds194J = addMoney(summary.tds194J, tds);
    else if (data.tds.section.startsWith('194C')) summary.tds194C = addMoney(summary.tds194C, tds);
    else summary.otherTds = addMoney(summary.otherTds, tds);
    summary.netReceivable = addMoney(summary.netReceivable, row.totals.netPayable);
    summary.paidAmount = addMoney(summary.paidAmount, row.amountPaid);
    summary.advanceReceived = addMoney(summary.advanceReceived, advanceReceived);
    summary.balanceDue = addMoney(summary.balanceDue, balanceDue);
    summaryByCurrency.set(row.entry.currency, summary);
  }
  return summaryByCurrency;
}

function csvCell(value: string | number): string {
  const text = String(value);
  const spreadsheetSafe = /^[\t\r\n ]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${spreadsheetSafe.replace(/"/g, '""')}"`;
}

export function buildCaReportCsv(rows: CaReportRow[], filters: CaReportFilters): string {
  const csvRows: Array<Array<string | number>> = [
    ['ZyroBill CA GST & TDS Report'],
    ['Invoice date from', filters.startDate || 'Any', 'Invoice date to', filters.endDate || 'Any', 'Status', filters.status],
    [],
    [
      'Invoice Number',
      'Invoice Date',
      'Due Date',
      'Status',
      'Client',
      'Client GSTIN',
      'Sender GSTIN',
      'Currency',
      'Tax Mode',
      'Taxable Subtotal',
      'CGST',
      'SGST',
      'IGST',
      'TDS Section',
      'TDS Rate (%)',
      'TDS Deducted',
      'Net Receivable',
      'Paid Amount',
      'Advance Received',
      'Balance Pending',
      'Balance Due',
    ],
    ...rows.map(({ entry, status, totals, amountPaid }) => {
      const advanceReceived = Math.max(0, Number(entry.data.advanceReceived) || 0);
      const balanceDue = getRemainingBalance(totals.netPayable, entry);
      return [
        entry.invoiceNumber,
        entry.data.meta.invoiceDate,
        entry.dueDate,
        status,
        entry.data.client.company || entry.data.client.name,
        entry.data.client.gstin,
        entry.data.sender.gstin,
        entry.currency,
        totals.taxMode,
        totals.subtotal.toFixed(2),
        totals.totalCgst.toFixed(2),
        totals.totalSgst.toFixed(2),
        totals.totalIgst.toFixed(2),
        entry.data.tds.enabled ? entry.data.tds.section : '—',
        entry.data.tds.enabled ? entry.data.tds.rate.toFixed(2) : '0.00',
        totals.tdsAmount.toFixed(2),
        totals.netPayable.toFixed(2),
        amountPaid.toFixed(2),
        advanceReceived.toFixed(2),
        getRemainingBalance(totals.netPayable, entry).toFixed(2),
        balanceDue.toFixed(2),
      ];
    }),
    [],
    ['Summary'],
    ['Metric', 'Currency', 'Amount'],
  ];

  for (const [currency, summary] of summarizeCaReport(rows)) {
    const metrics: Array<[string, number]> = [
      ['Taxable Subtotal', summary.subtotal],
      ['CGST', summary.cgst],
      ['SGST', summary.sgst],
      ['IGST', summary.igst],
      ['TDS Deducted (194J/194C)', summary.tds194J + summary.tds194C],
      ['TDS Deducted (194J)', summary.tds194J],
      ['TDS Deducted (194C)', summary.tds194C],
      ['Other TDS Deducted', summary.otherTds],
      ['Total TDS Deducted', summary.totalTds],
      ['Net Receivable', summary.netReceivable],
      ['Paid Amount', summary.paidAmount],
      ['Advance Received', summary.advanceReceived],
      ['Balance Due', summary.balanceDue],
    ];
    for (const [metric, amount] of metrics) {
      csvRows.push([metric, currency, amount.toFixed(2)]);
    }
  }

  return `\uFEFF${csvRows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
}

export function downloadCaReportCsv(rows: CaReportRow[], filters: CaReportFilters): void {
  const blob = new Blob([buildCaReportCsv(rows, filters)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const statusPart = filters.status === 'all' ? 'all-statuses' : filters.status;
  const rangePart = `${filters.startDate || 'all-dates'}-to-${filters.endDate || 'all-dates'}`;
  anchor.href = url;
  anchor.download = `zyrobill-CA-report-${rangePart}-${statusPart}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
