import type { InvoiceData, RecurringFrequency } from '../types/invoice';
import { incrementInvoiceNumber } from './formatters';

function parseIsoDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
    ? date
    : null;
}

function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function advanceRecurringDate(
  dateValue: string,
  frequency: RecurringFrequency,
  anchorDay?: number,
): string {
  const date = parseIsoDate(dateValue);
  if (!date) throw new Error('Set a valid next run date before generating an invoice.');

  const monthsToAdvance = frequency === 'quarterly' ? 3 : 1;
  const targetMonthIndex = date.getUTCFullYear() * 12 + date.getUTCMonth() + monthsToAdvance;
  const targetYear = Math.floor(targetMonthIndex / 12);
  const targetMonth = targetMonthIndex % 12;
  const lastDayOfMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const day = Math.min(anchorDay ?? date.getUTCDate(), lastDayOfMonth);
  return formatIsoDate(new Date(Date.UTC(targetYear, targetMonth, day)));
}

export function getRecurringReadiness(
  nextRunDate: string,
  today: string,
): 'ready' | 'due-soon' | null {
  const nextRun = parseIsoDate(nextRunDate);
  const currentDate = parseIsoDate(today);
  if (!nextRun || !currentDate) return null;
  const daysUntilRun = Math.round((nextRun.getTime() - currentDate.getTime()) / 86_400_000);
  if (daysUntilRun <= 0) return 'ready';
  return daysUntilRun <= 7 ? 'due-soon' : null;
}

export function createNextRecurringInvoice(
  source: InvoiceData,
  sourceKey: string,
): { invoice: InvoiceData; nextRunDate: string } {
  const runDate = source.recurring.nextRunDate;
  if (!source.recurring.enabled) throw new Error('Enable recurring invoices before generating the next invoice.');
  const parsedRunDate = parseIsoDate(runDate);
  if (!parsedRunDate) throw new Error('Set a valid next run date before generating an invoice.');

  const sourceIssueDate = parseIsoDate(source.meta.invoiceDate);
  const sourceDueDate = parseIsoDate(source.dueDate || source.meta.dueDate);
  const dueDate = sourceDueDate && sourceIssueDate
    ? formatIsoDate(addDays(parsedRunDate, Math.max(
      0,
      Math.round((sourceDueDate.getTime() - sourceIssueDate.getTime()) / 86_400_000),
    )))
    : '';
  const nextRunDate = advanceRecurringDate(
    runDate,
    source.recurring.frequency,
    sourceIssueDate?.getUTCDate(),
  );
  const cloned = JSON.parse(JSON.stringify(source)) as InvoiceData;

  return {
    invoice: {
      ...cloned,
      id: `recurring-${sourceKey}-${runDate}`,
      status: 'draft',
      amountPaid: 0,
      dueDate,
      paidAt: undefined,
      meta: {
        ...cloned.meta,
        invoiceNumber: source.recurring.autoIncrementNumber
          ? incrementInvoiceNumber(source.meta.invoiceNumber)
          : source.meta.invoiceNumber,
        invoiceDate: runDate,
        dueDate,
      },
      recurring: {
        ...source.recurring,
        enabled: false,
        nextRunDate: '',
      },
      updatedAt: new Date().toISOString(),
    },
    nextRunDate,
  };
}
