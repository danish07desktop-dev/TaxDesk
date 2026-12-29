import type { RateCalculatorInputs, SavedDraftSummary } from '../types/invoice';
import type { InvoiceData } from '../types/invoice';
import { getSupabaseClient, getSupabaseConfigurationError } from './supabase';
import { normalizeInvoicePaymentFields } from '../utils/invoicePayments';

function requireSupabase() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(getSupabaseConfigurationError() ?? 'Supabase is unavailable.');
  }
  return client;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseInvoiceData(value: unknown): InvoiceData {
  if (
    !isRecord(value)
    || typeof value.id !== 'string'
    || !isRecord(value.sender)
    || !isRecord(value.client)
    || !isRecord(value.meta)
    || !Array.isArray(value.items)
    || !isRecord(value.tds)
  ) {
    throw new Error('The saved invoice has an invalid format.');
  }
  return normalizeInvoicePaymentFields(value as unknown as InvoiceData);
}

function isRateCalculatorInputs(value: unknown): value is RateCalculatorInputs {
  if (!isRecord(value)) return false;
  return [
    'desiredTakeHome',
    'billableHoursPerMonth',
    'monthlyExpenses',
    'taxBufferPercent',
    'tdsPercent',
    'hoursPerDay',
  ].every((key) => typeof value[key] === 'number' && Number.isFinite(value[key]));
}

function mapDraft(value: unknown): SavedDraftSummary {
  if (
    !isRecord(value)
    || typeof value.id !== 'string'
    || typeof value.invoice_number !== 'string'
    || typeof value.client_label !== 'string'
    || typeof value.net_payable !== 'number'
    || typeof value.currency !== 'string'
    || typeof value.updated_at !== 'string'
  ) {
    throw new Error('A saved draft has an invalid format.');
  }

  const data = parseInvoiceData(value.data);
  const status = value.status;
  if (status !== 'draft' && status !== 'sent' && status !== 'paid' && status !== 'overdue' && status !== 'partial') {
    throw new Error('A saved draft has an invalid status.');
  }
  if (typeof value.amount_paid !== 'number' || !Number.isFinite(value.amount_paid)) {
    throw new Error('A saved draft has an invalid amount paid.');
  }

  if (value.currency !== 'INR' && value.currency !== 'USD' && value.currency !== 'EUR' && value.currency !== 'GBP') {
    throw new Error('A saved draft has an invalid currency.');
  }

  const amountPaid = Math.max(0, value.amount_paid);
  const dueDate = typeof value.due_date === 'string' ? value.due_date : '';
  const paidAt = typeof value.paid_at === 'string' ? value.paid_at : undefined;
  const lastRemindedAt = typeof value.last_reminded_at === 'string' ? value.last_reminded_at : undefined;
  if (typeof value.reminder_count !== 'number' || !Number.isInteger(value.reminder_count) || value.reminder_count < 0) {
    throw new Error('A saved draft has an invalid reminder count.');
  }
  const paymentData = normalizeInvoicePaymentFields({
    ...data,
    status,
    amountPaid,
    dueDate,
    ...(paidAt ? { paidAt } : {}),
    ...(lastRemindedAt ? { lastRemindedAt } : {}),
    reminderCount: value.reminder_count,
  });
  const normalizedAmountPaid = paymentData.amountPaid;

  return {
    id: value.id,
    invoiceNumber: value.invoice_number,
    clientLabel: value.client_label,
    status,
    amountPaid: normalizedAmountPaid,
    dueDate,
    ...(paidAt ? { paidAt } : {}),
    ...(paymentData.lastRemindedAt ? { lastRemindedAt: paymentData.lastRemindedAt } : {}),
    reminderCount: paymentData.reminderCount,
    netPayable: value.net_payable,
    currency: value.currency,
    updatedAt: value.updated_at,
    data: paymentData,
  };
}

type DraftPayload = Omit<SavedDraftSummary, 'id'>;

function draftRow(userId: string, draft: DraftPayload, legacyId: string | null) {
  return {
    user_id: userId,
    invoice_number: draft.invoiceNumber,
    client_label: draft.clientLabel,
    status: draft.status || 'draft',
    amount_paid: draft.amountPaid,
    due_date: draft.dueDate || null,
    paid_at: draft.paidAt || null,
    last_reminded_at: draft.lastRemindedAt || null,
    reminder_count: draft.reminderCount,
    recurring_enabled: draft.data.recurring.enabled,
    recurring_frequency: draft.data.recurring.frequency,
    recurring_next_run_date: draft.data.recurring.nextRunDate || null,
    recurring_auto_increment_number: draft.data.recurring.autoIncrementNumber,
    net_payable: draft.netPayable,
    currency: draft.currency,
    data: draft.data,
    ...(legacyId === null ? {} : { legacy_id: legacyId }),
  };
}

function invoiceTrackingColumns(invoice: InvoiceData) {
  return {
    recurring_enabled: invoice.recurring.enabled,
    recurring_frequency: invoice.recurring.frequency,
    recurring_next_run_date: invoice.recurring.nextRunDate || null,
    recurring_auto_increment_number: invoice.recurring.autoIncrementNumber,
    last_reminded_at: invoice.lastRemindedAt || null,
    reminder_count: invoice.reminderCount,
  };
}

export async function readCurrentInvoice(userId: string): Promise<InvoiceData | null> {
  const { data, error } = await requireSupabase()
    .from('invoices')
    .select('data')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw new Error(`Could not load your invoice: ${error.message}`);
  return data ? parseInvoiceData(data.data) : null;
}

export async function createCurrentInvoice(userId: string, invoice: InvoiceData): Promise<InvoiceData> {
  const { data, error } = await requireSupabase()
    .from('invoices')
    .insert({
      user_id: userId,
      data: invoice,
      status: invoice.status,
      amount_paid: invoice.amountPaid,
      due_date: invoice.dueDate || null,
      paid_at: invoice.paidAt || null,
      ...invoiceTrackingColumns(invoice),
    })
    .select('data')
    .single();

  if (error) throw new Error(`Could not create your invoice: ${error.message}`);
  return parseInvoiceData(data.data);
}

export async function updateCurrentInvoice(userId: string, invoice: InvoiceData): Promise<InvoiceData> {
  const { data, error } = await requireSupabase()
    .from('invoices')
    .update({
      data: invoice,
      status: invoice.status,
      amount_paid: invoice.amountPaid,
      due_date: invoice.dueDate || null,
      paid_at: invoice.paidAt || null,
      ...invoiceTrackingColumns(invoice),
    })
    .eq('user_id', userId)
    .select('data')
    .maybeSingle();

  if (error) throw new Error(`Could not update your invoice: ${error.message}`);
  if (!data) throw new Error('Your saved invoice no longer exists.');
  return parseInvoiceData(data.data);
}

export async function saveCurrentInvoice(userId: string, invoice: InvoiceData): Promise<InvoiceData> {
  const { data, error } = await requireSupabase()
    .from('invoices')
    .upsert({
      user_id: userId,
      data: invoice,
      status: invoice.status,
      amount_paid: invoice.amountPaid,
      due_date: invoice.dueDate || null,
      paid_at: invoice.paidAt || null,
      ...invoiceTrackingColumns(invoice),
    }, { onConflict: 'user_id' })
    .select('data')
    .single();

  if (error) throw new Error(`Could not save your invoice: ${error.message}`);
  return parseInvoiceData(data.data);
}

export async function deleteCurrentInvoice(userId: string): Promise<void> {
  const { error } = await requireSupabase().from('invoices').delete().eq('user_id', userId);
  if (error) throw new Error(`Could not delete your invoice: ${error.message}`);
}

export async function listInvoiceDrafts(userId: string): Promise<SavedDraftSummary[]> {
  const { data, error } = await requireSupabase()
    .from('invoice_drafts')
    .select('id,invoice_number,client_label,status,amount_paid,due_date,paid_at,last_reminded_at,reminder_count,net_payable,currency,data,updated_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(15);

  if (error) throw new Error(`Could not load your saved drafts: ${error.message}`);
  return data.map(mapDraft);
}

export async function readInvoiceDraft(userId: string, draftId: string): Promise<SavedDraftSummary | null> {
  const { data, error } = await requireSupabase()
    .from('invoice_drafts')
    .select('id,invoice_number,client_label,status,amount_paid,due_date,paid_at,last_reminded_at,reminder_count,net_payable,currency,data,updated_at')
    .eq('user_id', userId)
    .eq('id', draftId)
    .maybeSingle();

  if (error) throw new Error(`Could not load the saved draft: ${error.message}`);
  return data ? mapDraft(data) : null;
}

export async function createInvoiceDraft(
  userId: string,
  draft: DraftPayload,
  legacyId: string | null = null
): Promise<SavedDraftSummary> {
  const client = requireSupabase();
  const payload = draftRow(userId, draft, legacyId);
  const result = legacyId
    ? await client
      .from('invoice_drafts')
      .upsert(payload, { onConflict: 'user_id,legacy_id' })
      .select('id,invoice_number,client_label,status,amount_paid,due_date,paid_at,last_reminded_at,reminder_count,net_payable,currency,data,updated_at')
      .single()
    : await client
      .from('invoice_drafts')
      .insert(payload)
      .select('id,invoice_number,client_label,status,amount_paid,due_date,paid_at,last_reminded_at,reminder_count,net_payable,currency,data,updated_at')
      .single();

  if (result.error) throw new Error(`Could not save the draft: ${result.error.message}`);
  return mapDraft(result.data);
}

export async function updateInvoiceDraft(
  userId: string,
  draftId: string,
  draft: DraftPayload
): Promise<SavedDraftSummary> {
  const { data, error } = await requireSupabase()
    .from('invoice_drafts')
    .update(draftRow(userId, draft, null))
    .eq('user_id', userId)
    .eq('id', draftId)
    .select('id,invoice_number,client_label,status,amount_paid,due_date,paid_at,last_reminded_at,reminder_count,net_payable,currency,data,updated_at')
    .maybeSingle();

  if (error) throw new Error(`Could not update the draft: ${error.message}`);
  if (!data) throw new Error('The saved draft no longer exists.');
  return mapDraft(data);
}

export async function deleteInvoiceDraft(userId: string, draftId: string): Promise<void> {
  const { error } = await requireSupabase()
    .from('invoice_drafts')
    .delete()
    .eq('user_id', userId)
    .eq('id', draftId);

  if (error) throw new Error(`Could not delete the draft: ${error.message}`);
}

export async function readRateCalculation(userId: string): Promise<RateCalculatorInputs | null> {
  const { data, error } = await requireSupabase()
    .from('rate_calculations')
    .select('inputs')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw new Error(`Could not load your saved rate calculation: ${error.message}`);
  if (!data) return null;
  if (!isRateCalculatorInputs(data.inputs)) {
    throw new Error('Your saved rate calculation has an invalid format.');
  }
  return data.inputs;
}

export async function createRateCalculation(
  userId: string,
  inputs: RateCalculatorInputs
): Promise<RateCalculatorInputs> {
  const { data, error } = await requireSupabase()
    .from('rate_calculations')
    .insert({ user_id: userId, inputs })
    .select('inputs')
    .single();

  if (error) throw new Error(`Could not create your saved rate calculation: ${error.message}`);
  if (!isRateCalculatorInputs(data.inputs)) throw new Error('The saved rate calculation has an invalid format.');
  return data.inputs;
}

export async function updateRateCalculation(
  userId: string,
  inputs: RateCalculatorInputs
): Promise<RateCalculatorInputs> {
  const { data, error } = await requireSupabase()
    .from('rate_calculations')
    .update({ inputs })
    .eq('user_id', userId)
    .select('inputs')
    .maybeSingle();

  if (error) throw new Error(`Could not update your saved rate calculation: ${error.message}`);
  if (!data) throw new Error('Your saved rate calculation no longer exists.');
  if (!isRateCalculatorInputs(data.inputs)) throw new Error('The saved rate calculation has an invalid format.');
  return data.inputs;
}

export async function saveRateCalculation(
  userId: string,
  inputs: RateCalculatorInputs
): Promise<RateCalculatorInputs> {
  const { data, error } = await requireSupabase()
    .from('rate_calculations')
    .upsert({ user_id: userId, inputs }, { onConflict: 'user_id' })
    .select('inputs')
    .single();

  if (error) throw new Error(`Could not save your rate calculation: ${error.message}`);
  if (!isRateCalculatorInputs(data.inputs)) throw new Error('The saved rate calculation has an invalid format.');
  return data.inputs;
}

export async function deleteRateCalculation(userId: string): Promise<void> {
  const { error } = await requireSupabase()
    .from('rate_calculations')
    .delete()
    .eq('user_id', userId);

  if (error) throw new Error(`Could not delete your rate calculation: ${error.message}`);
}
