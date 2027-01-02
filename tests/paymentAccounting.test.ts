import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBlankInvoice } from '../src/data/indiaTaxData';
import { calculateInvoiceTotals } from '../src/utils/taxCalculations';
import { getEffectiveInvoiceStatus } from '../src/utils/invoicePayments';
import {
  getRemainingBalanceWithLedger,
  getTotalReceivedWithLedger,
  getTotalReceived,
  resolveAmountPaid,
} from '../src/utils/paymentBalance';
import type { CurrencyCode, InvoiceData } from '../src/types/invoice';

const CURRENCIES: CurrencyCode[] = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'CAD', 'AUD', 'JPY', 'CHF', 'SAR'];

function makeInvoice(
  overrides: Omit<Partial<InvoiceData>, 'meta'> = {},
  currency: CurrencyCode = 'INR',
): InvoiceData {
  const base = createBlankInvoice();
  return {
    ...base,
    items: [
      {
        id: 'item-1',
        description: 'Professional service',
        hsnSac: '998314',
        quantity: 1,
        rate: 5000,
        gstRate: 0,
      },
    ],
    ...overrides,
    meta: { ...base.meta, currency },
  };
}

function assertInvoice(
  name: string,
  invoice: InvoiceData,
  netPayable: number,
  totalReceived: number,
  remainingBalance: number,
  status: InvoiceData['status'],
  today = '2026-01-01',
  ledgerSum = 0,
): void {
  const totals = calculateInvoiceTotals(invoice);
  assert.equal(totals.netPayable, netPayable, `${name}: net payable`);
  assert.equal(getTotalReceivedWithLedger(invoice, ledgerSum), totalReceived, `${name}: total received`);
  assert.equal(getRemainingBalanceWithLedger(netPayable, invoice, ledgerSum), remainingBalance, `${name}: remaining balance`);
  assert.equal(
    getEffectiveInvoiceStatus(invoice, netPayable, today),
    status,
    `${name}: effective status`,
  );
}

test('advance only is partial and does not treat the advance as full payment', () => {
  const invoice = makeInvoice({ status: 'sent', amountPaid: 0, advanceReceived: 2000 });
  assertInvoice('advance only', invoice, 5000, 2000, 3000, 'partial');
});

test('advance plus subsequent payment is counted once as a cumulative total', () => {
  const invoice = makeInvoice({ status: 'sent', amountPaid: 5000, advanceReceived: 2000 });
  assert.equal(getTotalReceivedWithLedger(invoice, 3000), 5000);
  assertInvoice('advance plus subsequent', invoice, 5000, 5000, 0, 'paid', '2026-01-01', 3000);
});

test('multiple subsequent payments are not double counted against invoice fields', () => {
  const invoice = makeInvoice({ status: 'sent', amountPaid: 0, advanceReceived: 0 });
  assert.equal(getTotalReceivedWithLedger(invoice, 1000 + 2000 + 2000), 5000);
  const reconciled = { ...invoice, amountPaid: 5000 };
  assertInvoice('multiple ledger payments', reconciled, 5000, 5000, 0, 'paid', '2026-01-01', 5000);

  const mirrored = makeInvoice({ status: 'sent', amountPaid: 5000, advanceReceived: 0 });
  assert.equal(getTotalReceivedWithLedger(mirrored, 5000), 5000);
  assertInvoice('mirrored multiple payments', mirrored, 5000, 5000, 0, 'paid', '2026-01-01', 5000);
});

test('amountPaid already including advance is not increased by advanceReceived', () => {
  const invoice = makeInvoice({ status: 'sent', amountPaid: 5000, advanceReceived: 2000 });
  assert.equal(getTotalReceived(invoice), 5000);
  assert.equal(getTotalReceivedWithLedger(invoice, 3000), 5000);
  assertInvoice('amount includes advance', invoice, 5000, 5000, 0, 'paid', '2026-01-01', 3000);
});

test('ledger payment already represented in invoice fields is not added again', () => {
  const invoice = makeInvoice({ status: 'sent', amountPaid: 3000, advanceReceived: 0 });
  assert.equal(getTotalReceivedWithLedger(invoice, 3000), 3000);
  assertInvoice('duplicate ledger payment', invoice, 5000, 3000, 2000, 'partial', '2026-01-01', 3000);
});

test('legacy advance backfill uses the advance without inventing a second payment', () => {
  const invoice = makeInvoice({ status: 'sent', amountPaid: 0, advanceReceived: 2000 });
  assertInvoice('legacy advance', invoice, 5000, 2000, 3000, 'partial');
});

test('fully paid invoice has zero remaining balance', () => {
  const invoice = makeInvoice({ status: 'sent', amountPaid: 5000, advanceReceived: 0 });
  assertInvoice('fully paid', invoice, 5000, 5000, 0, 'paid');
});

test('partially paid invoice reports the outstanding balance', () => {
  const invoice = makeInvoice({ status: 'sent', amountPaid: 2000, advanceReceived: 0 });
  assertInvoice('partially paid', invoice, 5000, 2000, 3000, 'partial');
});

test('TDS is deducted before the remaining balance is calculated', () => {
  const tdsInvoice = makeInvoice({
    status: 'sent',
    amountPaid: 0,
    advanceReceived: 0,
    items: [
      {
        id: 'item-1',
        description: 'Professional service',
        hsnSac: '998314',
        quantity: 1,
        rate: 100000,
        gstRate: 18,
      },
    ],
    tds: { enabled: true, rate: 10, section: '194J' },
  });
  const totals = calculateInvoiceTotals(tdsInvoice);
  assert.equal(totals.invoiceTotal, 118000);
  assert.equal(totals.tdsAmount, 10000);
  assert.equal(totals.netPayable, 108000);
  assertInvoice('TDS unpaid', tdsInvoice, 108000, 0, 108000, 'sent');

  const tdsPaid = { ...tdsInvoice, amountPaid: 108000 };
  assertInvoice('TDS paid', tdsPaid, 108000, 108000, 0, 'paid');

  const tdsAdvance = { ...tdsInvoice, advanceReceived: 5000 };
  assertInvoice('TDS advance', tdsAdvance, 108000, 5000, 103000, 'partial');
});

test('duplicate representations of one ledger payment do not create a second payment', () => {
  const invoice = makeInvoice({ status: 'sent', amountPaid: 3000, advanceReceived: 0 });
  assert.equal(getTotalReceivedWithLedger(invoice, 3000), 3000);
  assert.equal(getRemainingBalanceWithLedger(5000, invoice, 3000), 2000);
  assertInvoice('duplicate representation', invoice, 5000, 3000, 2000, 'partial', '2026-01-01', 3000);
});

test('overdue invoice with outstanding balance is overdue', () => {
  const invoice = makeInvoice({
    status: 'sent',
    amountPaid: 2000,
    advanceReceived: 0,
    dueDate: '2020-01-01',
  });
  assertInvoice('overdue outstanding', invoice, 5000, 2000, 3000, 'overdue', '2026-01-01');
});

test('zero-value invoice has no negative balance and preserves non-paid status', () => {
  const invoice = makeInvoice({
    status: 'sent',
    amountPaid: 0,
    advanceReceived: 0,
    items: [
      {
        id: 'item-1',
        description: 'Zero value service',
        hsnSac: '998314',
        quantity: 1,
        rate: 0,
        gstRate: 0,
      },
    ],
  });
  assertInvoice('zero value', invoice, 0, 0, 0, 'sent');
});

test('draft invoice remains draft until payment is recorded', () => {
  const invoice = makeInvoice({ status: 'draft', amountPaid: 0, advanceReceived: 0 });
  assertInvoice('draft', invoice, 5000, 0, 5000, 'draft');
});

test('manual amount and status edits use total received and never trust a stale paid flag', () => {
  const invoice = makeInvoice({ status: 'sent', amountPaid: 0, advanceReceived: 2000 });

  const partialAmount = resolveAmountPaid(0, 2000, 5000);
  assert.equal(partialAmount, 2000);
  assert.equal(
    getEffectiveInvoiceStatus({ ...invoice, amountPaid: partialAmount }, 5000, '2026-01-01'),
    'partial',
  );

  const paidAmount = resolveAmountPaid(5000, 2000, 5000);
  assert.equal(paidAmount, 5000);
  assert.equal(
    getEffectiveInvoiceStatus({ ...invoice, amountPaid: paidAmount }, 5000, '2026-01-01'),
    'paid',
  );

  assert.equal(resolveAmountPaid(1000, 2000, 5000), 2000);
  assert.equal(resolveAmountPaid(6000, 0, 5000), 5000);
  assert.equal(resolveAmountPaid(0, 6000, 5000), 5000);

  const stalePaid: InvoiceData = { ...invoice, status: 'paid', amountPaid: 0, advanceReceived: 0 };
  assert.equal(
    getEffectiveInvoiceStatus(stalePaid, 5000, '2026-01-01'),
    'sent',
  );
  assert.equal(
    getEffectiveInvoiceStatus(
      { ...stalePaid, dueDate: '2020-01-01' },
      5000,
      '2026-01-01',
    ),
    'overdue',
  );
});

test('negative payment values are clamped safely', () => {
  const invoice = makeInvoice({ status: 'sent', amountPaid: -100, advanceReceived: -50 });
  assertInvoice('negative payments', invoice, 5000, 0, 5000, 'sent');
});

test('all supported currencies use the same balance and status rules', () => {
  for (const currency of CURRENCIES) {
    const invoice = makeInvoice(
      { status: 'sent', amountPaid: 2000, advanceReceived: 0 },
      currency,
    );
    assertInvoice(`${currency} partial`, invoice, 5000, 2000, 3000, 'partial');
  }
});