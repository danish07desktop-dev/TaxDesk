import type { InvoiceData } from '../types/invoice';
import { round2, safeNumber } from './formatters';

export function getTotalReceived(
  invoice: Pick<InvoiceData, 'amountPaid' | 'advanceReceived'> | { amountPaid?: number | null; advanceReceived?: number | null },
): number {
  return round2(Math.max(0, safeNumber(invoice.amountPaid, 0), safeNumber(invoice.advanceReceived, 0)));
}

export function getRemainingBalance(netPayable: number, invoice: Pick<InvoiceData, 'amountPaid' | 'advanceReceived'> | { amountPaid?: number | null; advanceReceived?: number | null }): number {
  return round2(Math.max(0, netPayable - getTotalReceived(invoice)));
}

export function getTotalReceivedWithLedger(
  invoice: Pick<InvoiceData, 'amountPaid' | 'advanceReceived'> | { amountPaid?: number | null; advanceReceived?: number | null },
  ledgerSum: number,
): number {
  return round2(Math.max(0, getTotalReceived(invoice), safeNumber(ledgerSum, 0)));
}

export function getRemainingBalanceWithLedger(
  netPayable: number,
  invoice: Pick<InvoiceData, 'amountPaid' | 'advanceReceived'> | { amountPaid?: number | null; advanceReceived?: number | null },
  ledgerSum: number,
): number {
  return round2(Math.max(0, netPayable - getTotalReceivedWithLedger(invoice, ledgerSum)));
}

export function resolveAmountPaid(
  requestedAmount: number,
  advanceReceived: number,
  netPayable: number,
): number {
  const cap = round2(Math.max(0, netPayable));
  const requested = round2(Math.max(0, safeNumber(requestedAmount, 0)));
  const advance = round2(Math.max(0, safeNumber(advanceReceived, 0)));
  return round2(Math.min(cap, Math.max(requested, Math.min(advance, cap))));
}

export function getPaymentBalance(
  netPayable: number,
  invoice: Pick<InvoiceData, 'amountPaid' | 'advanceReceived'> | { amountPaid?: number | null; advanceReceived?: number | null },
) {
  const totalReceived = getTotalReceived(invoice);
  const remainingBalance = round2(Math.max(0, netPayable - totalReceived));
  return {
    totalReceived,
    remainingBalance,
    isPaid: netPayable > 0 && remainingBalance === 0,
    isPartial: totalReceived > 0 && remainingBalance > 0,
  };
}