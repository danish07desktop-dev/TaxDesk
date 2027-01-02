import type {
  CalculatedLineItem,
  InvoiceData,
  InvoiceTotals,
  RateCalculatorInputs,
  RateCalculatorOutputs,
  TaxMode,
  TaxSlabBreakdown,
} from '../types/invoice';
import { round2, safeNumber } from './formatters';
import { getTotalReceived } from './paymentBalance';

export function determineTaxMode(invoice: InvoiceData): TaxMode {
  if (invoice.client.country === 'Outside India') {
    return 'export';
  }
  const senderState = invoice.sender.state.trim().toLowerCase();
  const clientState = invoice.client.state.trim().toLowerCase();
  if (senderState && clientState && senderState === clientState) {
    return 'intra';
  }
  return 'inter';
}

export function calculateInvoiceTotals(invoice: InvoiceData): InvoiceTotals {
  const taxMode = determineTaxMode(invoice);
  const slabMap = new Map<number, TaxSlabBreakdown>();

  let subtotal = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;

  const lineItems: CalculatedLineItem[] = invoice.items.map((item) => {
    const quantity = Math.max(0, safeNumber(item.quantity, 0));
    const rate = Math.max(0, safeNumber(item.rate, 0));
    const taxableAmount = round2(quantity * rate);

    const effectiveGstRate = taxMode === 'export' ? 0 : Math.max(0, safeNumber(item.gstRate, 0));
    const gstAmount = round2((taxableAmount * effectiveGstRate) / 100);

    let cgstRate = 0;
    let cgstAmount = 0;
    let sgstRate = 0;
    let sgstAmount = 0;
    let igstRate = 0;
    let igstAmount = 0;

    if (taxMode === 'intra' && effectiveGstRate > 0) {
      cgstRate = round2(effectiveGstRate / 2);
      sgstRate = round2(effectiveGstRate / 2);
      cgstAmount = round2(gstAmount / 2);
      sgstAmount = round2(gstAmount - cgstAmount);
    } else if (taxMode === 'inter' && effectiveGstRate > 0) {
      igstRate = effectiveGstRate;
      igstAmount = gstAmount;
    }

    subtotal += taxableAmount;
    totalCgst += cgstAmount;
    totalSgst += sgstAmount;
    totalIgst += igstAmount;

    if (effectiveGstRate > 0 || taxableAmount > 0) {
      const existing = slabMap.get(effectiveGstRate) || {
        rate: effectiveGstRate,
        taxableAmount: 0,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 0,
      };
      existing.taxableAmount = round2(existing.taxableAmount + taxableAmount);
      existing.cgstAmount = round2(existing.cgstAmount + cgstAmount);
      existing.sgstAmount = round2(existing.sgstAmount + sgstAmount);
      existing.igstAmount = round2(existing.igstAmount + igstAmount);
      slabMap.set(effectiveGstRate, existing);
    }

    return {
      id: item.id,
      description: item.description,
      hsnSac: item.hsnSac,
      quantity,
      rate,
      taxableAmount,
      effectiveGstRate,
      gstAmount,
      cgstRate,
      cgstAmount,
      sgstRate,
      sgstAmount,
      igstRate,
      igstAmount,
      totalAmount: round2(taxableAmount + gstAmount),
    };
  });

  subtotal = round2(subtotal);
  totalCgst = round2(totalCgst);
  totalSgst = round2(totalSgst);
  totalIgst = round2(totalIgst);

  const totalTax = round2(totalCgst + totalSgst + totalIgst);
  const invoiceTotal = round2(subtotal + totalTax);

  const tdsRate = invoice.tds.enabled ? Math.min(100, Math.max(0, safeNumber(invoice.tds.rate, 0))) : 0;
  // Per CBDT Circular No. 23/2017, TDS is computed on taxable value excluding GST
  const tdsAmount = invoice.tds.enabled ? round2((subtotal * tdsRate) / 100) : 0;
  const netPayable = round2(Math.max(0, invoiceTotal - tdsAmount));
  const totalReceived = getTotalReceived(invoice);
  const balanceDue = round2(Math.max(0, netPayable - totalReceived));

  const slabBreakdown = Array.from(slabMap.values()).sort((a, b) => a.rate - b.rate);

  return {
    taxMode,
    lineItems,
    subtotal,
    totalCgst,
    totalSgst,
    totalIgst,
    totalTax,
    invoiceTotal,
    tdsRate,
    tdsAmount,
    netPayable,
    balanceDue,
    slabBreakdown,
  };
}

function estimateNewRegimeIncomeTax(taxableIncome: number): number {
  const income = Math.max(0, taxableIncome);
  // Section 87A rebate under New Tax Regime (FY 2025-26+): nil tax up to ₹12,00,000
  if (income <= 1200000) return 0;

  let tax = 0;
  if (income > 400000) tax += Math.min(income - 400000, 400000) * 0.05;
  if (income > 800000) tax += Math.min(income - 800000, 400000) * 0.1;
  if (income > 1200000) tax += Math.min(income - 1200000, 400000) * 0.15;
  if (income > 1600000) tax += Math.min(income - 1600000, 400000) * 0.2;
  if (income > 2000000) tax += Math.min(income - 2000000, 400000) * 0.25;
  if (income > 2400000) tax += (income - 2400000) * 0.3;

  // 4% Health & Education Cess
  return round2(tax * 1.04);
}

export function calculateFreelanceRates(inputs: RateCalculatorInputs): RateCalculatorOutputs {
  const takeHome = Math.max(0, safeNumber(inputs.desiredTakeHome, 0));
  const hoursPerMonth = Math.max(1, safeNumber(inputs.billableHoursPerMonth, 1));
  const expenses = Math.max(0, safeNumber(inputs.monthlyExpenses, 0));
  const taxBuffer = Math.min(60, Math.max(0, safeNumber(inputs.taxBufferPercent, 0)));
  const tdsPercent = Math.min(30, Math.max(0, safeNumber(inputs.tdsPercent, 0)));
  const hoursPerDay = Math.max(1, Math.min(16, safeNumber(inputs.hoursPerDay, 6)));

  const preTaxNeeded = takeHome + expenses;
  const divisor = Math.max(0.1, 1 - taxBuffer / 100);
  const grossMonthlyRequired = round2(preTaxNeeded / divisor);
  const estimatedTaxSetAside = round2(grossMonthlyRequired - preTaxNeeded);
  const estimatedTdsWithheld = round2((grossMonthlyRequired * tdsPercent) / 100);
  const effectiveMonthlyAfterTds = round2(grossMonthlyRequired - estimatedTdsWithheld);

  const recommendedHourlyRate = Math.ceil(grossMonthlyRequired / hoursPerMonth / 50) * 50;
  const recommendedDayRate = Math.ceil((recommendedHourlyRate * hoursPerDay) / 100) * 100;
  const recommendedRetainer = Math.ceil(grossMonthlyRequired / 500) * 500;

  const annualizedRevenue = round2(recommendedRetainer * 12);
  const annualExpenses = round2(expenses * 12);
  const regularTaxableIncome = Math.max(0, round2(annualizedRevenue - annualExpenses));
  // Under Section 44ADA, 50% of gross receipts (up to ₹75L) is deemed profit
  const presumptiveTaxableIncome = round2(annualizedRevenue * 0.5);
  const regularEstimatedTax = estimateNewRegimeIncomeTax(regularTaxableIncome);
  const presumptiveEstimatedTax = estimateNewRegimeIncomeTax(presumptiveTaxableIncome);
  const presumptiveAnnualSavings = round2(Math.max(0, regularEstimatedTax - presumptiveEstimatedTax));

  return {
    grossMonthlyRequired,
    effectiveMonthlyAfterTds,
    recommendedHourlyRate: Number.isFinite(recommendedHourlyRate) ? recommendedHourlyRate : 0,
    recommendedDayRate: Number.isFinite(recommendedDayRate) ? recommendedDayRate : 0,
    recommendedRetainer: Number.isFinite(recommendedRetainer) ? recommendedRetainer : 0,
    estimatedTaxSetAside,
    estimatedTdsWithheld,
    annualizedRevenue,
    annualizedTakeHome: round2(takeHome * 12),
    regularTaxableIncome,
    presumptiveTaxableIncome,
    regularEstimatedTax,
    presumptiveEstimatedTax,
    presumptiveAnnualSavings,
  };
}
